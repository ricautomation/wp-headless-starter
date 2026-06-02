# WP Headless Starter

**Next.js 15 + WordPress (WPGraphQL) + Vercel** — plantilla lista para producción con caché ISR, webhook de revalidación instantánea y fallback estático si WordPress cae.

![Home screenshot](./docs/screenshot-home.png)

---

## ¿Qué es esto?

WordPress actúa como **CMS headless**: los editores usan el panel de WordPress de siempre, pero el frontend es una app Next.js moderna desplegada en Vercel. La conexión entre ambos se hace vía **WPGraphQL** — queries precisas que solo piden los campos necesarios.

El resultado: velocidad de CDN, experiencia de editor familiar, coste mínimo.

---

## Arquitectura

```mermaid
graph TD
    Editor["✏️ Editor\nWordPress Admin"] -->|publica / edita| WP

    subgraph CMS ["CMS — WordPress (cualquier hosting)"]
        WP["WordPress\n+ WPGraphQL plugin"]
        DB[("MySQL")]
        WP --- DB
    end

    WP -->|webhook POST /api/revalidate| Next

    subgraph Vercel ["Frontend — Vercel (Edge CDN)"]
        Next["Next.js 15\nApp Router + ISR"]
        Cache["Vercel CDN\ncaché estática"]
        Snapshot["📦 /content/*.json\nfallback estático"]
        Next --> Cache
        Next --> Snapshot
    end

    WP -->|WPGraphQL\nfetch en build + revalidación| Next
    Cache -->|sirve HTML pre-renderizado\nSIN invocar serverless| Visitor

    Visitor["👤 Visitante"]
```

### Flujo de una visita

```
Visitante → Vercel CDN → HTML estático (gratis, ~ms)
                            ↑
             Next.js regenera en background si TTL expiró
             o si WordPress disparó el webhook
```

### Flujo de publicación

```
Editor publica en WP → webhook → /api/revalidate → revalidateTag()
                                                         ↓
                                              Next regenera solo
                                              las páginas afectadas
```

---

## Screenshots

### Página de inicio — lista de posts

![Listado de posts](./docs/screenshot-home.png)

Los posts se obtienen vía WPGraphQL con ISR. El HTML se pre-renderiza y se sirve desde el CDN de Vercel sin invocar ninguna función serverless.

### Detalle de post

![Detalle de post](./docs/screenshot-post.png)

Cada post es una página estática generada en build (`generateStaticParams`) y regenerada on-demand cuando WordPress dispara el webhook.

### Panel de administración WordPress

![WordPress Admin](./docs/screenshot-wp-admin.png)

El editor usa el panel de WordPress de siempre. No necesita saber nada de Next.js ni de Vercel — publica y la web se actualiza sola en segundos.

### Health check

![Health check](./docs/screenshot-health.png)

El endpoint `/api/health` reporta si WordPress responde y la latencia actual. Conéctalo a UptimeRobot o Better Stack para alertas.

---

## Características

| Feature | Detalle |
|---|---|
| **ISR + cache tags** | Revalidación selectiva por post, no purga toda la caché |
| **Webhook on-demand** | WordPress avisa a Vercel al publicar → actualización en <2s |
| **Fallback estático** | `/content/*.json` generado en build — la web sobrevive si WP cae |
| **Timeout corto** | 4s en peticiones a WP, luego usa fallback |
| **Proxy GraphQL** | `/api/cms` oculta la URL de WordPress al navegador |
| **Health check** | `/api/health` con latencia real de WP |
| **Zero config SSL** | Vercel gestiona HTTPS automáticamente |

---

## Stack

- **Frontend**: Next.js 15 (App Router, RSC, ISR)
- **CMS**: WordPress + plugin WPGraphQL
- **Deploy**: Vercel (Edge CDN global)
- **Lenguaje**: TypeScript

---

## Pros y contras

### ✅ Ventajas

**Para el negocio**
- El cliente usa WordPress — sin curva de aprendizaje
- El frontend puede rediseñarse completamente sin tocar el CMS
- Separación clara: contenido (WP) vs presentación (Next.js)

**Para el rendimiento**
- Las páginas se sirven como HTML estático desde el CDN → carga en <100ms globalmente
- Sin PHP ejecutándose en cada visita → aguanta picos de tráfico sin escalar el servidor WP
- WPGraphQL solo devuelve los campos pedidos → payload mínimo

**Para el coste**
- Vercel Hobby/Pro sirve tráfico estático gratis (CDN)
- Con ISR de 24h + webhook: las funciones serverless solo se invocan al publicar
- WordPress puede vivir en un hosting barato — no necesita aguantar tráfico público

**Para la seguridad**
- `/wp-admin` y `/wp-json` nunca se exponen directamente al visitante
- WordPress puede estar detrás de un firewall o IP privada
- Sin atacantes probando exploits de WP directamente en la URL pública

---

### ❌ Contras y limitaciones

**Complejidad operativa**
- Dos sistemas que mantener: WordPress (hosting) + Vercel (frontend)
- Si el webhook falla, el contenido tarda `CMS_REVALIDATE_SECONDS` en actualizarse
- Depurar problemas de caché puede ser confuso para equipos sin experiencia en ISR

**WordPress como dependencia**
- Si WordPress cae durante un build o revalidación → se usa el fallback estático (aceptable, pero hay que generarlo)
- Migraciones de WordPress (cambio de dominio/hosting) requieren actualizar `WP_GRAPHQL_URL` y redesplegar

**Limitaciones de WPGraphQL**
- Los Custom Post Types y campos ACF necesitan configuración adicional en WPGraphQL
- Algunas funciones avanzadas de WP (login de usuarios, carrito WooCommerce) requieren autenticación JWT o soluciones extra
- El plugin WPGraphQL es obligatorio — no funciona con WordPress.com gratuito

**Tiempo real**
- No es adecuado para contenido que cambia cada segundo (cotizaciones, scores en vivo)
- Para esos casos necesitarías client-side fetching o WebSockets, no ISR

---

## Requisitos

- Node.js 18+
- WordPress con plugin **WPGraphQL** instalado y activo
- Cuenta en [Vercel](https://vercel.com) (tier gratuito suficiente para empezar)
- Vercel CLI: `npm i -g vercel`

---

## Quick Start

### 1. Clonar y configurar

```bash
git clone <este-repo>
cd wp-headless-starter-vercel
npm install
cp .env.example .env.local
```

Editar `.env.local`:

```env
WP_GRAPHQL_URL=https://tu-wordpress.com/graphql
REVALIDATE_SECRET=token-largo-y-aleatorio
WP_PREVIEW_SECRET=otro-token-largo
CMS_REVALIDATE_SECONDS=3600
CMS_TIMEOUT_MS=4000
```

> ¿No tienes WordPress? Crea uno gratis en [tastewp.com](https://tastewp.com) con WPGraphQL preinstalado en ~30 segundos.

### 2. Verificar conexión

```bash
curl -s -X POST "$WP_GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d '{"query":"{ posts(first: 1) { nodes { slug } } }"}'
# Debe devolver datos, no errores
```

### 3. Desarrollo local

```bash
npm run dev
# → http://localhost:3000
```

### 4. Generar snapshot (red de seguridad)

```bash
npm run snapshot
# Crea /content/*.json con todos los posts publicados
```

### 5. Deploy a Vercel

```bash
vercel --prod
# Sigue el asistente — añade las vars de entorno cuando las pida
```

---

## Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `WP_GRAPHQL_URL` | ✅ | URL del endpoint GraphQL de WordPress |
| `REVALIDATE_SECRET` | ✅ | Token compartido con el webhook de WP |
| `WP_PREVIEW_SECRET` | ✅ | Token para el modo preview de borradores |
| `CMS_REVALIDATE_SECONDS` | — | TTL de caché ISR (default: 3600) |
| `CMS_TIMEOUT_MS` | — | Timeout en peticiones a WP (default: 4000) |

---

## Estrategia de caché ISR

```
┌──────────────────────────────────────────────────────┐
│  FASE DESARROLLO                                     │
│  CMS_REVALIDATE_SECONDS = 60                         │
│  Sin webhook necesario                               │
│  Los cambios en WP aparecen en ~1 min                │
├──────────────────────────────────────────────────────┤
│  FASE PRODUCCIÓN (recomendado)                       │
│  CMS_REVALIDATE_SECONDS = 86400  (24h)               │
│  Webhook activo en WordPress                         │
│                                                      │
│  → 99% del tráfico: CDN estático (gratis)            │
│  → Serverless solo invocado al publicar              │
│  → Coste ~0€ hasta 100k visitas/mes                  │
└──────────────────────────────────────────────────────┘
```

---

## Configurar el webhook en WordPress

Para que la web se actualice al instante cuando publiques:

**Opción A — Plugin WP Webhooks** (sin código):
1. Instala *WP Webhooks* desde el panel de plugins
2. Crea acción para `post_updated` y `post_published`
3. URL: `https://tu-proyecto.vercel.app/api/revalidate`
4. Body JSON:
```json
{
  "secret": "tu-REVALIDATE_SECRET",
  "slug": "{{post_slug}}",
  "action": "update"
}
```

**Opción B — functions.php** (sin plugins):
```php
add_action('save_post', function($id) {
  if (wp_is_post_revision($id) || get_post_status($id) !== 'publish') return;
  wp_remote_post('https://tu-proyecto.vercel.app/api/revalidate', [
    'headers'  => ['Content-Type' => 'application/json'],
    'body'     => json_encode([
      'secret' => 'tu-REVALIDATE_SECRET',
      'slug'   => get_post_field('post_name', $id),
      'action' => 'update',
    ]),
    'blocking' => false,
  ]);
});
```

Probar el webhook:
```bash
curl -X POST https://tu-proyecto.vercel.app/api/revalidate \
  -H "Content-Type: application/json" \
  -d '{"secret":"tu-REVALIDATE_SECRET","slug":"hello-world","action":"update"}'
# → {"ok":true,"revalidated":{"tags":[...],"paths":[...]}}
```

---

## Estructura del proyecto

```
.
├── app/
│   ├── api/
│   │   ├── cms/route.ts          # Proxy GraphQL (oculta URL de WP)
│   │   ├── health/route.ts       # Health check + latencia WP
│   │   └── revalidate/route.ts   # Webhook ISR ← WordPress llama aquí
│   ├── posts/[slug]/page.tsx     # Detalle de post (SSG + ISR)
│   ├── page.tsx                  # Home — lista de posts
│   ├── layout.tsx
│   └── globals.css
├── lib/cms/
│   ├── client.ts                 # ⚠️ NO TOCAR — cliente GraphQL + fallback
│   └── queries.ts                # ⚠️ NO TOCAR — queries reutilizables
├── scripts/
│   └── build-snapshot.mjs        # Genera /content/*.json
├── content/                      # Generado por `npm run snapshot`
├── docs/                         # Screenshots para esta documentación
└── skills/
    └── manager-wp-headless/      # Skill de gestión para Claude Code
        └── SKILL.md
```

> ⚠️ **Nunca edites** `lib/cms/client.ts`, `lib/cms/queries.ts` ni los archivos en `app/api/` — son el núcleo de la conexión con WordPress y del sistema de caché.

---

## Endpoints disponibles

| Endpoint | Método | Descripción |
|---|---|---|
| `/api/health` | GET | Estado de WordPress + latencia |
| `/api/revalidate` | POST | Webhook ISR (requiere `secret`) |
| `/api/cms` | POST | Proxy GraphQL (opcional) |

---

## Licencia

MIT — úsalo, modifícalo, véndelo.
