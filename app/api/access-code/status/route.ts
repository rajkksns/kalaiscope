import { cookies } from 'next/headers';
import { createLogger } from '@/lib/logger';
import { apiSuccess } from '@/lib/server/api-response';
import { verifyAccessToken } from '@/lib/server/access-token';
import {
  AccessGateUnavailableError,
  isAccessTokenFreshForGate,
} from '@/lib/server/access-code-store';
import { cookiesAreSecure } from '@/lib/server/cookie-secure';

export const dynamic = 'force-dynamic';

const log = createLogger('AccessCodeStatus');

export async function GET() {
  const accessCode = process.env.ACCESS_CODE;
  const enabled = !!accessCode;

  let authenticated = false;
  let shouldClearCookie = false;
  if (enabled) {
    const cookieStore = await cookies();
    const token = cookieStore.get('openmaic_access')?.value;
    if (token) {
      if (!verifyAccessToken(token, accessCode)) {
        shouldClearCookie = true;
      } else {
        try {
          authenticated = await isAccessTokenFreshForGate(token);
          shouldClearCookie = !authenticated;
        } catch (error) {
          if (!(error instanceof AccessGateUnavailableError)) {
            log.warn('Unexpected error checking access gate freshness', {
              name: error instanceof Error ? error.name : 'UNKNOWN',
            });
          }
          authenticated = false;
        }
      }
    }
  }

  const response = apiSuccess({ enabled, authenticated });
  response.headers.set('Cache-Control', 'no-store');
  if (shouldClearCookie) {
    response.cookies.set('openmaic_access', '', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
      secure: cookiesAreSecure(),
    });
  }
  return response;
}
