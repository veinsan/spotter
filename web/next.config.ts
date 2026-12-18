import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The old upload page now lives inside /monitoring.
  redirects: async () => [{ source: "/analisis", destination: "/monitoring", permanent: false }],
};

export default config;
