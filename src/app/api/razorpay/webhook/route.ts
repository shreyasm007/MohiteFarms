import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { createServiceRoleClient } from '@/lib/supabase/server';

// Disable body parsing — we need raw body for signature verification
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature');

    if (!signature || !process.env.RAZORPAY_WEBHOOK_SECRET) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
    }

    // Verify webhook signature
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest();

    if (!/^[0-9a-f]{64}$/i.test(signature) || !crypto.timingSafeEqual(expectedSignature, Buffer.from(signature, 'hex'))) {
      console.error('Webhook signature mismatch');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const supabase = createServiceRoleClient();

    switch (event.event) {
      case 'payment.captured': {
        const payment = event.payload.payment.entity;
        const orderId = payment.order_id;

        const { data: order } = await supabase
          .from('orders')
          .select('total')
          .eq('razorpay_order_id', orderId)
          .single();
        if (!order || payment.currency !== 'INR' || Number(payment.amount) !== Math.round(Number(order.total) * 100)) {
          return NextResponse.json({ error: 'Payment does not match order' }, { status: 400 });
        }
        const { error } = await supabase.rpc('finalize_paid_order', {
          p_razorpay_order_id: orderId, p_payment_id: payment.id, p_signature: null,
        });
        if (error) return NextResponse.json({ error: 'Payment finalization failed' }, { status: 500 });
        break;
      }

      case 'payment.failed': {
        const payment = event.payload.payment.entity;
        await supabase
          .from('orders')
          .update({ payment_status: 'failed' })
          .eq('razorpay_order_id', payment.order_id)
          .eq('payment_status', 'pending');
        break;
      }

    }

    return NextResponse.json({ status: 'ok' });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
