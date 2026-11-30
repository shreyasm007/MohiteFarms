import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { isAdminUser } from './admin';
import { createServerSupabaseClient } from './server';

export async function requireAdmin() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login?redirect=/admin');
  if (!isAdminUser(user.id)) notFound();
}