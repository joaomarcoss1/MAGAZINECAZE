import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isStaffRole, roleHasArea, type StaffArea, type UserRole } from "@/lib/staff-roles";

export type SessionUser = { id: string; email: string; emailVerified: boolean; name: string | null; role: UserRole };

export async function getCurrentUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("full_name, role").eq("id", user.id).maybeSingle();
  return {
    id: user.id,
    email: user.email ?? "",
    emailVerified: Boolean(user.email_confirmed_at),
    name: profile?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? null,
    role: isStaffRole(profile?.role) ? profile.role : "customer",
  };
}

export function canAccessArea(user: SessionUser | null, area: StaffArea): user is SessionUser {
  return roleHasArea(user?.role, area);
}
