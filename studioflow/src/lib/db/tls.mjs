// The Supabase session pooler presents a chain rooted in the project's database CA.
// Trust it only for this connection, leaving the rest of Node's trust store unchanged.
/** @param {string} databaseUrl */
export function databaseTlsOptions(databaseUrl) {
  const encoded = process.env.SUPABASE_DB_CA_BASE64;
  if (!encoded) return {};

  const ca = Buffer.from(encoded, "base64").toString("utf8");
  if (!ca.includes("-----BEGIN CERTIFICATE-----") || !ca.includes("-----END CERTIFICATE-----")) {
    throw new Error("El certificado de PostgreSQL no tiene formato PEM válido.");
  }
  return {
    ssl: {
      ca,
      rejectUnauthorized: true,
      servername: new URL(databaseUrl).hostname,
    },
  };
}
