# La arquitectura de Commit · Resources

## Knowledge

- [El propio código del repo, rama `test`](https://github.com/JavierCagigal/proy-fullstack/tree/test)
  La fuente de verdad. Use for: cualquier afirmación sobre Commit; cada lección enlaza las líneas exactas.
- [`docs/despliegue.md`](../despliegue.md)
  La guía de despliegue del equipo: cómo se conectan Supabase y Vercel y cómo se pega una migración. Use for: variables, pooler, migraciones a mano.
- [Vercel: Rewrites](https://vercel.com/docs/rewrites)
  Reenviar rutas a otro origen sin cambiar la URL. Use for: la regla `/api` de `frontend/vercel.json`.
- [Vercel: límites de las funciones](https://vercel.com/docs/functions/limitations)
  Incluye el límite de 4,5 MB del cuerpo de una petición. Use for: por qué los archivos no pasan por la API.
- [Express: Using middleware](https://expressjs.com/en/guide/using-middleware.html)
  Qué es un middleware y cómo se encadenan con `next()`. Use for: `app.ts` y `requireRol`.
- [MDN: History API](https://developer.mozilla.org/en-US/docs/Web/API/History_API)
  `pushState` y `popstate`. Use for: el router propio de la SPA.
- [MDN: Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)
  `HttpOnly`, `Secure` y `SameSite`. Use for: la cookie de sesión.
- [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
  Cuándo pide permisos el navegador para llamar a otro dominio. Use for: por qué un solo dominio lo evita.
- [MDN: XSS](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS)
  Inyección de código en una página. Use for: `esc()` y `httpOnly`.
- [jwt.io: Introduction](https://jwt.io/introduction)
  Estructura de un JWT (se puede leer, no se puede cambiar sin la clave). Use for: el token de sesión.
- [Supabase: Connecting to Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres)
  Conexión directa frente a pooler, modos transacción (6543) y sesión. Use for: `DATABASE_URL` y `DIRECT_URL`.
- [Supabase: createSignedUploadUrl](https://supabase.com/docs/reference/javascript/storage-from-createsigneduploadurl)
  La función que usa `storage.ts` para subir. Use for: el flujo de archivos.
- [Supabase: Storage access control](https://supabase.com/docs/guides/storage/security/access-control)
  Buckets privados y permisos. Use for: por qué sin URL firmada no se baja nada.
- [GitHub Docs: Understanding GitHub Actions](https://docs.github.com/en/actions/about-github-actions/understanding-github-actions)
  Workflows, jobs y servicios. Use for: `ci.yml` y `cd.yml`.

## Wisdom (Communities)

- La propia exposición y el tribunal (11/12): la prueba real de si se sabe contar.
- Miguel y Alejandro: explicarse las lecciones entre los tres antes de exponer es la forma más rápida de detectar huecos.

## Gaps

- Ninguna fuente oficial cubre de una vez «Express en Vercel con Prisma y el pooler de Supabase»: se cubre combinando las de arriba con `docs/despliegue.md`.
