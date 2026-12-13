import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'

export async function middleware(request: NextRequest) {
  const token = await getToken({ req: request })
  const isAuthPage = request.nextUrl.pathname.startsWith('/auth')

  if (isAuthPage) {
    return NextResponse.next()
  }

  if (!token?.sid) {
    const redirectUrl = new URL('/auth/signin', request.url)
    redirectUrl.searchParams.set('callbackUrl', request.nextUrl.pathname)
    return NextResponse.redirect(redirectUrl)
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
     * - Site icons, including iOS requests without a session cookie
     * - public folder
     */
    '/((?!api|_next/static|_next/image|favicon\\.ico$|icon\\.svg$|icon1\\.png$|apple-icon\\.png$|apple-touch-icon(?:-precomposed)?\\.png$|public).*)',
  ],
}
