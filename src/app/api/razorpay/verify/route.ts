import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { createServerClient } from '@supabase/ssr';
import { createServiceRoleClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const auth = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: { getAll() { return request.cookies.getAll(); }, setAll() {} },
    });
    const { data: { user } } = await auth.auth.getUser();
    if (!user) return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });

    const body = await request.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, db_order_id } = body;

    if (![razorpay_order_id, razorpay_payment_id, razorpay_signature, db_order_id].every(value => typeof value === 'string' && value.length > 0)) {
      return NextResponse.json({ success: false, error: 'Missing payment details' }, { status: 400 });
    }

    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest();

    if (!/^[0-9a-f]{64}$/i.test(razorpay_signature) ||
      !crypto.timingSafeEqual(expectedSignature, Buffer.from(razorpay_signature, 'hex'))) {
      return NextResponse.json({ success: false, error: 'Payment verification failed' }, { status: 400 });
    }

    const supabase = createServiceRoleClient();
    const { data: order, error } = await supabase
      .from('orders').select('id, total')
      .eq('id', db_order_id).eq('user_id', user.id)
      .eq('razorpay_order_id', razorpay_order_id).eq('payment_method', 'online')
      .single();
    if (error || !order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const razorpay = new Razorpay({ key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!, key_secret: process.env.RAZORPAY_KEY_SECRET! });
    const payment = await razorpay.payments.fetch(razorpay_payment_id);
    if (payment.order_id !== razorpay_order_id || payment.status !== 'captured' || payment.currency !== 'INR' || Number(payment.amount) !== Math.round(Number(order.total) * 100)) {
      return NextResponse.json({ success: false, error: 'Payment has not been captured for this order' }, { status: 400 });
    }

    const { data, error: finalizeError } = await supabase.rpc('finalize_paid_order', {
      p_razorpay_order_id: razorpay_order_id, p_payment_id: razorpay_payment_id, p_signature: razorpay_signature,
    });
    if (finalizeError) return NextResponse.json({ success: false, error: 'Failed to finalize payment' }, { status: 500 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Payment verification error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
