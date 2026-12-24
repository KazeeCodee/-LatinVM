import type { NextConfig } from "next";
import withRspack from "next-rspack";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: __dirname,
  turbopack: { root: __dirname },
  poweredByHeader: false,
  devIndicators: false,
};

const useRspack = process.env.USE_NEXT_RSPACK === "true";

export default useRspack ? withRspack(nextConfig) : nextConfig;
