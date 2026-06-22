/** True si el email del usuario está en la lista de admins (coma-separada). */
export function isAdminEmail(
  userEmail: string | undefined | null,
  adminEmails: string | undefined | null,
): boolean {
  if (!userEmail || !adminEmails) return false;
  const allowed = adminEmails
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(userEmail.trim().toLowerCase());
}
