import { FormFeedbackError } from "@/lib/form-action-state";
import { calculateRenewalEndDate } from "@/modules/renewals/calendar";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { auditLogs, memberPlans, members, plans } from "@/lib/db/schema";
import { withPortalAccount } from "./portal-account";
import type { MemberInput } from "@/modules/members/schema";
import type { AuthenticatedProfile } from "@/modules/auth/types";

export function calculateInitialQuota({ quotaAmount }: { quotaAmount: number }) {
  return quotaAmount;
}

export async function createMemberWithPlan(
  input: MemberInput,
  actor: AuthenticatedProfile,
) {
  const db = getDb();

  const [selectedPlan] = await db
    .select({
      id: plans.id,
      name: plans.name,
      quotaAmount: plans.quotaAmount,
      durationType: plans.durationType,
      durationValue: plans.durationValue,
    })
    .from(plans)
    .where(and(eq(plans.id, input.planId), eq(plans.status, "active")))
    .limit(1);

  if (!selectedPlan) {
    throw new FormFeedbackError("El plan seleccionado no está activo.");
  }

  const startsAt = new Date();
  const endsAt = calculateRenewalEndDate({
    durationType: selectedPlan.durationType,
    durationValue: selectedPlan.durationValue,
    anchorDate: startsAt,
  });
  const quotaTotal = calculateInitialQuota({
    quotaAmount: selectedPlan.quotaAmount,
  });

  return withPortalAccount(actor, "member", input, async (tx, profileId, email, linked) => {
    const [createdMember] = await tx
      .insert(members)
      .values({
        profileId,
        fullName: input.fullName,
        email,
        phone: input.phone,
        status: input.status,
        notes: input.notes,
      })
      .returning({
        id: members.id,
        fullName: members.fullName,
      });

    const [createdMemberPlan] = await tx
      .insert(memberPlans)
      .values({
        memberId: createdMember.id,
        planId: selectedPlan.id,
        status: "active",
        startsAt,
        endsAt,
        nextPaymentDueAt: endsAt,
        quotaTotal,
        quotaRemaining: quotaTotal,
        quotaUsed: 0,
        createdBy: actor.id,
        updatedBy: actor.id,
      })
      .returning({
        id: memberPlans.id,
      });

    await tx.insert(auditLogs).values({
      actorId: actor.id,
      actorRole: actor.role,
      action: "member.created",
      entityType: "member",
      entityId: createdMember.id,
      metadata: {
        memberName: createdMember.fullName,
        linked,
        planId: selectedPlan.id,
        memberPlanId: createdMemberPlan.id,
      },
    });

    return {
      memberId: createdMember.id,
      memberPlanId: createdMemberPlan.id,
    };
  });
}
