// scripts/build-snapshot.mjs
// Genera /content/*.json con todos los posts en build → fallback si WP se cae
// Uso:  node scripts/build-snapshot.mjs

import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const WP_URL = process.env.WP_GRAPHQL_URL;
if (!WP_URL) {
  console.error('❌ Falta WP_GRAPHQL_URL');
  process.exit(1);
}

const POST_FIELDS = /* GraphQL */ `
  fragment PostFields on Post {
    id databaseId slug title excerpt content date modified
    featuredImage { node { sourceUrl altText } }
    author { node { name } }
  }
`;

const QUERY = /* GraphQL */ `
  ${POST_FIELDS}
  query AllPosts {
    posts(first: 100, where: { status: PUBLISH }) {
      nodes { ...PostFields }
    }
  }
`;

async function fetchAll() {
  const res = await fetch(WP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data.posts.nodes;
}

const out = path.join(process.cwd(), 'content');
await mkdir(out, { recursive: true });

const posts = await fetchAll();
console.log(`📦 Generando snapshot de ${posts.length} posts...`);

for (const p of posts) {
  const file = path.join(out, `${p.slug}.json`);
  // Estructura compatible con GET_POST_BY_SLUG
  const wrapped = { post: p };
  await writeFile(file, JSON.stringify(wrapped, null, 2));
  console.log(`  ✓ ${p.slug}.json`);
}

// También el listado
const listFile = path.join(out, '_list.json');
await writeFile(
  listFile,
  JSON.stringify({ posts: { nodes: posts } }, null, 2),
);
console.log(`  ✓ _list.json (listado completo)`);

console.log('✅ Snapshot listo en /content');
