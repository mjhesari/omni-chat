import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Mutable credentials are deployment state, never build artifacts.
  outputFileTracingExcludes: {
    "/*": [".omnidesk/**/*"],
    "next-server": [".omnidesk/**/*"],
  },
};

export default nextConfig;
