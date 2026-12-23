import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Context } from '@netlify/functions';
import { and, eq, getColumns, gt, lte } from 'drizzle-orm';
import { db } from '../db/index.js';
import { sessions, users } from '../db/schema.js';
import { fail } from './http.js';

const deriveKey = promisify(scrypt) as (
  password: string, salt: Buffer, length: number, options: Parameters<typeof scrypt>[3]
) => Promise<Buffer>;
const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const sessionName = 'schemesetu_session';
const sessionLifetime = 7 * 24 * 60 * 60;

const { password_hash, profile_details, ...publicUser } = getColumns(users);
export { publicUser };

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, 64, scryptOptions);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function verifyPassword(password: string, stored?: string) {
  const [salt, key] = stored?.split(':').map((part) => Buffer.from(part, 'hex')) ?? [];
  const actual = await deriveKey(password, salt ?? Buffer.alloc(16), 64, scryptOptions);
  return timingSafeEqual(new Uint8Array(actual), new Uint8Array(key ?? Buffer.alloc(64))) && Boolean(stored);
}

function sessionId(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function newSession() {
  const value = randomBytes(32).toString('base64url');
  return {
    value,
    row: { id: sessionId(value), expires_at: new Date(Date.now() + sessionLifetime * 1000) },
  };
}

function setSessionCookie(context: Context, value: string, maxAge: number) {
  context.cookies.set({
    name: sessionName,
    value,
    maxAge,
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: context.url.protocol === 'https:',
  });
}

export function rememberSession(context: Context, value: string) {
  setSessionCookie(context, value, sessionLifetime);
}

export async function signIn(context: Context, userId: number) {
  const session = newSession();
  await db.delete(sessions).where(and(eq(sessions.user_id, userId), lte(sessions.expires_at, new Date())));
  await db.insert(sessions).values({ ...session.row, user_id: userId });
  rememberSession(context, session.value);
}

export async function signOut(context: Context) {
  const value = context.cookies.get(sessionName);
  if (value) await db.delete(sessions).where(eq(sessions.id, sessionId(value)));
  setSessionCookie(context, '', 0);
}

export async function requireUser(context: Context) {
  const value = context.cookies.get(sessionName);
  if (!value) fail(401, 'Please sign in.');

  const [user] = await db.select(publicUser)
    .from(sessions)
    .innerJoin(users, eq(sessions.user_id, users.id))
    .where(and(eq(sessions.id, sessionId(value)), gt(sessions.expires_at, new Date())));
  if (!user) fail(401, 'Please sign in.');
  return user;
}
