import { cache } from "react";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { collaborators, profiles } from "@/lib/db/schema";
import {
  canViewAdmin,
  canViewMemberPortal,
  getDefaultRouteForRole,
} from "@/lib/permissions/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AuthContext, AuthenticatedProfile } from "@/modules/auth/types";

export async function getCurrentAuthUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user ?? null;
}

export async function getProfileByUserId(userId: string): Promise<AuthenticatedProfile | null> {
  const db = getDb();
  const [profile] = await db
    .select({
      id: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      role: profiles.role,
      status: profiles.status,
      mustChangePassword: profiles.mustChangePassword,
      passwordExpiresAt: profiles.passwordExpiresAt,
      permissions: collaborators.permissions,
      memberActive: sql<boolean>`exists(select 1 from public.members m
        where m.profile_id=${profiles.id} and m.status='active')`,
      studentActive: sql<boolean>`exists(select 1 from private.students s
        where s.id=${profiles.id} and s.status='active')`,
    })
    .from(profiles)
    .leftJoin(collaborators, eq(collaborators.profileId, profiles.id))
    .where(eq(profiles.id, userId))
    .limit(1);

  if (!profile) return null;
  const { memberActive, studentActive, ...account } = profile;
  if (account.status !== "active" || (account.role !== "member" && account.role !== "student"))
    return account;

  // A login belongs to one person. Its two areas can be suspended independently.
  if (memberActive && studentActive) return { ...account, dualAccess: true };
  if (!memberActive && !studentActive) return { ...account, status: "inactive" };
  return { ...account, role: memberActive ? "member" : "student" };
}

export const getCurrentAuthContext = cache(async (): Promise<AuthContext | null> => {
  const user = await getCurrentAuthUser();

  if (!user) {
    return null;
  }

  const profile = await getProfileByUserId(user.id);

  if (!profile) {
    return null;
  }

  return {
    user,
    profile,
  };
});

export async function requireAuthenticatedContext(area?: "member" | "student"): Promise<AuthContext> {
  const context = await getCurrentAuthContext();

  if (!context) {
    redirect("/login");
  }

  if (context.profile.status !== "active") {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut({ scope: "local" });
    redirect("/login?error=account_inactive");
  }

  if (context.profile.mustChangePassword) {
    const expiresAt = context.profile.passwordExpiresAt;
    if (!expiresAt || expiresAt.getTime() <= Date.now()) {
      redirect("/forgot-password?expired=1");
    }
    redirect("/reset-password?first=1");
  }

  // Project the active area for ownership checks without mutating the cached identity.
  if (area && context.profile.dualAccess) {
    return { ...context, profile: { ...context.profile, role: area } };
  }
  return context;
}

export async function requireStaffContext() {
  const context = await requireAuthenticatedContext();

  if (!canViewAdmin(context.profile.role)) {
    redirect(getDefaultRouteForRole(context.profile.role, context.profile.permissions));
  }

  return context;
}

export async function requireMemberContext() {
  const context = await requireAuthenticatedContext("member");

  if (!canViewMemberPortal(context.profile.role)) {
    redirect(getDefaultRouteForRole(context.profile.role, context.profile.permissions));
  }

  return context;
}
