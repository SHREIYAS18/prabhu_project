import type { ZodType } from 'zod';

class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function fail(status: number, message: string): never {
  throw new ApiError(status, message);
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function requireJson(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    fail(415, 'Send the request as JSON.');
  }
}

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  requireJson(request);
  const body = await request.json().catch(() => fail(400, 'Enter valid form information.'));
  const result = schema.safeParse(body);
  if (!result.success) {
    fail(400, result.error.issues[0].message);
  }
  return result.data;
}

export async function handleRequest(operation: () => Promise<Response>) {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof ApiError) return json({ detail: error.message }, error.status);

    // Database errors can contain query parameters and profile information.
    console.error('SchemeSetu could not complete an API request.');
    return json({ detail: 'Something went wrong. Please try again.' }, 500);
  }
}
