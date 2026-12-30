import type { Tier } from "./plans";
import {
  checkoutUrl,
  createAgreement,
  fetchAgreement,
  fetchInvoice,
  fetchPayment,
  findInvoices,
  paymentId,
  ProviderError,
  recoverAgreement,
  sellerId,
  type Agreement,
  type Invoice,
  type Payment,
} from "./provider";
import {
  creationFailure,
  linkedContract,
  ownedContract,
  reconciliationQueue,
  recordCharge,
  recordedCharge,
  reserve,
  saveAgreement,
  type Contract,
} from "./store";

async function bind(item: Agreement, seller: string, expected?: string) {
  if (item.collector_id !== seller || (expected && expected !== item.external_reference)) return null;
  return saveAgreement(item);
}

export async function checkout(student: string, tier: Tier): Promise<{ url: string } | { notice: string }> {
  if (!process.env.MP_ACCESS_TOKEN?.trim() || !process.env.MP_WEBHOOK_SECRET?.trim())
    return { notice: "unavailable" };
  const seller = await sellerId();
  const reservation = await reserve(student, tier);
  if (!reservation) return { notice: "existing" };
  const { row, created } = reservation;
  if (!created && (row.status !== "pending" || !row.preapproval_id)) return { notice: "existing" };
  try {
    const remote = created
      ? await createAgreement(row.id, row.email, tier)
      : await fetchAgreement(row.preapproval_id!);
    const saved = await bind(remote, seller, row.id);
    if (!saved) throw new Error("Invalid agreement");
    if (saved.row.status !== "pending") return { notice: "updated" };
    const url = checkoutUrl(remote);
    return url ? { url } : { notice: "error" };
  } catch (error) {
    if (created) {
      const rejected = error instanceof ProviderError && [400, 401, 403, 422].includes(error.code);
      await creationFailure(row.id, rejected);
    }
    return { notice: "error" };
  }
}

async function settle(row: Contract, invoice: string, payment: Payment, seller: string) {
  if (
    !payment.live_mode ||
    payment.collector_id !== seller ||
    payment.currency_id !== "ARS" ||
    payment.transaction_amount !== row.amount
  )
    return;
  await recordCharge(row, invoice, payment);
}

async function syncInvoice(row: Contract, invoice: Invoice, seller: string, fetched?: Payment) {
  const id = paymentId(invoice);
  if (
    !id ||
    invoice.preapproval_id !== row.preapproval_id ||
    invoice.currency_id !== "ARS" ||
    invoice.transaction_amount !== row.amount
  )
    return;
  const payment = fetched ?? (await fetchPayment(id));
  if (payment.id === id) await settle(row, invoice.id, payment, seller);
}

async function syncRecent(row: Contract, seller: string) {
  if (!row.preapproval_id) return;
  const recent = (await findInvoices("preapproval_id", row.preapproval_id))
    .filter((item) => paymentId(item))
    .sort((a, b) => Number(b.id) - Number(a.id))
    .slice(0, 3);
  await Promise.all(recent.map((invoice) => syncInvoice(row, invoice, seller)));
}

async function sync(row: Contract, seller: string, cancel = false) {
  if (!row.preapproval_id && row.age < 60) return "pending";
  const remote = row.preapproval_id
    ? await fetchAgreement(row.preapproval_id)
    : await recoverAgreement(row.id, row.email);
  if (!remote) {
    // Without an init_point no one could have authorized the abandoned checkout.
    if (row.age >= 600) await creationFailure(row.id, true);
    return row.age >= 600 ? "updated" : "pending";
  }
  const result = await bind(remote, seller, row.id);
  if (!result) return "error";
  if (cancel) {
    if (result.row.status === "cancelled") return "cancelled";
    const cancelled = await bind(await fetchAgreement(remote.id, true), seller, row.id);
    return cancelled?.row.status === "cancelled" ? "cancelled" : "error";
  }
  await syncRecent(result.row, seller);
  return "updated";
}

export async function manageSubscription(student: string, id: string, cancel: boolean) {
  const row = await ownedContract(student, id);
  if (!row) return "invalid";
  return sync(row, await sellerId(), cancel);
}

// Webhook bodies are only pointers. Match the authoritative invoice to the exact
// preapproval before crediting a payment, including the first regular payment.
export async function processEvent(topic: string, id: string): Promise<void> {
  if (topic === "subscription_preapproval") {
    const [remote, seller] = await Promise.all([fetchAgreement(id), sellerId()]);
    const saved = await bind(remote, seller);
    if (saved && remote.status === "authorized") await syncRecent(saved.row, seller);
    return;
  }
  if (topic !== "payment" && topic !== "subscription_authorized_payment") return;
  const [seller, payment] = await Promise.all([
    sellerId(),
    topic === "payment" ? fetchPayment(id) : undefined,
  ]);
  if (payment) {
    // A refund can arrive after the subscription has ended or its invoice has been retried.
    const prior = await recordedCharge(payment.id);
    if (prior) {
      const row = await linkedContract(prior.remote);
      if (row) await settle(row, prior.invoice, payment, seller);
      return;
    }
  }
  const invoice = payment ? (await findInvoices("payment_id", payment.id))[0] : await fetchInvoice(id);
  if (!invoice || !paymentId(invoice)) return;
  const remote = await fetchAgreement(invoice.preapproval_id);
  const saved = await bind(remote, seller);
  if (saved) await syncInvoice(saved.row, invoice, seller, payment);
}

export async function reconcileSubscriptions() {
  const queue = await reconciliationQueue();
  if (!queue.length) return { checked: 0, failed: 0 };
  const seller = await sellerId();
  let failed = 0;
  for (let i = 0; i < queue.length; i += 4) {
    const batch = await Promise.allSettled(queue.slice(i, i + 4).map((row) => sync(row, seller)));
    failed += batch.filter((result) => result.status === "rejected" || result.value === "error").length;
  }
  return { checked: queue.length, failed };
}
