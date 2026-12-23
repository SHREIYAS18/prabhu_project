import type { Config, Context } from '@netlify/functions';
import { requireUser, signOut } from '../../lib/accounts.js';
import { handleRequest, json, requireJson, fail } from '../../lib/http.js';

export default (request: Request, context: Context) => handleRequest(async () => {
  const pathname = context.url.pathname.replace(/\/$/, '');
  if (request.method === 'GET' && pathname === '/api/auth/session') {
    return json({ user: await requireUser(context) });
  }
  if (request.method === 'POST' && pathname === '/api/auth/logout') {
    requireJson(request);
    await signOut(context);
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  }
  fail(405, 'Method not allowed.');
});

export const config: Config = {
  path: ['/api/auth/session', '/api/auth/logout'],
  method: ['GET', 'POST'],
};
