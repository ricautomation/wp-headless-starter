// app/api/cms/route.ts
// Proxy GraphQL opcional con caché agresivo (alternativa al rewrite)
//
// Úsalo si quieres control total sobre headers, auth, rate-limit, etc.
// Si prefieres el rewrite puro de next.config.mjs, este archivo no es necesario.

import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const WP_URL = process.env.WP_GRAPHQL_URL!;
const REVALIDATE = Number(process.env.CMS_REVALIDATE_SECONDS ?? 3600);

export async function POST(req: NextRequest) {
  // 🔐 (Opcional) Validar un token compartido
  const auth = req.headers.get('authorization');
  if (process.env.WP_APP_PASSWORD && auth !== `Bearer ${process.env.WP_APP_PASSWORD}`) {
    return Response.json({ error: 'unauthorized' }, { status: 401 });
  }

  const body = await req.json();

  // ⏱️ Timeout duro
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(WP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
      // ⚡ Cacheamos la respuesta en el data-cache de Next
      next: { revalidate: REVALIDATE, tags: ['cms-proxy'] },
    });

    const data = await res.json();
    return Response.json(data, { status: res.status });
  } catch (err) {
    return Response.json(
      { errors: [{ message: 'CMS upstream timeout' }] },
      { status: 504 },
    );
  } finally {
    clearTimeout(timer);
  }
}
