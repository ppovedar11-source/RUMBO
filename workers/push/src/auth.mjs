import { createRemoteJWKSet, jwtVerify } from 'jose';

const firebaseKeys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

export async function authenticate(request, projectId) {
  if (!/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId || '')) return null;
  const header = request.headers.get('Authorization') || '';
  const match = /^Bearer ([^\s]+)$/.exec(header);
  if (!match) return null;
  try {
    const { payload } = await jwtVerify(match[1], firebaseKeys, {
      issuer: 'https://securetoken.google.com/' + projectId,
      audience: projectId,
      algorithms: ['RS256']
    });
    if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128 ||
        typeof payload.iat !== 'number' || typeof payload.exp !== 'number') return null;
    return payload.sub;
  } catch {
    return null;
  }
}
