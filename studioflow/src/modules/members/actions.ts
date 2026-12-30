"use server";

import { z } from "zod";
import { count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { auditLogs, bookings, memberPlans, members, profiles, renewals } from "@/lib/db/schema";
import {
  FormFeedbackError,
  type FormActionState,
  toFormActionError,
} from "@/lib/form-action-state";
import { logger } from "@/lib/logger";
import { canManageMembers } from "@/lib/permissions/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffContext } from "@/modules/auth/queries";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import {
  memberPlanChangeSchema,
  memberQuotaAdjustmentSchema,
  memberSchema,
  memberStatusUpdateSchema,
  memberUpdateSchema,
} from "@/modules/members/schema";
import { adjustMemberQuota } from "@/services/members/adjust-member-quota";
import { changeMemberPlan } from "@/services/members/change-member-plan";
import { createMemberWithPlan } from "@/services/members/create-member-with-plan";
import { updateMemberProfile } from "@/services/members/update-member-profile";
import { creatorOwnsLogin } from "@/services/members/portal-account";

function revalidateMemberPaths(memberId?: string) {
  revalidatePath("/admin/members");
  revalidatePath("/admin/members/new");

  if (memberId) {
    revalidatePath(`/admin/members/${memberId}`);
  }
}

function assertCanManageMembers(profile: AuthenticatedProfile) {
  if (!canManageMembers(profile)) {
    redirect("/admin");
  }
}

export async function createMemberAction(
  _previousState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const { profile } = await requireStaffContext();
  assertCanManageMembers(profile);
  let createdMemberId: string;

  try {
    const input = memberSchema.parse({
      fullName: formData.get("fullName"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      password: formData.get("password") ?? undefined,
      status: formData.get("status"),
      planId: formData.get("planId"),
      notes: formData.get("notes"),
    });

    const result = await createMemberWithPlan(input, profile);
    createdMemberId = result.memberId;
  } catch (error) {
    logger.error("member_creation_failed", { error, profileId: profile.id });
    return toFormActionError(error, "No se pudo crear el miembro.");
  }

  revalidateMemberPaths();
  redirect(`/admin/members/${createdMemberId}`);
}

async function runMemberUpdate(
  formData: FormData,
  update: (memberId: string, profile: AuthenticatedProfile) => Promise<void>,
  destination: "detail" | "list" = "detail",
): Promise<FormActionState> {
  const { profile } = await requireStaffContext();
  assertCanManageMembers(profile);
  const memberId = z.guid().safeParse(formData.get("memberId"));
  if (!memberId.success) return { status: "error", message: "El miembro no es válido." };

  try {
    await update(memberId.data, profile);
  } catch (error) {
    if (!(error instanceof FormFeedbackError || error instanceof z.ZodError)) {
      logger.error("member_update_failed", {
        memberId: memberId.data,
        errorType: error instanceof Error ? error.name : "unknown",
      });
    }
    return toFormActionError(error, "No se pudieron guardar los cambios. Volvé a intentarlo.");
  }

  revalidateMemberPaths(memberId.data);
  redirect(destination === "list" ? "/admin/members" : `/admin/members/${memberId.data}`);
}

export async function updateMemberProfileAction(formData: FormData) {
  return runMemberUpdate(formData, async (memberId, profile) => {
    const input = memberUpdateSchema.parse(Object.fromEntries(formData));
    await updateMemberProfile({ memberId, ...input }, profile);
  });
}

export async function updateMemberStatusAction(formData: FormData) {
  return runMemberUpdate(formData, async (memberId, profile) => {
    const input = memberStatusUpdateSchema.parse(Object.fromEntries(formData));
    await getDb().transaction(async (tx) => {
      const [memberRecord] = await tx
        .select({
          id: members.id,
          profileId: members.profileId,
          status: members.status,
        })
        .from(members)
        .where(eq(members.id, memberId))
        .limit(1)
        .for("update");

      if (!memberRecord) {
        throw new FormFeedbackError("No encontramos el miembro solicitado.");
      }

      const now = new Date();
      await tx
        .update(members)
        .set({
          status: input.status,
          updatedAt: now,
        })
        .where(eq(members.id, memberRecord.id));

      if (memberRecord.profileId && await creatorOwnsLogin(tx, memberRecord.profileId)) {
        await tx
          .update(profiles)
          .set({
            status: input.status,
            updatedAt: now,
          })
          .where(eq(profiles.id, memberRecord.profileId));
      }

      await tx.insert(auditLogs).values({
        actorId: profile.id,
        actorRole: profile.role,
        action: "member.status_changed",
        entityType: "member",
        entityId: memberRecord.id,
        metadata: {
          previousStatus: memberRecord.status,
          status: input.status,
          reason: input.reason ?? null,
        },
      });
    });
  });
}

export async function adjustMemberQuotaAction(formData: FormData) {
  return runMemberUpdate(formData, async (memberId, profile) => {
    const input = memberQuotaAdjustmentSchema.parse(Object.fromEntries(formData));
    await adjustMemberQuota({ memberId, ...input }, profile);
  });
}

export async function changeMemberPlanAction(formData: FormData) {
  return runMemberUpdate(formData, async (memberId, profile) => {
    const input = memberPlanChangeSchema.parse(Object.fromEntries(formData));
    await changeMemberPlan({ memberId, ...input }, profile);
  });
}

export async function deleteMemberAction(formData: FormData) {
  return runMemberUpdate(formData, async (memberId, profile) => {
    const db = getDb();
    const [memberRecord] = await db
      .select({
        id: members.id,
        profileId: members.profileId,
        fullName: members.fullName,
      })
      .from(members)
      .where(eq(members.id, memberId))
      .limit(1);

    if (!memberRecord) {
      throw new FormFeedbackError("No encontramos el miembro solicitado.");
    }

    const [[{ bookingCount }], [{ planCount }], [{ renewalCount }]] = await Promise.all([
      db
        .select({ bookingCount: count() })
        .from(bookings)
        .where(eq(bookings.memberId, memberId)),
      db
        .select({ planCount: count() })
        .from(memberPlans)
        .where(eq(memberPlans.memberId, memberId)),
      db
        .select({ renewalCount: count() })
        .from(renewals)
        .where(eq(renewals.memberId, memberId)),
    ]);

    if (bookingCount > 0 || planCount > 0 || renewalCount > 0) {
      throw new FormFeedbackError("No se puede eliminar el miembro mientras conserve historial operativo.");
    }

    const removeLogin = await db.transaction(async (tx) => {
      const exclusive = memberRecord.profileId && await creatorOwnsLogin(tx, memberRecord.profileId);
      await tx.insert(auditLogs).values({
        actorId: profile.id,
        actorRole: profile.role,
        action: "member.deleted",
        entityType: "member",
        entityId: memberRecord.id,
        metadata: {
          fullName: memberRecord.fullName,
        },
      });

      await tx.delete(members).where(eq(members.id, memberId));

      if (memberRecord.profileId && exclusive) {
        await tx.delete(profiles).where(eq(profiles.id, memberRecord.profileId));
      }
      return exclusive;
    });

    if (memberRecord.profileId && removeLogin) {
      const adminClient = createSupabaseAdminClient();
      const result = await adminClient.auth.admin.deleteUser(memberRecord.profileId);

      if (result.error) {
        logger.error("member_auth_cleanup_failed", {
          errorType: result.error.name ?? "unknown",
          memberId,
        });
      }
    }
  }, "list");
}
