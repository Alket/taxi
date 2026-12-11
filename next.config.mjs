/** @type {import('next').NextConfig} */
const nextConfig = {
  // Smaller production image for Docker.
  output: "standalone",
  poweredByHeader: false,
  // Allow overriding when `.next` is owned by the Docker container user.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Allow the app to be reached via ngrok during local PayPal testing.
  allowedDevOrigins: ["wriggle-dollhouse-unhidden.ngrok-free.dev"],
  experimental: {
    // Inline critical CSS in production to eliminate render-blocking stylesheet round-trips on mobile.
    inlineCss: true,
  },
  images: {
    // WebP encodes ~15× faster than AVIF on VPS CPU while cutting JPEG size 65–80%.
    formats: ["image/webp"],
    deviceSizes: [480, 640, 750, 828, 1080, 1200, 1920],
    qualities: [60, 75],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Local /uploads/* are same-origin. External CMS heroes are limited to
    // hosts we actually use — not a wildcard HTTPS allowlist.
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
      { protocol: "https", hostname: "www.welcomepickups.com" },
    ],
  },
  async headers() {
    const locale = "it|de|pl|tr|uk|ru"
    const confirmationHeaders = [
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Cache-Control", value: "private, no-store" },
    ]
    const cspReportOnly = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://pagead2.googlesyndication.com https://www.clarity.ms https://scripts.clarity.ms https://js.stripe.com https://invitejs.trustpilot.com https://widget.trustpilot.com https://maps.googleapis.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https://fonts.gstatic.com",
      "connect-src 'self' https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://pagead2.googlesyndication.com https://www.google.com https://*.clarity.ms https://c.bing.com https://api.stripe.com https://*.stripe.com https://api.pokpay.io https://api-staging.pokpay.io https://*.pokpay.io https://api-m.paypal.com https://api-m.sandbox.paypal.com https://*.trustpilot.com https://maps.googleapis.com",
      "frame-src 'self' https:",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
      "form-action 'self' https:",
    ].join("; ")
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "Content-Security-Policy-Report-Only",
            value: cspReportOnly,
          },
        ],
      },
      {
        source: "/book/confirmation/:path*",
        headers: confirmationHeaders,
      },
      {
        source: `/:locale(${locale})/book/confirmation/:path*`,
        headers: confirmationHeaders,
      },
      {
        source: "/marketing/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ]
  },
  async redirects() {
    const locale = "it|de|pl|tr|uk|ru"
    const destAliases = [
      ["saranda", "sarande"],
      ["vlora", "vlore"],
      ["scutari", "shkoder"],
      ["shkodra", "shkoder"],
      ["durazzo", "durres"],
      ["valona", "vlore"],
    ]

    const destinationRedirects = destAliases.flatMap(([from, to]) => [
      {
        source: `/destinations/${from}`,
        destination: `/destinations/${to}`,
        permanent: true,
      },
      {
        source: `/:locale(${locale})/destinations/${from}`,
        destination: `/:locale/destinations/${to}`,
        permanent: true,
      },
    ])

    return [
      ...destinationRedirects,
      // Broken URL picked up by Google Search Console.
      {
        source: "/\\$",
        destination: "/",
        permanent: true,
      },
      {
        source: `/:locale(${locale})/\\$`,
        destination: "/:locale",
        permanent: true,
      },
    ]
  },
  async rewrites() {
    // beforeFiles: must run BEFORE the public/ filesystem check.
    // In standalone production, runtime uploads on the Docker volume are not in
    // the build-time public manifest — afterFiles rewrites never run, so admin
    // <img src="/uploads/pages/…"> 404s while next/image still reads the file
    // from disk (marketing looks fine). Local `next dev` serves public live, so
    // the bug only shows online.
    return {
      beforeFiles: [
        {
          source: "/uploads/pages/:filename",
          destination: "/api/uploads/pages/:filename",
        },
      ],
      // Serve the IndexNow ownership verification file at `/<key>.txt` without
      // shadowing static files in public/ or built-in routes like /robots.txt.
      afterFiles: [
        {
          source: "/:key([a-zA-Z0-9-]{8,128}).txt",
          destination: "/api/indexnow-key/:key",
        },
      ],
    }
  },
}

export default nextConfig
