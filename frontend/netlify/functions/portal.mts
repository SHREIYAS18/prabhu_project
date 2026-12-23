import { randomUUID } from 'node:crypto';
import type { Config, Context } from '@netlify/functions';
import { and, asc, count, desc, eq, getColumns, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.js';
import { applications, schemes, users } from '../../db/schema.js';
import { requireUser } from '../../lib/accounts.js';
import catalog from '../../lib/portal-catalog.json' with { type: 'json' };
import { fail, handleRequest, json, readJson, requireJson } from '../../lib/http.js';

const schemeFilters = z.object({
  item_type: z.enum(['scheme', 'exam', 'all']).default('all'),
  status: z.enum(['active', 'closed', 'all']).default('active'),
  field: z.string().optional(),
  state: z.string().optional(),
});

const applicationForm = z.object({
  scheme_id: z.number().int().min(1).max(2_147_483_647),
  form_data: z.object({ declaration: z.literal(true, 'Confirm the declaration before submitting.') }).passthrough(),
});

const { portal_url, ...schemeListColumns } = getColumns(schemes);
const applicationSummary = {
  reference_no: applications.reference_no,
  scheme_id: schemes.id,
  scheme_title: schemes.title,
  item_type: schemes.item_type,
  level: schemes.level,
  state: schemes.state,
  field_category: schemes.field_category,
  submitted_at: applications.submitted_at,
};

async function ensureCatalog() {
  const [entry] = await db.select({ id: schemes.id }).from(schemes).limit(1);
  if (!entry) {
    await db.insert(schemes).values(catalog.schemeCatalog).onConflictDoNothing({ target: schemes.external_id });
  }
}

async function listSchemes(url: URL) {
  const filters = schemeFilters.safeParse(Object.fromEntries(url.searchParams));
  if (!filters.success) fail(400, 'Choose valid scheme filters.');
  const { item_type, status, field, state } = filters.data;
  const conditions: SQL[] = [];
  if (item_type !== 'all') conditions.push(eq(schemes.item_type, item_type));
  if (field && field !== 'All') conditions.push(eq(schemes.field_category, field));
  if (state && state !== 'All') conditions.push(eq(schemes.state, state));

  await ensureCatalog();
  const rows = await db.select(schemeListColumns).from(schemes).where(and(...conditions)).orderBy(asc(schemes.id));
  const today = new Date().toISOString().slice(0, 10);
  const items = rows.map((row) => ({ ...row, is_active: !row.last_date || row.last_date >= today }));
  return json(status === 'all' ? items : items.filter((item) => item.is_active === (status === 'active')));
}

async function syncSchemes() {
  const inserted = await db.transaction(async (transaction) => {
    const added = await transaction.insert(schemes).values(catalog.schemeCatalog)
      .onConflictDoNothing({ target: schemes.external_id }).returning({ id: schemes.id });
    await transaction.insert(schemes).values(catalog.schemeCatalog).onConflictDoUpdate({
      target: schemes.external_id,
      set: {
        title: sql`excluded.title`,
        source_portal: sql`excluded.source_portal`,
        portal_url: sql`excluded.portal_url`,
        item_type: sql`excluded.item_type`,
        level: sql`excluded.level`,
        state: sql`excluded.state`,
        field_category: sql`excluded.field_category`,
        benefit_summary: sql`excluded.benefit_summary`,
        last_date: sql`excluded.last_date`,
        eligibility_rules: sql`excluded.eligibility_rules`,
        required_documents: sql`excluded.required_documents`,
      },
    });
    return added.length;
  });
  return json({
    status: 'ok',
    created: inserted,
    updated: catalog.schemeCatalog.length - inserted,
    synced_at: new Date().toISOString(),
  });
}

async function submitApplication(request: Request, userId: number) {
  const { scheme_id, form_data } = await readJson(request, applicationForm);
  const [scheme] = await db.select().from(schemes).where(eq(schemes.id, scheme_id));
  if (!scheme) fail(404, 'Item not found.');
  if (scheme.last_date && scheme.last_date < new Date().toISOString().slice(0, 10)) {
    fail(400, 'The application deadline has ended.');
  }

  const [application] = await db.insert(applications).values({
    scheme_id,
    user_id: userId,
    form_data,
    reference_no: `APP-${randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()}`,
  }).onConflictDoNothing({ target: [applications.user_id, applications.scheme_id] }).returning({
    reference_no: applications.reference_no,
    status: applications.status,
  });

  if (!application) {
    const [existing] = await db.select({ reference_no: applications.reference_no })
      .from(applications).where(and(eq(applications.user_id, userId), eq(applications.scheme_id, scheme_id)));
    fail(409, `Already submitted (Ref: ${existing.reference_no})`);
  }

  return json({ ...application, field_category: scheme.field_category, scheme_title: scheme.title }, 201);
}

async function myApplications(userId: number) {
  return json(await db.select({ ...applicationSummary, form_data: applications.form_data })
    .from(applications).innerJoin(schemes, eq(applications.scheme_id, schemes.id))
    .where(eq(applications.user_id, userId)).orderBy(desc(applications.submitted_at)));
}

async function analytics() {
  await ensureCatalog();
  const [[userCount], [applicationCount], catalogCounts, byField, recent] = await Promise.all([
    db.select({ count: count() }).from(users),
    db.select({ count: count() }).from(applications),
    db.select({ item_type: schemes.item_type, count: count() }).from(schemes).groupBy(schemes.item_type),
    db.select({ field_category: schemes.field_category, count: count() }).from(applications)
      .innerJoin(schemes, eq(applications.scheme_id, schemes.id)).groupBy(schemes.field_category),
    db.select({ ...applicationSummary, applicant_name: users.full_name, otr_id: users.otr_id, status: applications.status })
      .from(applications).innerJoin(schemes, eq(applications.scheme_id, schemes.id))
      .innerJoin(users, eq(applications.user_id, users.id)).orderBy(desc(applications.submitted_at)).limit(100),
  ]);

  return json({
    total_users: userCount.count,
    total_applications: applicationCount.count,
    total_schemes: catalogCounts.find((entry) => entry.item_type === 'scheme')?.count ?? 0,
    total_exams: catalogCounts.find((entry) => entry.item_type === 'exam')?.count ?? 0,
    by_field: byField,
    applications: recent,
  });
}

export default (request: Request, context: Context) => handleRequest(async () => {
  const route = `${request.method} ${context.url.pathname.replace(/\/$/, '')}`;
  switch (route) {
    case 'GET /api/schemes':
      return listSchemes(context.url);
    case 'GET /api/exam-prep':
      return json(catalog.examPrepResources);
    case 'GET /api/applications/me':
      return myApplications((await requireUser(context)).id);
    case 'POST /api/applications':
      return submitApplication(request, (await requireUser(context)).id);
    case 'GET /api/admin/analytics':
    case 'POST /api/schemes/sync': {
      if ((await requireUser(context)).role !== 'admin') fail(403, 'Administrator access is required.');
      if (request.method === 'GET') return analytics();
      requireJson(request);
      return syncSchemes();
    }
    default:
      fail(405, 'Method not allowed.');
  }
});

export const config: Config = {
  path: ['/api/schemes', '/api/exam-prep', '/api/applications', '/api/applications/me', '/api/admin/analytics', '/api/schemes/sync'],
  method: ['GET', 'POST'],
};
