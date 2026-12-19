import type { NextConfig } from "next";

const api = process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : "";
// The team's GPU PC opens a Cloudflare quick tunnel with a new address each run (scripts/serve-gpu.ps1), so uploads may go to any of them
const tunnels = "https://*.trycloudflare.com";

// shortcut: static pages cannot carry a nonce, so inline scripts are allowed; move to a nonce from middleware if the site ever shows user content
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self'",
  `connect-src 'self' ${tunnels} ${api}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const security = [
  // dev mode needs eval and a websocket, so the policy applies to production builds only
  ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: csp }] : []),
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  headers: async () => [{ source: "/:path*", headers: security }],
  redirects: async () => [
    // The old upload page now lives inside /monitoring.
    { source: "/analisis", destination: "/monitoring", permanent: false },
    // The first Vercel domain still points here; send visitors to the current one.
    { source: "/:path*", has: [{ type: "host", value: "spotter-three-tau.vercel.app" }], destination: "https://spotter-koica.vercel.app/:path*", permanent: false },
  ],
};

export default config;
