import { drizzle } from "drizzle-orm/pg-proxy";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendDailyReminderNotifications } from "./dispatcher";

const { sendEmail, getEnv } = vi.hoisted(() => ({ sendEmail: vi.fn(), getEnv: vi.fn() }));
vi.mock("@/lib/email/transport", () => ({ sendEmail }));
vi.mock("@/lib/env", () => ({ getEnv }));
vi.mock("@/lib/logger", () => ({ logger: { info: vi.fn(), error: vi.fn() } }));
vi.mock("@/modules/alerts/queries", () => ({
  listRenewalAlerts: async () => ({ upcomingRenewals: [], lowQuotaPlans: [] }),
}));
vi.mock("@/modules/notifications/queries", () => ({ listStaffNotificationRecipients: async () => [] }));
vi.mock("@/lib/db", () => ({ getDb: () => db }));

const now = new Date("2026-12-20T12:00:00Z");
const booking = {
  booking_id: "782602f4-f03e-4ac3-ac12-d84ebbf959ae",
  starts_at: "2026-11-26T13:00:00Z",
  expires_at: "2026-12-27T12:00:00Z",
  member_email: "ana@example.invalid",
  member_name: "Ana & Sol",
  space_name: "Sala <A>",
};
const query = vi.fn();
const db = drizzle(query);

describe("recordatorios de grabaciones", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getEnv.mockReturnValue({ APP_URL: "https://latinvm.example/", EMAIL_TRANSPORT_MODE: "resend" });
    sendEmail.mockResolvedValue({ status: "sent", providerMessageId: "test" });
    query.mockResolvedValue({ rows: [] });
  });

  it("busca accesos vigentes en su última semana, sin leer enlaces ni depender de la vigencia del plan", async () => {
    const result = await sendDailyReminderNotifications(now);
    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain("d.expires_at > $1 and d.expires_at <= $2");
    expect(params.slice(0, 2)).toEqual(["2026-12-20T12:00:00.000Z", "2026-12-27T12:00:00.000Z"]);
    expect(sql).toContain("b.status in ('confirmed', 'completed')");
    expect(sql).toContain("p.id = m.profile_id");
    expect(sql).toContain("m.status = 'active' and p.status = 'active' and p.role in ('member','student')");
    expect(sql).not.toMatch(/folder_url|member_plans/);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(result.deliveryReminderCount).toBe(0);
  });

  it("usa el mismo identificador al repetir el cron y enlaza solo a la reserva autenticada", async () => {
    query.mockResolvedValueOnce({ rows: [booking] })
      .mockResolvedValueOnce({ rows: [["claimed"]] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [booking] })
      .mockResolvedValueOnce({ rows: [] }); // Another run already claimed this period.
    const first = await sendDailyReminderNotifications(now);
    const repeat = await sendDailyReminderNotifications(new Date("2026-12-21T12:00:00Z"));
    expect(first).toMatchObject({ deliveryReminderCount: 1, sent: 1 });
    expect(repeat).toMatchObject({ deliveryReminderCount: 1, skipped: 1 });
    const key = `delivery-expiry:${booking.booking_id}:2026-12-27T12:00:00.000Z`;
    for (const i of [1, 4]) {
      const [statement, params] = query.mock.calls[i];
      expect(statement).toContain('on conflict ("dedupe_key") do update');
      expect(params).toContain(key);
      expect(params).toContain("failed");
      expect(params).not.toContain("sent");
    }
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const [email] = sendEmail.mock.calls[0];
    expect(email.to).toBe(booking.member_email);
    expect(email.idempotencyKey).toBe(key);
    const link = `https://latinvm.example/member/bookings/${booking.booking_id}`;
    expect(email.text).toContain(link);
    expect(email.text).toContain("27/12/2026");
    expect(email.text).toContain("09:00");
    expect(email.html).toContain(`href="${link}"`);
    expect(email.html).toContain("Ana &amp; Sol");
    expect(email.html).toContain("Sala &lt;A&gt;");
    expect(email.html).not.toContain("drive.google.com");
  });

  it("permite un nuevo recordatorio después de reactivar el acceso", async () => {
    const extended = { ...booking, expires_at: "2027-01-27T12:00:00Z" };
    query.mockResolvedValueOnce({ rows: [extended] }).mockResolvedValueOnce({ rows: [["new"]] });
    await sendDailyReminderNotifications(new Date("2027-01-21T12:00:00Z"));
    expect(sendEmail.mock.calls[0][0].idempotencyKey).toBe(
      `delivery-expiry:${booking.booking_id}:2027-01-27T12:00:00.000Z`,
    );
  });

  it("registra un error de correo y mantiene el resto del informe", async () => {
    query.mockResolvedValueOnce({ rows: [booking] }).mockResolvedValueOnce({ rows: [["failed-id"]] });
    sendEmail.mockRejectedValueOnce(new Error("Proveedor no disponible"));
    const result = await sendDailyReminderNotifications(now);
    expect(result).toMatchObject({ deliveryReminderCount: 1, attempted: 1, failed: 1, sent: 0 });
    expect(query.mock.calls[2][1]).toContain("failed");
  });

  it("no repite las simulaciones en modo log y permite enviar si luego se activa el correo", async () => {
    getEnv.mockReturnValue({ APP_URL: "https://latinvm.example", EMAIL_TRANSPORT_MODE: "log" });
    query.mockResolvedValueOnce({ rows: [booking] }).mockResolvedValueOnce({ rows: [] });
    const simulated = await sendDailyReminderNotifications(now);
    expect(simulated.skipped).toBe(1);
    expect(query.mock.calls[1][1]).not.toContain("skipped");
    getEnv.mockReturnValue({ APP_URL: "https://latinvm.example", EMAIL_TRANSPORT_MODE: "resend" });
    query.mockResolvedValueOnce({ rows: [booking] }).mockResolvedValueOnce({ rows: [["reclaimed"]] });
    const active = await sendDailyReminderNotifications(now);
    expect(active.sent).toBe(1);
    expect(query.mock.calls[3][1]).toContain("skipped");
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("señala fallos al consultar las entregas y mantiene el resumen diario", async () => {
    query.mockRejectedValueOnce(new Error("Fuera de servicio"));
    const result = await sendDailyReminderNotifications(now);
    expect(result).toMatchObject({ deliveryReminderCount: 0, failed: 1, sent: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
