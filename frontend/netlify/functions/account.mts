import { randomUUID } from 'node:crypto';
import type { Config, Context } from '@netlify/functions';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { sessions, users } from '../../db/schema.js';
import { hashPassword, newSession, publicUser, rememberSession, signIn, verifyPassword } from '../../lib/accounts.js';
import { fail, handleRequest, json, readJson } from '../../lib/http.js';

const profileText = (max: number, fallback: string) =>
  z.string().trim().max(max).optional().transform((value) => value || fallback);
const optionalText = (max: number) => z.string().trim().max(max).nullish();

const registerForm = z.object({
  full_name: z.string().trim().min(1, 'Enter your full name.').max(120),
  email: z.string().trim().max(120).email('Enter a valid email address.').toLowerCase(),
  mobile: z.string().trim().max(20).refine(
    (value) => /^\+?[\d ()-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, '')),
    'Enter a valid mobile number.',
  ),
  password: z.string().min(8, 'Use at least 8 characters for your password.').max(128),
  age: z.number().int().min(1).max(120).nullish(),
  annual_income: z.number().int().min(0).max(2_147_483_647).nullish().transform((value) => value ?? 200000),
  state: profileText(60, 'Tamil Nadu'),
  district: profileText(60, 'Chennai'),
  community_category: profileText(30, 'General'),
  occupation: profileText(60, 'Student'),
  education_qualification: profileText(80, 'Undergraduate'),
  aadhaar_last4: z.string().regex(/^\d{4}$/, 'Enter the last four digits of Aadhaar.').nullish(),
  father_or_spouse_name: optionalText(120),
  date_of_birth: optionalText(20),
  gender: optionalText(20),
  residence_type: optionalText(20),
  address: optionalText(2000),
  pincode: optionalText(12),
  disability: z.boolean().optional(),
});

const loginForm = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or OTR ID.').max(120),
  password: z.string().min(1, 'Enter your password.').max(128),
});

async function register(request: Request, context: Context) {
  const {
    password, age, father_or_spouse_name, date_of_birth, gender,
    residence_type, address, pincode, disability, ...profile
  } = await readJson(request, registerForm);
  const { value, row } = newSession();
  const passwordHash = await hashPassword(password);
  const otrId = `OTR-${randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()}`;

  const user = await db.transaction(async (transaction) => {
    const [created] = await transaction.insert(users).values({
      ...profile,
      otr_id: otrId,
      password_hash: passwordHash,
      profile_details: { age, father_or_spouse_name, date_of_birth, gender, residence_type, address, pincode, disability },
    }).onConflictDoNothing({ target: users.email }).returning(publicUser);
    if (!created) fail(409, 'An account with this email already exists. Please sign in.');

    await transaction.insert(sessions).values({ ...row, user_id: created.id });
    return created;
  });

  rememberSession(context, value);
  return json({ user }, 201);
}

async function login(request: Request, context: Context) {
  const { identifier, password } = await readJson(request, loginForm);
  const [user] = await db.select({ ...publicUser, password_hash: users.password_hash })
    .from(users)
    .where(identifier.includes('@') ? eq(users.email, identifier.toLowerCase()) : eq(users.otr_id, identifier.toUpperCase()))
    .limit(1);

  const valid = await verifyPassword(password, user?.password_hash);
  if (!valid || !user) fail(401, 'The email, OTR ID or password is incorrect.');

  const { password_hash, ...profile } = user;
  await signIn(context, user.id);
  return json({ user: profile });
}

export default (request: Request, context: Context) => handleRequest(async () => {
  if (context.url.pathname.replace(/\/$/, '') === '/api/auth/register') return register(request, context);
  return login(request, context);
});

export const config: Config = {
  path: ['/api/auth/register', '/api/auth/login'],
  method: 'POST',
  rateLimit: { windowSize: 60, windowLimit: 30, aggregateBy: ['ip', 'domain'] },
};
