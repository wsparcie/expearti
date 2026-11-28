import type { NextConfig } from 'next'

const isDevelopment = process.env.NODE_ENV !== 'production'

// In development Next/Turbopack needs eval for HMR; production does not.
const scriptSource = isDevelopment
  ? "'self' 'unsafe-eval' 'unsafe-inline'"
  : "'self' 'unsafe-inline'"

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSource}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self' http://localhost:5001 http://127.0.0.1:5001 https:",
  'frame-src https://www.openstreetmap.org',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ')

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Lint is run separately and is non-blocking in CI (existing debt); keep
  // `next build` to type-checking only so the build isn't gated on lint.
  eslint: { ignoreDuringBuilds: true },
  env: {
    NEXT_PUBLIC_API_URL:
      process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:5001',
  },
  // Same-origin API: the browser calls /api/... and Next forwards it to the backend,
  // so the public site needs one hostname and no CORS. BACKEND_URL is read at build.
  async rewrites() {
    const backend = process.env.BACKEND_URL
    return backend
      ? [{ source: '/api/:path*', destination: `${backend}/:path*` }]
      : []
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self)',
          },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
        ],
      },
    ]
  },
}

export default nextConfig
