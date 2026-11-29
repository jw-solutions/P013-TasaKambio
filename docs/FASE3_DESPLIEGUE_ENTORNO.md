# Diagnóstico de Entorno y Requisitos de Despliegue — `https://ratecents.jw-solutions.com`

**Proyecto:** `P013-TasaKambio` (**RateCents**)  
**Fecha de auditoría VPS (solo lectura):** 2026-11-29  
**VPS auditado:** `107.172.159.114` (cero servicios modificados)  
**Estado de despliegue:** 🧊 **PAQUETE ESTÁTICO LISTO / PENDIENTE HABILITACIÓN DE ENTORNO Y DNS**

---

## 1. Diagnóstico Real del VPS `107.172.159.114`

| Componente | Estado Real Verificado | Detalle Técnico |
| :--- | :---: | :--- |
| **Servidor web local (`nginx` / `caddy`)** | Inactivo / No configurado | `nginx` y `caddy` inactivos; `/var/www` vacío; `NO_VHOST_RATECENTS`. |
| **Exposición / Proxy activo** | `cloudflared` activo (`~25.7 MB` RSS) | El VPS expone sus servicios vía Cloudflare Tunnel, sin abrir puertos `:80`/`:443` directos. |
| **Resolución DNS `ratecents.jw-solutions.com`** | No existe aún | `getent hosts ratecents.jw-solutions.com` → `NO_DNS_RATECENTS`. |
| **`postgresql.service`** | `not-found / inactive / dead` | **PostgreSQL NO está instalado localmente en el VPS** (puerto `:5432` sin escucha, 0 procesos `postgres`). Los servicios activos (`jw-api.service` y `segubot.service`) no consumen una instancia local de Postgres en este host. |
| **RAM / Disco / Carga** | Saludable | RAM `770 / 3,915 MB` usada (`3,144 MB` libre) · Disco `/` `27%` usado (`40G` libre) · Load `0.08, 0.02, 0.01`. |
| **Convivencia de servicios** | Dentro de límites | `jw-api.service` (`uvicorn`): `76.9 MB` (`MemoryHigh=512M` / `MemoryMax=768M`). `segubot.service` (`gunicorn`): `113.0 MB`. |

---

## 2. Paquete Estático Listo para Publicar (`< 120 KB`)

Los únicos archivos requeridos para publicación estática (**0 procesos backend residentes**):
- `index.html`
- `proyeccion.html`
- `site.config.json`
- `src/` (`config/`, `js/`, `styles/`)
- `assets/` (`brand/`, `icons/`)
- `posts/` (compilados idempotentemente con `node scripts/build-posts.js`)

**Peso verificado:** Core crítico **89.93 KB** (23 archivos) · Total con `og-default.png` **93.49 KB** (24 archivos).

---

## 3. Requisitos Exactos para Habilitar `https://ratecents.jw-solutions.com`

### Opción A — Cloudflare Pages / Estático (Recomendada: **0 MB RAM en VPS**)
1. Conectar o publicar el paquete estático de `P013-RateCents` en Cloudflare Pages (plan gestionado bajo cuenta `jw-solutions.com`, compatible con IP Venezuela).
2. Asociar dominio personalizado `ratecents.jw-solutions.com` (Cloudflare crea el CNAME y emite TLS automáticamente).
3. Configurar cabeceras de seguridad (`_headers`): CSP sin `'unsafe-inline'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.

### Opción B — Servir Estáticos en VPS `107.172.159.114` vía `cloudflared` + Nginx Local
1. Instalar Nginx mínimo escuchando solo en `127.0.0.1:8085` (consumo ~5–10 MB RAM, sin impacto sobre `MemoryHigh=512M` / `MemoryMax=768M`) apuntando a `/var/www/ratecents`.
2. Publicar los archivos estáticos listados en la Sección 2 en `/var/www/ratecents`.
3. Añadir la regla de ingress en `cloudflared` (`ratecents.jw-solutions.com -> http://127.0.0.1:8085`) y crear el registro CNAME correspondiente en Cloudflare DNS hacia el túnel.

---

## 4. Compuerta de Activación de Enlaces (`P001` / `P011` / `P012`)
- `ecosystemLinks.p013SelfActive`: **`false`**
- `ecosystemLinks.outboundToP013Enabled`: **`false`**
- `P001-jw-solutions-website` y `P014-SeguBot`: **100% intactos** hasta verificar `HTTP 200` en `https://ratecents.jw-solutions.com` y recibir autorización explícita de **[J]**.
