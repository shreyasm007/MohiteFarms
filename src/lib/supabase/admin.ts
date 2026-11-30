export function isAdminUser(userId: string | undefined): boolean {
  if (!userId) return false;

  const adminUserIds = (process.env.ADMIN_USER_IDS || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  return adminUserIds.includes(userId);
}