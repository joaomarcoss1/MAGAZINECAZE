export const staffHome = {
  admin: "/admin",
  conteudo: "/admin/produtos",
  operador: "/admin/pedidos",
  financeiro: "/admin/fiscal",
} as const;

export type StaffRole = keyof typeof staffHome;
export type UserRole = StaffRole | "customer";
const areaRoles = { catalogo: "conteudo", pedidos: "operador", fiscal: "financeiro" } as const;
export type StaffArea = keyof typeof areaRoles;

export function roleHasArea(role: UserRole | undefined, area: StaffArea): boolean {
  return role === "admin" || role === areaRoles[area];
}

export function isStaffRole(role: unknown): role is StaffRole {
  return typeof role === "string" && Object.hasOwn(staffHome, role);
}
