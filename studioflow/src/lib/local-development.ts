export function isLocalDevelopment() {
  return process.env.NODE_ENV === "development" &&
    process.env.STUDIOFLOW_LOCAL === "true" &&
    process.env.APP_URL === "http://localhost:4174" &&
    !process.env.VERCEL && !process.env.CI;
}

export function needsLocalSetup() {
  return isLocalDevelopment() && !process.env.NEXT_PUBLIC_SUPABASE_URL;
}
