import { FormFeedbackError } from "@/lib/form-action-state";
import { and, eq } from "drizzle-orm";
import type { NewWorker } from "@/modules/personnel/schema";
import { canAssignStaffRole, canManagePersonnel } from "@/lib/permissions/guards";
import { getDb } from "@/lib/db";
import { auditLogs, collaborators, profiles } from "@/lib/db/schema";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { StaffUserInput } from "@/modules/auth/schema";
import type { AuthenticatedProfile } from "@/modules/auth/types";

export async function createStaffUser(
  input: StaffUserInput | (NewWorker & { role: "collaborator" }),
  actor: AuthenticatedProfile,
) {
  const allowed = input.role === "collaborator"
    ? canManagePersonnel(actor.role)
    : canAssignStaffRole(actor.role, input.role);
  if (!allowed || actor.status !== "active") {
    throw new FormFeedbackError("No tenés permisos para asignar ese rol.");
  }
  const db = getDb();
  const adminClient = createSupabaseAdminClient();

  const authResult = await adminClient.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      full_name: input.fullName,
    },
  });

  if (authResult.error || !authResult.data.user) {
    throw new FormFeedbackError("No se pudo crear la cuenta. Verificá que el email esté disponible.");
  }

  try {
    return await db.transaction(async (tx) => {
      if (input.role === "collaborator") {
        const [manager] = await tx.select({ id: profiles.id }).from(profiles)
          .where(and(eq(profiles.id, actor.id), eq(profiles.status, "active"), eq(profiles.role, "super_admin")))
          .for("share");
        if (!manager) throw new FormFeedbackError("Ya no tenés acceso a Personal.");
      }
      const [createdProfile] = await tx
        .insert(profiles)
        .values({
          id: authResult.data.user.id,
          fullName: input.fullName,
          email: input.email,
          phone: input.phone,
          role: input.role,
          status: input.status,
        })
        .returning({
          id: profiles.id,
          fullName: profiles.fullName,
          role: profiles.role,
        });

      if (input.role === "collaborator") {
        await tx.insert(collaborators).values({
          profileId: createdProfile.id,
          position: input.position,
          description: input.description,
          permissions: input.permissions,
        });
      }
      await tx.insert(auditLogs).values({
        actorId: actor.id,
        actorRole: actor.role,
        action: "staff_user.created",
        entityType: "profile",
        entityId: createdProfile.id,
        metadata: {
          fullName: createdProfile.fullName,
          role: createdProfile.role,
          ...(input.role === "collaborator" && { permissions: input.permissions }),
        },
      });

      return createdProfile;
    });
  } catch (error) {
    await adminClient.auth.admin.deleteUser(authResult.data.user.id);
    throw error;
  }
}
