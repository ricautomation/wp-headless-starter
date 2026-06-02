/** @type {import('next').NextConfig} */
const nextConfig = {
  // Imágenes remotas desde WordPress
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**', // ⚠️ Restringir en producción al dominio real del WP
      },
    ],
  },

  // 🔁 Rewrites: el frontend solo expone /api/cms, el destino WP es interno
  async rewrites() {
    const wpUrl = process.env.WP_GRAPHQL_URL;
    if (!wpUrl) return [];
    return [
      {
        source: '/api/cms-proxy',
        destination: wpUrl,
      },
    ];
  },

  // ⚡ Headers de caché para todo el sitio (stale-while-revalidate)
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cache-Control',
            // CDN cachea 5 min, sirve versión vieja hasta 24h mientras regenera
            value: 'public, s-maxage=300, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/api/revalidate',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
      {
        source: '/api/health',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
    ];
  },
};

export default nextConfig;
