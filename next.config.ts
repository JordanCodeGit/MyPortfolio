import type { NextConfig } from "next";

const developing = process.env.NODE_ENV === "development";

/**
 * What this page may load and do: only its own files, and nobody may put it in a frame.
 * Next.js writes the data of a static page as inline scripts, so scripts need 'unsafe-inline'. The page takes no
 * input and shows nothing from other sites, so there is nothing to inject through.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${developing ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `connect-src 'self'${developing ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

const security = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
];

/** The address of these files changes with their content (see `version` in world.json). */
const forever = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    { source: "/:path*", headers: security },
    { source: "/town/:file*", headers: forever },
    { source: "/sound/:file*", headers: forever },
  ],
};

export default nextConfig;
