export const staffHome = {
  admin: "/admin",
  conteudo: "/admin/produtos",
} as const;

export type StaffRole = keyof typeof staffHome;
export type UserRole = StaffRole | "customer";
export type StaffArea = "catalogo";

export function isStaffRole(role: unknown): role is StaffRole {
  return typeof role === "string" && Object.hasOwn(staffHome, role);
}
