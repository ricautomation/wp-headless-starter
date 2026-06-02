// app/api/health/route.ts
// Health check: ¿WP responde? Útil para UptimeRobot / Better Stack

import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest) {
  const startedAt = Date.now();
  const wpUrl = process.env.WP_GRAPHQL_URL;

  const probe = await fetch(wpUrl ?? 'http://127.0.0.1:1', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '{ generalSettings { title } }' }),
    signal: AbortSignal.timeout(3000),
  }).catch((err) => ({ ok: false, error: err.message } as const));

  const latency = Date.now() - startedAt;
  const wpOk = 'ok' in probe ? probe.ok : false;

  return Response.json(
    {
      ok: wpOk,
      wp: wpOk ? 'up' : 'down',
      latency_ms: latency,
      ts: new Date().toISOString(),
    },
    { status: wpOk ? 200 : 503 },
  );
}
