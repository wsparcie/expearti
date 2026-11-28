import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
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
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; connect-src 'self' http://localhost:5001 http://127.0.0.1:5001 https:; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; frame-src https://www.openstreetmap.org;",
          },
        ],
      },
    ]
  },
}

export default nextConfig
