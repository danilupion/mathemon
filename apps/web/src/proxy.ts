import { type NextRequest, NextResponse } from 'next/server';

import { contentSecurityPolicy, newNonce } from './content-security-policy';

/** Gives every page its Content Security Policy; it goes on the request too, which is where Next reads the nonce. */
export const proxy = (request: NextRequest): NextResponse => {
  const policy = contentSecurityPolicy(newNonce(), process.env.NODE_ENV === 'development');
  const headers = new Headers(request.headers);
  headers.set('content-security-policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', policy);
  return response;
};

// Build files, images and the API aren't pages.
export const config = { matcher: ['/((?!_next/static/|api/|pokemon/).*)'] };
