// app/api/revalidate/route.ts
// Webhook que recibe WP cuando se publica/edita un post

import { revalidateTag, revalidatePath } from 'next/cache';
import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Payload = {
  secret?: string;
  slug?: string;
  action?: 'publish' | 'update' | 'delete';
  postType?: 'post' | 'page';
};

export async function POST(req: NextRequest) {
  let body: Payload;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: 'invalid json' }, { status: 400 });
  }

  // 🔐 Validación
  if (body.secret !== process.env.REVALIDATE_SECRET) {
    return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  }

  const tagsToPurge: string[] = ['cms-list'];
  const pathsToPurge: string[] = ['/'];

  if (body.slug) {
    tagsToPurge.push(`post-${body.slug}`);
    pathsToPurge.push(`/${body.postType ?? 'posts'}/${body.slug}`);
  }

  // ⚡ Purgar todo en paralelo
  for (const tag of tagsToPurge) revalidateTag(tag);
  for (const p of pathsToPurge) revalidatePath(p);

  console.log('[revalidate]', { slug: body.slug, action: body.action });

  return Response.json({
    ok: true,
    revalidated: { tags: tagsToPurge, paths: pathsToPurge },
  });
}
