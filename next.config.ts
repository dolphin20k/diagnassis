import type { NextConfig } from "next";

const securityHeaders = [
  // Safe subset that needs no per-request nonce: blocks framing, <base> hijacking, plugins and cross-site form posts.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // @react-pdf/renderer ships its own font/layout engine and must not be bundled for the server.
  serverExternalPackages: ["@react-pdf/renderer"],
  // pdfkit (used by @react-pdf/renderer) loads its built-in fonts through package "imports" (`#standard-fonts/...`),
  // which Next's file tracing does not follow. Without this the Netlify function is deployed without them and every
  // request crashes with "Cannot find module .../pdfkit/js/standard-fonts/Helvetica.cjs" (unhandled rejection).
  outputFileTracingIncludes: {
    "/**": ["./node_modules/pdfkit/js/standard-fonts/**/*", "./node_modules/pdfkit/js/data/**/*"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
