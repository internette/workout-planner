import { NextResponse, type NextRequest } from 'next/server';
import { bearerOf, connectionOn, safeReturnTo } from '@/shared/auth';
import { getAuth0 } from '@/backend/auth0/client';

// Public: the front door, a shared program's page, the design-system site (another app, forwarded by next.config.js), the SDK's own routes
// (/auth/...), and the token route, which answers 401 itself when signed out, so the page's code can tell. The assistant
// connector and its discovery document too: the connector checks its own bearer token (Claude has no session cookie)
// and answers 401 itself.
const isPublic = (path: string) =>
  path === '/welcome' ||
  // A shared program's page: anyone with the link can see it. It only reads that one program (see app/p/[id]).
  path.startsWith('/p/') ||
  path === '/api/token' ||
  path === '/api/mcp' ||
  path === '/api/oauth-protected-resource' ||
  path.startsWith('/.well-known/') ||
  path.startsWith('/design-system') ||
  path.startsWith('/auth/');

// The phone app has no session cookie: it signs its API requests with a bearer token, which each route checks itself
// (see backend/auth0/caller.ts) and answers 401 when it isn't good.
const isPhoneApi = (request: NextRequest) => request.nextUrl.pathname.startsWith('/api/') && !!bearerOf(request.headers.get('authorization'));

// On unless NEXT_PUBLIC_AUTH_REQUIRED=false (see shared/auth.ts).
const required = () => process.env.NEXT_PUBLIC_AUTH_REQUIRED !== 'false';

export async function middleware(request: NextRequest) {
  const { pathname, origin, search } = request.nextUrl;
  // Signed out: an API route answers 401 itself (a redirect would hand the page's fetch the front door's HTML, which it
  // would take for success). A page goes to the front door, which brings the person back to it once they're signed in.
  const toFrontDoor = () => {
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'signed_out' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    const door = new URL('/welcome', origin);
    if (pathname !== '/') door.searchParams.set('returnTo', safeReturnTo(pathname + search));
    return NextResponse.redirect(door);
  };

  // Sign-in goes only through a provider that's switched on in vendors.config.ts. Without a connection Auth0 would show its
  // own page with every provider, so that's refused too.
  if (pathname === '/auth/login' && !connectionOn(request.nextUrl.searchParams.get('connection'))) {
    return NextResponse.redirect(new URL('/welcome?error=failed', origin));
  }

  const auth0 = getAuth0();
  if (!auth0) {
    // Sign-in is not configured, so nobody can be signed in. The front door says so.
    return required() && !isPublic(pathname) && !isPhoneApi(request) ? toFrontDoor() : NextResponse.next();
  }

  // Mounts /auth/login, /auth/callback and /auth/logout, and keeps the session cookie fresh. Its response must be
  // the one returned, or cookie updates are lost.
  const response = await auth0.middleware(request);
  if (pathname.startsWith('/auth/')) return response;

  if (required() && !isPublic(pathname) && !isPhoneApi(request) && !(await auth0.getSession(request))) return toFrontDoor();
  return response;
}

export const config = {
  // Static files and the icon/manifest routes stay out of it: browsers fetch those without the session cookie.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|manifest.webmanifest|sw.js|offline.html|icons/|brand/|sitemap.xml|robots.txt).*)'],
};
