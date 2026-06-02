// app/posts/[slug]/page.tsx
// Página de detalle de un post — usa ISR + tags + fallback estático

import { cmsQuery } from '@/lib/cms/client';
import { GET_ALL_POST_SLUGS, GET_POST_BY_SLUG } from '@/lib/cms/queries';
import { notFound } from 'next/navigation';

type Post = {
  id: string;
  databaseId: number;
  slug: string;
  title: string;
  content: string;
  excerpt: string;
  date: string;
  modified: string;
  featuredImage?: { node: { sourceUrl: string; altText: string } } | null;
  author?: { node: { name: string } } | null;
};

// ⚡ SSG + ISR: pre-render en build, revalida cada X segundos
export const revalidate = 3600; // respaldo
export const dynamicParams = true;

// 🔁 Genera rutas estáticas en build
export async function generateStaticParams() {
  try {
    const data = await cmsQuery<{ posts: { nodes: { slug: string }[] } }>(
      GET_ALL_POST_SLUGS,
      { first: 100 },
      { tags: ['cms-list'] },
    );
    return data.posts.nodes.map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const data = await cmsQuery<{ post: Post | null }>(
    GET_POST_BY_SLUG,
    { slug },
    { tags: [`post-${slug}`], fallbackSlug: slug },
  );

  const post = data.post;
  if (!post) notFound();

  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem' }}>
      <article>
        <h1 dangerouslySetInnerHTML={{ __html: post.title }} />
        <p style={{ color: '#666' }}>
          Por {post.author?.node.name} · {new Date(post.date).toLocaleDateString('es-ES')}
        </p>
        {post.featuredImage?.node && (
          <img
            src={post.featuredImage.node.sourceUrl}
            alt={post.featuredImage.node.altText}
            style={{ width: '100%', borderRadius: 8 }}
          />
        )}
        <div dangerouslySetInnerHTML={{ __html: post.content }} />
      </article>
    </main>
  );
}
