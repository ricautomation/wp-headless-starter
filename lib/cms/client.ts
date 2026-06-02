// lib/cms/client.ts
// Cliente GraphQL para WordPress con caché ISR + tags + timeout + fallback

import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const WP_URL = process.env.WP_GRAPHQL_URL!;
const TIMEOUT_MS = Number(process.env.CMS_TIMEOUT_MS ?? 4000);
const REVALIDATE = Number(process.env.CMS_REVALIDATE_SECONDS ?? 3600);

type GqlResponse<T> = { data?: T; errors?: Array<{ message: string }> };

/**
 * Hash determinista para usar como clave de caché
 */
function hashKey(query: string, variables?: unknown): string {
  return crypto
    .createHash('sha1')
    .update(query + JSON.stringify(variables ?? {}))
    .digest('hex')
    .slice(0, 16);
}

/**
 * Cliente principal: ISR + tags + timeout + fallback estático
 */
export async function cmsQuery<T = unknown>(
  query: string,
  variables?: Record<string, unknown>,
  options?: {
    /** Tag para revalidateTag() — ej: `post-${slug}` */
    tags?: string[];
    /** Slug del post para buscar fallback en /content */
    fallbackSlug?: string;
  },
): Promise<T> {
  const tags = options?.tags ?? ['cms'];
  const cacheKey = `gql:${hashKey(query, variables)}`;

  // 1) Fetch a WP con timeout corto
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(WP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
      next: { revalidate: REVALIDATE, tags },
    });

    if (!res.ok) throw new Error(`WP HTTP ${res.status}`);

    const json = (await res.json()) as GqlResponse<T>;
    if (json.errors?.length) {
      throw new Error(`WP GQL errors: ${json.errors.map((e) => e.message).join('; ')}`);
    }
    return json.data as T;
  } catch (err) {
    // 2) Si WP falla, intenta fallback estático
    const fallback = await loadFallback<T>(options?.fallbackSlug, cacheKey);
    if (fallback) {
      console.warn(`[cms] WP unreachable, serving static fallback (${cacheKey})`);
      return fallback;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Carga fallback desde /content si existe
 */
async function loadFallback<T>(slug?: string, cacheKey?: string): Promise<T | null> {
  if (!slug) return null;
  try {
    const file = path.join(process.cwd(), 'content', `${slug}.json`);
    const raw = await fs.readFile(file, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Helper para queries de listado (sin fallback por slug)
 */
export async function cmsList<T = unknown>(
  query: string,
  variables?: Record<string, unknown>,
  tags: string[] = ['cms-list'],
): Promise<T> {
  return cmsQuery<T>(query, variables, { tags });
}
