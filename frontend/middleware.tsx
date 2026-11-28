import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  const token =
    request.cookies.get('access_token')?.value ||
    request.cookies.get('refresh_token')?.value ||
    request.headers.get('authorization')?.replace('Bearer ', '')

  const publicRoutes = [
    '/login',
    '/register',
    '/',
    '/auth/login',
    '/auth/register',
    '/auth/verify-email',
    '/auth/forgot-password',
    '/auth/reset-password',
    '/privacy',
    '/terms',
    '/cookies',
  ]
  const isPublicRoute =
    publicRoutes.includes(pathname) || pathname.startsWith('/invitations/')

  if (!token && !isPublicRoute) {
    const loginUrl = new URL('/auth/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  if (
    token &&
    (pathname === '/login' ||
      pathname === '/register' ||
      pathname === '/auth/login' ||
      pathname === '/auth/register')
  ) {
    const redirectParameter = request.nextUrl.searchParams.get('redirect')
    if (!redirectParameter) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     */
    String.raw`/((?!api|_next/static|_next/image|favicon.ico|.*\.png|.*\.jpg|.*\.jpeg|.*\.gif|.*\.svg).*)`,
  ],
}
