import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { memberPlans, plans } from "@/lib/db/schema";

export async function listPlans() {
  const db = getDb();

  return db
    .select({
      id: plans.id,
      name: plans.name,
      description: plans.description,
      status: plans.status,
      durationType: plans.durationType,
      durationValue: plans.durationValue,
      quotaAmount: plans.quotaAmount,
      price: plans.price,
      cancellationPolicyHours: plans.cancellationPolicyHours,
      createdAt: plans.createdAt,
    })
    .from(plans)
    .orderBy(desc(plans.createdAt));
}

export async function listActivePlanOptions() {
  return getDb()
    .select({
      id: plans.id,
      name: plans.name,
      quotaAmount: plans.quotaAmount,
      durationType: plans.durationType,
      durationValue: plans.durationValue,
    })
    .from(plans)
    .where(eq(plans.status, "active"))
    .orderBy(desc(plans.createdAt));
}

export async function getPlanDetail(planId: string) {
  if (!z.guid().safeParse(planId).success) notFound();
  const db = getDb();

  const [plan] = await db
    .select({
      id: plans.id,
      name: plans.name,
      description: plans.description,
      status: plans.status,
      durationType: plans.durationType,
      durationValue: plans.durationValue,
      quotaAmount: plans.quotaAmount,
      price: plans.price,
      cancellationPolicyHours: plans.cancellationPolicyHours,
      maxBookingsPerDay: plans.maxBookingsPerDay,
      maxBookingsPerWeek: plans.maxBookingsPerWeek,
      createdAt: plans.createdAt,
      updatedAt: plans.updatedAt,
      memberPlanCount: db.$count(memberPlans, eq(memberPlans.planId, planId)),
    })
    .from(plans)
    .where(eq(plans.id, planId))
    .limit(1);

  if (!plan) {
    notFound();
  }

  const { memberPlanCount, ...detail } = plan;

  return {
    ...detail,
    deleteSummary: {
      canDelete: memberPlanCount === 0,
      memberPlanCount,
    },
  };
}
