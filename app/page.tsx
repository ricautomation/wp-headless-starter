// app/page.tsx
// Home: lista de posts recientes

import { cmsList } from '@/lib/cms/client';
import { GET_RECENT_POSTS } from '@/lib/cms/queries';
import Link from 'next/link';

type Post = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  featuredImage?: { node: { sourceUrl: string; altText: string } } | null;
};

export const revalidate = 600; // 10 min de respaldo

export default async function Home() {
  const data = await cmsList<{ posts: { nodes: Post[] } }>(
    GET_RECENT_POSTS,
    { first: 12 },
    ['cms-list', 'home'],
  );

  const posts = data.posts.nodes;

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '2rem' }}>
      <h1>Últimos posts</h1>
      <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '1.5rem' }}>
        {posts.map((p) => (
          <li key={p.slug} style={{ borderBottom: '1px solid #eee', paddingBottom: '1rem' }}>
            {p.featuredImage?.node && (
              <img
                src={p.featuredImage.node.sourceUrl}
                alt={p.featuredImage.node.altText}
                style={{ width: '100%', maxHeight: 240, objectFit: 'cover', borderRadius: 8 }}
              />
            )}
            <h2 style={{ margin: '0.5rem 0' }}>
              <Link href={`/posts/${p.slug}`} dangerouslySetInnerHTML={{ __html: p.title }} />
            </h2>
            <div dangerouslySetInnerHTML={{ __html: p.excerpt }} />
          </li>
        ))}
      </ul>
    </main>
  );
}
