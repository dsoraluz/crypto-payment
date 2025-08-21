export function requireBasicAuth(request) {
  const wantUser = process.env.ADMIN_USER || '';
  const wantPass = process.env.ADMIN_PASS || '';
  if (!wantUser) return; // disabled if no creds set

  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Basic ') ? header.slice(6) : '';
  const [user, pass] = Buffer.from(token || '', 'base64').toString().split(':');

  if (user === wantUser && pass === wantPass) return;

  throw new Response('Unauthorized', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Ops"' },
  });
}
