// lib/cms/queries.ts
// Queries GraphQL reutilizables

export const POST_FIELDS = /* GraphQL */ `
  fragment PostFields on Post {
    id
    databaseId
    slug
    title
    excerpt
    content
    date
    modified
    featuredImage {
      node {
        sourceUrl(size: LARGE)
        altText
      }
    }
    author {
      node {
        name
        avatar { url }
      }
    }
    categories {
      nodes { id name slug }
    }
  }
`;

export const GET_ALL_POST_SLUGS = /* GraphQL */ `
  query GetAllPostSlugs($first: Int = 100) {
    posts(first: $first, where: { status: PUBLISH }) {
      nodes { slug }
    }
  }
`;

export const GET_POST_BY_SLUG = /* GraphQL */ `
  ${POST_FIELDS}
  query GetPostBySlug($slug: ID!) {
    post(id: $slug, idType: SLUG) {
      ...PostFields
    }
  }
`;

export const GET_RECENT_POSTS = /* GraphQL */ `
  ${POST_FIELDS}
  query GetRecentPosts($first: Int = 10) {
    posts(first: $first, where: { status: PUBLISH }) {
      nodes { ...PostFields }
    }
  }
`;
