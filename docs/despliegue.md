# Despliegue: Supabase + Vercel

Guía para poner DAWHub en producción y entender cómo se conecta cada pieza.
Hazla **una sola vez**. Después, cada merge a `master` se despliega solo.

## 1. Cómo se conecta todo

```
                      https://proy-fullstack.vercel.app
 Navegador ─────────► Vercel · proyecto FRONTEND (root frontend/)
    │                   ├─ /, /retos, /clase…  → index.html (la SPA)
    │                   └─ /api/*  ── rewrite ──► Vercel · proyecto BACKEND (root backend/)
    │                                              Express como función serverless
    │                                              lee DATABASE_URL, JWT_SECRET… de sus variables
    │                                                │
    │                                                │ Prisma + pg (puerto 6543, pooler)
    │                                                ▼
    │                                              Supabase · PostgreSQL
    │
    └── subida/descarga de archivos directa ────► Supabase · Storage (bucket privado)
        con una URL firmada que da el backend      (bloque B, todavía no)
```

- **El frontend no tiene secretos.** Son archivos estáticos (HTML, JS y CSS) que cualquiera puede leer. Por eso **ninguna clave va en el proyecto de Vercel del frontend**.
- **El backend guarda los secretos** en sus *Environment Variables* de Vercel. En el código se leen con `process.env.NOMBRE`. Son las mismas claves que tu `backend/.env` local, pero con los valores de producción.
- **¿Por qué el `rewrite` de `/api/*`?** Para el navegador, la web y la API están en el mismo dominio (`proy-fullstack.vercel.app`). Así la cookie de sesión (JWT httpOnly) es *first-party* y Safari y Chrome no la bloquean. Además, no hace falta CORS.
- **Dos URLs de la BD:** las funciones de Vercel abren muchas conexiones cortas, así que usan el *Transaction pooler* (puerto 6543). Las migraciones de Prisma necesitan una sesión completa, así que usan el *Session pooler* (puerto 5432).

## 2. Qué copio y dónde lo pego

| Variable | Qué es | De dónde sale | Dónde va |
|---|---|---|---|
| `DATABASE_URL` | Conexión de la app a la BD (pooler, 6543) | Supabase → **Connect** → *Transaction pooler* | Vercel backend + tu terminal al hacer el seed |
| `DIRECT_URL` | Conexión para migrar (5432) | Supabase → **Connect** → *Session pooler* | Solo en tu terminal al migrar (**no** en Vercel) |
| `JWT_SECRET` | Clave para firmar las sesiones | La generas tú: `openssl rand -hex 32` | Vercel backend |
| `SEED_PASSWORD` | Contraseña de los usuarios de demo | La eliges tú (el repo es público y `dawhub123` la conoce todo el mundo) | Solo en tu terminal al hacer el seed |
| `SUPABASE_URL` | URL del proyecto, para Storage | Supabase → Project Settings → Data API → *Project URL* | Vercel backend (cuando llegue el bloque B) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave de servidor de Supabase. **Salta todos los permisos** | Supabase → Project Settings → API Keys → *Secret key* (`sb_secret_…`) o la *service_role* legacy | Vercel backend (bloque B). **Nunca** en el frontend ni en el repo |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Login con GitHub | GitHub → Settings → Developer settings → OAuth Apps (§7) | Vercel backend + `backend/.env` (una app para cada uno) |
| `ANTHROPIC_API_KEY` | IA del servidor («Pregúntale a los apuntes») | console.anthropic.com → API Keys | Solo Vercel backend (Production). Opcional: sin ella, solo funciona el modo local con Ollama |
| `APP_URL` | URL de la web, para el callback de GitHub | `https://proy-fullstack.vercel.app` (local: `http://localhost:5173`) | Vercel backend + `backend/.env` |

En local, todo esto va en `backend/.env` (está en `.gitignore`). La plantilla es `backend/.env.example`.

## 3. Supabase (una vez)

1. Entra en https://supabase.com/dashboard → **New project**.
   - Nombre: `proy-fullstack`. Región: **Central EU (Frankfurt)**.
   - **Database password:** genera una **solo con letras y números** (los símbolos hay que escaparlos en la URL) y **guárdala**: no se vuelve a mostrar.
2. En el proyecto, pulsa **Connect** (arriba). En *Connection string*, cambia el *Method*:
   - **Transaction pooler** (puerto **6543**) → será tu `DATABASE_URL`. Añádele al final `?uselibpqcompat=true&sslmode=require`.
   - **Session pooler** (puerto **5432**, host `…pooler.supabase.com`) → será tu `DIRECT_URL`. Añádele al final `?sslmode=require`.
   - En las dos, sustituye `[YOUR-PASSWORD]` por la contraseña del paso 1.
   - No uses la *Direct connection* (`db.xxx.supabase.co`): en el plan gratuito solo va por IPv6 y desde casa suele fallar.

   ```
   DATABASE_URL = postgresql://postgres.abcd:CLAVE@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?uselibpqcompat=true&sslmode=require
   DIRECT_URL   = postgresql://postgres.abcd:CLAVE@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require
   ```

   > ¿Por qué `uselibpqcompat=true`? La librería `pg` trata `sslmode=require` como "verifica el certificado", y el de Supabase no está en el almacén de Node, así que fallaría con *self-signed certificate*. Con ese parámetro cifra igual que `psql`.

3. Crea las tablas y los datos de demo en Supabase desde tu ordenador. Las variables que pones con `export` ganan al `.env` local, así que no hace falta tocarlo:

   ```bash
   cd backend
   export DIRECT_URL='…session pooler 5432…?sslmode=require'
   export DATABASE_URL='…transaction pooler 6543…?uselibpqcompat=true&sslmode=require'
   export SEED_PASSWORD='otra-que-no-sea-dawhub123'
   npx prisma migrate deploy      # aplica las migraciones (nunca "migrate dev" contra Supabase)
   npx prisma db seed             # OJO: borra y recrea todos los datos
   exit                           # cierra la terminal para olvidar las variables
   ```

   Comprueba en Supabase → **Table Editor** que aparecen las tablas con datos.

## 4. Vercel: proyecto del backend

1. https://vercel.com/new → importa el repo `JavierCagigal/proy-fullstack`.
2. **Project Name:** `proy-fullstack-api`. Así su URL será `https://proy-fullstack-api.vercel.app`, que es la que ya pone `frontend/vercel.json`. Si Vercel te da otra URL, cámbiala en ese archivo.
3. **Root Directory:** `backend`. **Framework Preset:** Express (lo detecta solo). No toques los comandos de build.
4. **Environment Variables:** añade `DATABASE_URL` (la del pooler 6543, con su `?uselibpqcompat=true&sslmode=require`) y `JWT_SECRET` (la salida de `openssl rand -hex 32`). Deja marcados *Production* y *Preview*.
5. **Deploy.**
6. Después, en **Settings**:
   - **Environments → Production → Branch Tracking:** `master`. Por defecto, Vercel usa la rama por defecto del repo (`test`), y nosotros queremos que producción sea `master`.
   - **Functions → Function Region:** **Frankfurt (fra1)**, junto a la BD. Si no, cada consulta cruza el Atlántico.
7. Comprueba que `https://proy-fullstack-api.vercel.app/api/health` responde `{"api":true,"db":true}`.

> Si cambias una variable en Vercel, **no se aplica hasta el siguiente despliegue**. Ve a *Deployments* → ⋯ → **Redeploy**.

## 5. Vercel: proyecto del frontend

1. https://vercel.com/new → el mismo repo otra vez.
2. **Project Name:** `proy-fullstack` (URL `https://proy-fullstack.vercel.app`). **Root Directory:** `frontend`. **Framework Preset:** Vite.
3. **Sin variables de entorno.**
4. **Deploy.** Después, **Settings → Environments → Production → Branch Tracking:** `master`.
5. Abre `https://proy-fullstack.vercel.app/api/health`: debe responder `{"api":true,"db":true}`. Pasa por el dominio del frontend, así que prueba la cadena entera: navegador → frontend → rewrite → backend → Supabase.

## 6. Ramas y despliegues

| Rama | Qué despliega Vercel |
|---|---|
| `master` | **Producción** (las URLs de arriba), desde el workflow **CD** de GitHub Actions (ver §10) |
| `test` y las ramas `feat/…`, `fix/…` | *Preview*: una URL temporal por commit (protegida con login de Vercel) |

El frontend de una preview sigue llamando al backend de **producción**, porque el rewrite apunta a una URL fija. Para probar un cambio del backend, hazlo en local o pruébalo después de pasarlo a `master`.

Para pasar a producción: PR `test` → `master` en GitHub y merge cuando el CI esté en verde. El workflow CD despliega (§10).

## 7. Lo que llegará más adelante

- **Storage (bloque B, ya hecho en el código):**
  1. Supabase → **Storage** → **New bucket**: nombre `recursos`, **Public bucket desactivado** (privado). En *Additional configuration*, **Restrict file size: 20 MB**. Es la segunda barrera: el backend ya valida el tamaño, pero el navegador sube directo a Supabase.
  2. Copia `SUPABASE_URL` (Project Settings → Data API → *Project URL*) y `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API Keys → la *service_role* de *Legacy API keys*, o una *Secret key* `sb_secret_…`).
  3. Ponlas en **Vercel** (proyecto `proy-fullstack-api`, Production y Preview) y **redespliega**. Ponlas también en tu `backend/.env` para poder subir archivos en local: en local se usa el mismo bucket.
  4. Sin estas variables todo funciona igual excepto subir y descargar archivos, que dan error.
- **Login con GitHub (ya hecho en el código):** hacen falta **dos** OAuth Apps, porque cada una admite un solo *callback*. Créalas en GitHub → Settings → Developer settings → **OAuth Apps** → **New OAuth App**:

  | Campo | App de local | App de producción |
  |---|---|---|
  | Application name | `Commit (local)` | `Commit` |
  | Homepage URL | `http://localhost:5173` | `https://proy-fullstack.vercel.app` |
  | Authorization callback URL | `http://localhost:5173/api/auth/github/callback` | `https://proy-fullstack.vercel.app/api/auth/github/callback` |

  En cada una, copia el **Client ID** y pulsa **Generate a new client secret** (el secreto solo se ve una vez).
  - **Local**, en `backend/.env`: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` y `APP_URL="http://localhost:5173"`. Reinicia `npm run dev`.
  - **Producción**, en Vercel (proyecto `proy-fullstack-api`, Production y Preview): las mismas tres, con `APP_URL` = `https://proy-fullstack.vercel.app`. Después, **Redeploy**.

  El callback pasa por el dominio del frontend gracias al rewrite, y así la cookie de sesión queda en el dominio de la web. Sin estas variables, el botón "Entra con GitHub" simplemente no aparece.

## 8. Antes de la demo

- Supabase **pausa** el proyecto tras 7 días sin actividad. El 10/12, entra en el panel y abre `/api/health`.
- Si cambias el esquema: `npx prisma migrate deploy` contra Supabase (paso 3, sin el seed) **antes** de mergear a `master`. Si tu ordenador no conecta, usa el plan B (§9).

## 9. Plan B: si tu ordenador no conecta con Supabase

**Síntomas:**
- `npx prisma migrate deploy` falla con `P1011: Error opening a TLS connection: connection closed via error`. Va por el *Session pooler*, puerto 5432.
- `npx prisma db seed` se queda en `Running seed command…` y no termina nunca. Va por el *Transaction pooler*, puerto 6543.
- Mientras tanto, la web de producción funciona sin problema, porque conecta desde Vercel y no desde tu ordenador.

Nos pasó el 04/12. No eran *Network Bans* (Project Settings → Database) ni transacciones bloqueadas: la consulta a `pg_stat_activity` salía vacía. Lo que sí funciona siempre es el **SQL Editor** de Supabase, en el navegador. El plan B consiste en generar SQL en local y pegarlo ahí.

Orden: **primero la migración y después los datos**, y las dos cosas **antes** de mergear a `master`. Si se mergea antes, la API nueva busca columnas que todavía no existen y falla.

### 9.1 Una migración nueva

```bash
cd backend
npm run db:migracion:sql                       # la última migración → migracion-supabase.sql
# npm run db:migracion:sql -- 20261204100000_qr_herramientas   (si quieres una en concreto)
```

1. Abre `backend/migracion-supabase.sql` y copia todo. En macOS, `pbcopy < migracion-supabase.sql`.
2. Supabase → **SQL Editor** → **New query** → pega → **Run**. Debe decir *Success. No rows returned*.
3. Además de la migración, el archivo inserta su registro en `_prisma_migrations`, con el mismo checksum que calcula Prisma. Así, un `prisma migrate deploy` posterior la da por aplicada y no la repite.
4. Si da un error del tipo `already exists`, es que ya estaba aplicada. Va dentro de una transacción (`BEGIN … COMMIT`), así que no ha cambiado nada.

### 9.2 Los datos de demo (seed)

```bash
cd backend
npm run db:local          # si la BD local no está en marcha
npm run db:seed:sql       # siembra la BD local y la vuelca a seed-supabase.sql
```

1. Abre `backend/seed-supabase.sql` y copia todo, unas 280 líneas. En macOS, `pbcopy < seed-supabase.sql`.
2. Supabase → **SQL Editor** → **New query** → pega.
3. No hay que escribir ninguna contraseña: los usuarios de demo **conservan la que ya tenían** en Supabase. El SQL la guarda antes de borrarlos y se la devuelve al crearlos. Si el seed trae un usuario de demo nuevo, se queda sin contraseña hasta que se la ponga el admin (o con `npm run db:seed` y `SEED_PASSWORD`).
4. **Run.** Supabase avisa de que es una operación destructiva y tienes que confirmar, porque **borra el contenido y los usuarios de demo** (`@dawhub.dev`) y carga los de demo, igual que el seed. Las **cuentas reales** (quien entró con GitHub o se registró con otro email) se conservan con su rol y vuelven a su clase si se llama igual. Si un id de demo coincidiera con el de una cuenta real, el SQL falla entero sin tocar nada. Como resultado sale un número (el último id de las herramientas): eso significa que ha ido bien. Si hay un error, la transacción se deshace y no cambia nada.
5. Genéralo **el mismo día que lo cargas**. Las fechas del seed son relativas a hoy («examen en 3 días», «reto que acaba mañana») y quedan fijas en el SQL.

Los dos archivos generados están en `.gitignore`. No llevan secretos (la contraseña es un hueco que rellenas en el SQL Editor), pero no pintan nada en el repo.

## 10. CI/CD con GitHub Actions

```
PR ──► CI (validate → tests) ──► merge solo en verde ──► master ──► CD (checks → deploy API → deploy web → comprobar producción)
```

- **CI** (`.github/workflows/ci.yml`), en cada PR y en cada push a `test`:
  - `validate`: tipos del backend (`tsc`) y tipos y build del frontend (`tsc` + `vite build`).
  - `tests`: un PostgreSQL de usar y tirar con las migraciones y el seed, `npm test` (Vitest) y `npm run test:e2e` (Playwright).
- **Protección de rama** en `test` y `master`: para mergear un PR hacen falta los checks `validate` y `tests` en verde.
- **CD** (`.github/workflows/cd.yml`), al entrar algo en `master` (o a mano, con *Run workflow* en la pestaña Actions):
  1. repite el CI completo;
  2. despliega con el CLI de Vercel la API (`proy-fullstack-api`) y después la web (`proy-fullstack`);
  3. comprueba que `/api/health` responde `{"api":true,"db":true}` y que la web y el manifiesto cargan.
- El despliegue automático de Vercel en `master` está **desactivado** (`"git": {"deploymentEnabled": {"master": false}}` en los dos `vercel.json`): a producción solo se llega por el CD. Las previews de las demás ramas siguen igual.

### El token de Vercel (una vez)

El CD necesita un secreto `VERCEL_TOKEN` en GitHub. Lo crea el dueño de la cuenta de Vercel:

1. Vercel → avatar → **Account Settings → Tokens** → *Create*. Nombre `github-actions-cd`, alcance la cuenta `javier-cagigal`, caducidad la que queráis (por ejemplo, 90 días).
2. Copia el token (solo se ve una vez).
3. GitHub → el repositorio → **Settings → Secrets and variables → Actions → New repository secret**. Nombre `VERCEL_TOKEN` y pega el token.

Los identificadores de la cuenta y de los proyectos están en `cd.yml` a la vista: no son secretos, sin el token no sirven de nada. Si el token caduca, el CD falla con «Falta el secreto VERCEL_TOKEN» o un error de autenticación: se crea otro y se reemplaza el secreto.

