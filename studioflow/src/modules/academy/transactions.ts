import { sql } from "drizzle-orm";
import type { getDb } from "@/lib/db";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import { canManageAcademy } from "@/lib/permissions/guards";
import { check } from "./domain";

export type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export async function lockActor(tx: Transaction, actor: AuthenticatedProfile) {
  check(canManageAcademy(actor.role), "No tenés acceso para administrar el aula.");
  const [current] =
    await tx.execute(sql`select id from public.profiles where id=${actor.id} and role=${actor.role}
    and status='active' for share`);
  check(current, "Tu acceso cambió. Volvé a ingresar.");
}
export async function audit(tx: Transaction, actor: AuthenticatedProfile, action: string, key: string) {
  await tx.execute(sql`insert into public.audit_logs(actor_id,actor_role,action,entity_type,entity_id)
    values(${actor.id},${actor.role},${"academy." + action},${action.split(".")[0]},${key})`);
}
