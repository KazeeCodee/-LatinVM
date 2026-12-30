import { availableQuota } from "@/lib/quota-label";
import { formatStudioDateTime, formatStudioDayMonth } from "@/lib/datetime";
import type { ReminderReason } from "@/services/notifications/build-daily-notification-plan";

type EmailContent = {
  subject: string;
  text: string;
  html: string;
};

type StaffDigestEmailInput = {
  recipientName: string;
  upcomingRenewalsCount: number;
  lowQuotaCount: number;
  appUrl: string;
};

type MemberReminderEmailInput = {
  memberName: string;
  planName: string;
  nextPaymentDueAt: Date;
  quotaRemaining: number;
  reasons: ReminderReason[];
  appUrl: string;
};

type BookingTransactionalEmailInput = {
  memberName: string;
  spaceName: string;
  startsAt: Date;
  endsAt: Date;
  actionLabel: "confirmada" | "cancelada" | "reprogramada";
  appUrl: string;
};

type SystemTestEmailInput = {
  recipientName: string;
  appUrl: string;
  transportMode: "log" | "resend";
};

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function renderReminderReasonText(reasons: ReminderReason[], quotaRemaining: number) {
  const lines: string[] = [];

  if (reasons.includes("renewal_due")) {
    lines.push("Tu plan vence pronto y requiere seguimiento.");
  }

  if (reasons.includes("low_quota")) {
    lines.push(`Tenés ${availableQuota(quotaRemaining)} en tu plan.`);
  }

  return lines.join(" ");
}

export function renderStaffDigestEmail({
  recipientName,
  upcomingRenewalsCount,
  lowQuotaCount,
  appUrl,
}: StaffDigestEmailInput): EmailContent {
  const subject = `LatinVM: ${upcomingRenewalsCount} renovaciones y ${lowQuotaCount} avisos de saldo bajo`;
  const text = `Hola ${recipientName},\n\nTenés ${upcomingRenewalsCount} renovaciones próximas y ${lowQuotaCount} miembros con pocas horas disponibles.\n\nRevisalo en ${appUrl}/admin/renewals`;
  const html = `<p>Hola ${escapeHtml(recipientName)},</p><p>Tenés <strong>${upcomingRenewalsCount}</strong> renovaciones próximas y <strong>${lowQuotaCount}</strong> miembros con pocas horas disponibles.</p><p>Revisalo en <a href="${escapeHtml(appUrl)}/admin/renewals">${escapeHtml(appUrl)}/admin/renewals</a>.</p>`;

  return { subject, text, html };
}

export function renderMemberReminderEmail({
  memberName,
  planName,
  nextPaymentDueAt,
  quotaRemaining,
  reasons,
  appUrl,
}: MemberReminderEmailInput): EmailContent {
  const subject = `LatinVM: recordatorio de tu ${planName}`;
  const reasonText = renderReminderReasonText(reasons, quotaRemaining);
  const nextControl = formatStudioDayMonth(nextPaymentDueAt);
  const text = `Hola ${memberName},\n\n${reasonText}\nTu próximo control es el ${nextControl}.\n\nPodés revisar tu cuenta en ${appUrl}.`;
  const html = `<p>Hola ${escapeHtml(memberName)},</p><p>${reasonText}</p><p>Tu próximo control es el <strong>${nextControl}</strong>.</p><p>Podés revisar tu cuenta en <a href="${escapeHtml(appUrl)}">${escapeHtml(appUrl)}</a>.</p>`;

  return { subject, text, html };
}

export function renderDeliveryExpiryEmail({
  bookingId,
  memberName,
  spaceName,
  startsAt,
  expiresAt,
  appUrl,
}: {
  bookingId: string;
  memberName: string;
  spaceName: string;
  startsAt: Date;
  expiresAt: Date;
  appUrl: string;
}): EmailContent {
  const detailUrl = new URL(`/member/bookings/${encodeURIComponent(bookingId)}`, appUrl).href;
  const session = formatStudioDateTime(startsAt);
  const expiry = formatStudioDateTime(expiresAt);
  const subject = "LatinVM · Última semana para descargar tus grabaciones";
  const message = `Podés descargar las grabaciones de tu sesión en ${spaceName} del ${session} hasta el ${expiry} (hora de Buenos Aires).`;
  const action = "Entrá a tu reserva y guardá una copia antes de que venza el acceso.";
  const text = `Hola, ${memberName}.\n\n${message}\n${action}\n\n${detailUrl}`;
  const html = `<p>Hola, ${escapeHtml(memberName)}.</p><p>${escapeHtml(message)}</p><p>${action}</p><p><a href="${escapeHtml(detailUrl)}">Ver mi reserva</a></p>`;

  return { subject, text, html };
}

export function renderBookingTransactionalEmail({
  memberName,
  spaceName,
  startsAt,
  endsAt,
  actionLabel,
  appUrl,
}: BookingTransactionalEmailInput): EmailContent {
  const subject = `LatinVM: tu reserva fue ${actionLabel}`;
  const startLabel = formatStudioDateTime(startsAt);
  const endLabel = formatStudioDateTime(endsAt);
  const text = `Hola ${memberName},\n\nTu reserva en ${spaceName} fue ${actionLabel}.\nHorario vigente: ${startLabel} a ${endLabel}.\n\nPuedes revisar el detalle en ${appUrl}/member/bookings.`;
  const html = `<p>Hola ${escapeHtml(memberName)},</p><p>Tu reserva en <strong>${escapeHtml(spaceName)}</strong> fue <strong>${actionLabel}</strong>.</p><p>Horario vigente: <strong>${startLabel}</strong> a <strong>${endLabel}</strong>.</p><p>Puedes revisar el detalle en <a href="${escapeHtml(appUrl)}/member/bookings">${escapeHtml(appUrl)}/member/bookings</a>.</p>`;

  return { subject, text, html };
}

export function renderRenewalTransactionalEmail({
  memberName,
  planName,
  nextPaymentDueAt,
  quotaRemaining,
  appUrl,
}: {
  memberName: string;
  planName: string;
  nextPaymentDueAt: Date;
  quotaRemaining: number;
  appUrl: string;
}): EmailContent {
  const subject = `LatinVM: tu plan ${planName} fue renovado`;
  const nextControl = formatStudioDayMonth(nextPaymentDueAt);
  const text = `Hola ${memberName},\n\nTu plan ${planName} fue renovado correctamente.\nEl próximo control es el ${nextControl}.\nTenés ${availableQuota(quotaRemaining)}.\n\nPodés revisarlo en ${appUrl}/member/plan`;
  const html = `<p>Hola ${escapeHtml(memberName)},</p><p>Tu plan <strong>${escapeHtml(planName)}</strong> fue renovado correctamente.</p><p>El próximo control es el <strong>${nextControl}</strong>.</p><p>Tenés <strong>${availableQuota(quotaRemaining)}</strong>.</p><p>Podés revisarlo en <a href="${escapeHtml(appUrl)}/member/plan">${escapeHtml(appUrl)}/member/plan</a>.</p>`;

  return { subject, text, html };
}

export function renderSystemTestEmail({
  recipientName,
  appUrl,
  transportMode,
}: SystemTestEmailInput): EmailContent {
  const subject = "LatinVM: prueba de notificaciones";
  const text = `Hola ${recipientName},\n\nEste es un correo de prueba para validar la configuracion de notificaciones de LatinVM.\nModo de transporte activo: ${transportMode}.\n\nPanel administrativo: ${appUrl}/admin/settings`;
  const html = `<p>Hola ${escapeHtml(recipientName)},</p><p>Este es un correo de prueba para validar la configuracion de notificaciones de <strong>LatinVM</strong>.</p><p>Modo de transporte activo: <strong>${transportMode}</strong>.</p><p>Puedes volver al panel desde <a href="${escapeHtml(appUrl)}/admin/settings">${escapeHtml(appUrl)}/admin/settings</a>.</p>`;

  return { subject, text, html };
}

export type { EmailContent, MemberReminderEmailInput, StaffDigestEmailInput, SystemTestEmailInput };
