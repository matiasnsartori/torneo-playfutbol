/** True solo si el email del usuario coincide con el admin configurado. */
export function isAdminEmail(
  userEmail: string | undefined | null,
  adminEmail: string | undefined | null,
): boolean {
  if (!userEmail || !adminEmail) return false;
  return userEmail.trim().toLowerCase() === adminEmail.trim().toLowerCase();
}
