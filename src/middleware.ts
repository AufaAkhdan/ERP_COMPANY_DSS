import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE_NAME = 'spk_session';

const PUBLIC_AUTH_PATHS = new Set([
  '/login',
  '/admin/login',
  '/register',
  '/lupa-password',
  '/reset-password',
]);

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  if (PUBLIC_AUTH_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  if (!hasCookie) {
    const targetLogin = pathname.startsWith('/admin') ? '/admin/login' : '/login';
    const url = request.nextUrl.clone();
    url.pathname = targetLogin;
    const nextTarget = `${pathname}${search}`;
    if (nextTarget && nextTarget !== '/' && nextTarget.startsWith('/') && !nextTarget.startsWith('//')) {
      url.searchParams.set('next', nextTarget);
    }
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
