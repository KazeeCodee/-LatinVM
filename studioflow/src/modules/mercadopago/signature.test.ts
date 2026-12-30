// @vitest-environment node
import { verifyMercadoPagoSignature } from "./signature";

const secret = "secreto-ficticio";
const nowMs = 1_800_000_000_000;
// Vectores calculados por separado con Web Crypto, con el ID de la URL en minúsculas.
const secondsHash = "e89825bd2a80a82b658f5652579f85ee44ddaaea632029dd26cf5c7efbc771a2";
const millisHash = "25af69fe8e1cc6533ab4033267c963bf21156b89262d88f6ac4e804d96237167";
const signature = `ts=1800000000,v1=${secondsHash}`;

function notification(query = "data.id=ORD123Ab", header = signature) {
  return new Request(`https://example.test/webhook?${query}`, {
    method: "POST",
    headers: { "x-request-id": "Prueba-01", "x-signature": header },
    body: JSON.stringify({ data: { id: "ORD123Ab" } }),
  });
}

it("verifica el ID de la URL en minúsculas sin consumir el cuerpo", () => {
  const request = notification("type=order&data.id=%4FRD123Ab");
  expect(verifyMercadoPagoSignature(request, secret, nowMs)).toBe(true);
  expect(request.bodyUsed).toBe(false);
});

it("conserva los dígitos del ID y admite milisegundos, espacios y campos en otro orden", () => {
  const request = notification("data.id=9007199254740993", `v1 = ${millisHash}, ts = 1800000000123`);
  expect(verifyMercadoPagoSignature(request, secret, nowMs + 123)).toBe(true);
});

it.each([-300_001, -300_000, 300_000, 300_001])("aplica la tolerancia de cinco minutos con desfase de %i ms", (offset) => {
  const accepted = Math.abs(offset) <= 300_000;
  expect(verifyMercadoPagoSignature(notification(), secret, nowMs + offset)).toBe(accepted);
  const millis = notification("data.id=9007199254740993", `ts=1800000000123,v1=${millisHash}`);
  expect(verifyMercadoPagoSignature(millis, secret, nowMs + 123 + offset)).toBe(accepted);
});

it.each(["", "   ", "otro-secreto"])("rechaza el secreto incorrecto o vacío %j", (key) => {
  expect(verifyMercadoPagoSignature(notification(), key, nowMs)).toBe(false);
});

it.each(["x-signature", "x-request-id"])("exige el encabezado %s", (name) => {
  const request = notification();
  request.headers.delete(name);
  expect(verifyMercadoPagoSignature(request, secret, nowMs)).toBe(false);
});

it.each(["prueba-01", "", "Prueba-01, Prueba-01"])("rechaza el x-request-id cambiado o ambiguo %j", (id) => {
  const request = notification();
  request.headers.set("x-request-id", id);
  expect(verifyMercadoPagoSignature(request, secret, nowMs)).toBe(false);
});

it.each([
  "id=ORD123Ab",
  "data.id=",
  "data.id=otro",
  "data.id=ORD123Ab&data.id=otro",
  "data.id=ORD123Ab&data%2Eid=ORD123Ab",
])("rechaza el ID ausente, alterado o duplicado aunque el cuerpo sea correcto (%s)", (query) => {
  expect(verifyMercadoPagoSignature(notification(query), secret, nowMs)).toBe(false);
});

it.each([
  `v1=${secondsHash}`,
  "ts=1800000000",
  `ts=1800000000,v2=${secondsHash}`,
  `${signature},v2=${secondsHash}`,
  `${signature},v1=${secondsHash}`,
  `${signature},ts=1800000000`,
  `${signature}=`,
  `${signature}a`,
  `${signature}zz`,
  signature.slice(0, -1),
  signature.replace("e898", "z898"),
  signature.replace("e898", "f898"),
  signature.replace("1800000000", "1800000001"),
  signature.replace("1800000000", "1.8e9"),
])("rechaza una firma incompleta, ambigua o alterada (%s)", (header) => {
  expect(verifyMercadoPagoSignature(notification(undefined, header), secret, nowMs)).toBe(false);
});
