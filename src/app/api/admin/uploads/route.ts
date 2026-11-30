import { randomUUID } from 'crypto';
import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { isAdminUser } from '@/lib/supabase/admin';
import { createServiceRoleClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get('origin');
    if (!origin || new URL(origin).host !== request.headers.get('host')) {
      return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
    }
    const auth = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: { getAll() { return request.cookies.getAll(); }, setAll() {} },
    });
    const { data: { user } } = await auth.auth.getUser();
    if (!user || !isAdminUser(user.id)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const file = (await request.formData()).get('file');
    const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    if (!(file instanceof File) || !extensions[file.type] || file.size === 0 || file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Choose a JPEG, PNG or WebP image under 5 MB' }, { status: 400 });
    }
    const supabase = createServiceRoleClient();
    const path = `${randomUUID()}.${extensions[file.type]}`;
    const { error } = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type });
    if (error) return NextResponse.json({ error: 'Image upload failed' }, { status: 500 });
    const { data } = supabase.storage.from('product-images').getPublicUrl(path);
    return NextResponse.json({ url: data.publicUrl });
  } catch {
    return NextResponse.json({ error: 'Image upload failed' }, { status: 500 });
  }
}