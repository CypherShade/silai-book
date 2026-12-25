// standalone output, security headers + CSP, serverExternalPackages: ["pdfkit"] [A]
import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

/**
 * Content Security Policy.
 *
 * Next.js injects small inline scripts to hydrate the page, so script-src needs
 * 'unsafe-inline' unless we switch to per-request nonces in middleware (which
 * makes every page dynamic). Dev mode also needs 'unsafe-eval' and a websocket
 * for hot reload.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  // Browsers ignore HSTS over plain http, so this only takes effect behind HTTPS (Render/Railway).
  ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]),
];

const nextConfig: NextConfig = {
  // Self-contained server in .next/standalone for the production Docker image.
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,

  // pdfkit locates its data files from its own path at runtime, so it must not
  // be bundled. pg is already external by default.
  serverExternalPackages: ['pdfkit'],

  // Copy pdfkit's data folder (sRGB ICC profile), its standard fonts (it loads Helvetica on start) and the slip's fonts into the standalone output for the slip route.
  outputFileTracingIncludes: {
    '/api/orders/*/slip': [
      './node_modules/pdfkit/js/data/**/*',
      './node_modules/pdfkit/js/standard-fonts/**/*',
      './src/assets/slip/*.{ttf,woff}',
    ],
  },

  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com' }],
  },

  // CI runs `npm run lint` as its own step; don't lint twice inside `next build`.
  eslint: { ignoreDuringBuilds: true },

  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // API responses are per-user: never cache them in shared caches.
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
};

export default nextConfig;
