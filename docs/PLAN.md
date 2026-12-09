# Commit (antes DAWHub): plan del proyecto

> Proyecto FullStack con Vibe Coding. Equipo: Javier, Miguel y Alejandro.
> **Exposición: 11 de diciembre de 2026.**
> Este documento es la **fuente de verdad** del proyecto. Recoge lo hablado y decidido con la IA (ver §11). Si algo cambia, se actualiza aquí.

## 1. La idea

Portal para estudiantes y profesores de **informática (DAW/DAM/ASIR)**. No es un Moodle: está pensado para cómo aprende alguien que programa, con proyectos reales, hackathons y GitHub.

- **Asignaturas → temas → recursos**: apuntes (Markdown o archivo), vídeos, enlaces y proyectos. El profesor decide qué es visible y desde cuándo.
- **Evaluaciones y notas**: calendario de exámenes y entregas; el profesor pone las notas y cada alumno ve solo las suyas.
- **Tareas** en cada asignatura: enunciado, archivos y fecha límite (que se puede cambiar), individuales o en grupo. El alumno entrega un enlace o un archivo. Si la tarea cuenta para nota, el profesor la califica en la propia tarea y la nota va al cuaderno, la misma para todo el grupo.
- **Retos / hackathons**: el profesor publica un reto con fechas. Los alumnos forman equipos y entregan su repo y su demo, y la clase vota.
- **Propuestas de proyectos**: cualquier alumno propone una idea (descripción y tecnologías), los demás se apuntan y el profesor puede aprobarla o convertirla en reto.
- **La clase**: perfil de cada alumno con su GitHub y sus proyectos.
- **Skills**: skills para agentes de IA (las de [skills.sh](https://skills.sh)) por categoría, cada una con su comando de instalación.
- **Ofertas de trabajo / prácticas**: los alumnos proponen y el profesor aprueba.

## 2. Roles

Hay **3 roles en una sola columna** `usuarios.rol`, con los valores `admin`, `profesor` y `alumno`.

- **admin**: nosotros, los desarrolladores. Gestiona usuarios y roles, **crea las clases** (con su tutor) y asigna los profesores de cada una, y puede hacerlo todo.
- **profesor**: gestiona el contenido, las notas y los retos de **sus** asignaturas. Solo ve las asignaturas que da él, no las de sus compañeros (aunque sean de su clase). Aprueba ofertas y propuestas.
- **alumno**: consume contenido, ve sus notas, forma equipos, vota, propone proyectos y ofertas.

Así se cumple el enunciado: **Administrador** (`admin`) y **Usuario estándar**, que se divide en `profesor` y `alumno`.

> ¿Por qué no dos columnas (`rol_principal` + `rol_usuario`)? Porque permiten combinaciones sin sentido (admin + alumno) y obligan a comprobar dos campos en cada permiso. Con un enum, la base de datos solo admite valores válidos.

Cualquiera que se registre entra como **alumno**, con el **código de su clase**, y no ve nada hasta que el **tutor** de esa clase lo acepta. Solo un admin puede ascender a alguien a profesor o a admin. El primer admin se crea con el seed.

**Clases (grupos):** cada clase tiene un tutor y un código. El alumno ve solo lo de su clase: asignaturas (con sus temas, recursos, evaluaciones y notas), retos y compañeros. El profesor ve las clases en las que es tutor o da alguna asignatura, y el admin todas. Skills, ofertas y propuestas son de todo el centro.

| Acción | Alumno | Profesor | Admin |
|---|---|---|---|
| Ver recursos visibles | ✅ | ✅ | ✅ |
| Ver recursos ocultos / programados | ❌ | ✅ (los suyos) | ✅ |
| Crear/editar asignaturas, temas, recursos, archivos | ❌ | ✅ (las suyas) | ✅ |
| Ver notas | solo las suyas | las de sus asignaturas | todas |
| Poner notas | ❌ | ✅ (sus asignaturas) | ✅ |
| Crear retos/hackathons | ❌ | ✅ | ✅ |
| Formar equipo, entregar y votar en un reto | ✅ | ❌ | ❌ |
| Proponer proyecto / apuntarse | ✅ | ✅ | ✅ |
| Aprobar propuestas y ofertas | ❌ | ✅ | ✅ |
| Proponer oferta / skill | ✅ (queda pendiente) | ✅ | ✅ |
| Gestionar usuarios y roles | ❌ | ❌ | ✅ |
| Editar su perfil (GitHub, bio) | ✅ | ✅ | ✅ |

Los permisos se comprueban **siempre en el backend**. El frontend solo oculta botones.

## 3. Archivos (sí, hay subida de archivos)

No pesa para la base de datos, porque **los archivos no se guardan en ella**:

- El archivo va a **Supabase Storage**, un bucket privado. En la BD solo se guarda la ruta (`recursos.archivo_path`), el nombre y el tamaño.
- **Límite que obliga a hacerlo así:** el backend está en Vercel, que no acepta cuerpos de petición de más de **4,5 MB**. Por eso el archivo no pasa por nuestro backend:
  1. El front pide permiso al back: `POST /api/recursos/:id/archivo`. El back comprueba que el usuario es el profesor y devuelve una URL de subida firmada.
  2. El navegador sube el archivo directamente a Supabase con esa URL.
  3. Para descargarlo, el back comprueba la visibilidad y devuelve una URL firmada que caduca en unos minutos. Así un alumno no puede descargar un apunte oculto aunque sepa la ruta.
- Límite propuesto: 20 MB por archivo, y solo PDF, imágenes, ZIP y código. El plan gratuito de Supabase da 1 GB.

## 4. Modelo de datos

```
usuarios           id, nombre, email (único), password_hash (null si entra con GitHub),
                   rol (admin|profesor|alumno), github_id (único, null), github_username,
                   avatar_url, bio, creado_en,
                   clase_id → clases (null), aceptado (bool)   ← alumnos: su clase y si el tutor ya lo aceptó
clases             id, nombre ("2º DAW 2026/27"), codigo (único, 6 caracteres), invitacion (único, secreto del QR),
                   tutor_id → usuarios
herramientas       id, asignatura_id, nombre, url, descripcion, descarga (bool)   ← webs y programas de cada asignatura
clase_profesores   clase_id, profesor_id   ← qué profesores dan clase en cada grupo (los asigna el admin)
sesiones           id, asignatura_id, dia (1-5), inicio, fin ('08:30'), aula   ← el horario semanal
avisos             id, asignatura_id, autor_id, texto (Markdown), creado_en   ← tablón de cada asignatura (solo escribe su profesor)
(usuarios.notificaciones_vistas_en, evaluaciones.creado_en, retos.creado_en, tareas.creado_en y notas.calificada_en sirven para las notificaciones)
mensajes           id, de_id, para_id, texto, archivo_path, archivo_nombre, archivo_bytes, creado_en, leido_en   ← privados, entre gente de la misma clase
asignaturas        id, nombre, curso, clase_id → clases, profesor_id → usuarios
temas              id, asignatura_id, titulo, orden
recursos           id, tema_id (null = skill/recurso general), tipo (apunte|video|enlace|proyecto|skill),
                   categoria (para skills: diseño|frontend|backend|calidad|flujo de trabajo|multimedia|herramientas), titulo, contenido_md, url,
                   archivo_path, archivo_nombre, archivo_bytes, visible (bool),
                   visible_desde (fecha, opcional), autor_id
evaluaciones       id, asignatura_id, titulo, tipo (examen|practica|proyecto), fecha,
                   peso (% de la nota final; entre todas las de una asignatura, como mucho 100 %)
notas              evaluacion_id + alumno_id (PK), nota, comentario
tareas             id, asignatura_id, titulo, descripcion_md, entrega_hasta, max_miembros (1 = individual),
                   evaluacion_id (único, null = no cuenta para nota)   ← su columna del cuaderno, con el %
tarea_archivos     id, tarea_id, path, nombre, bytes   ← archivos del enunciado (en Storage)
entregas           id, tarea_id, url, archivo_path, archivo_nombre, archivo_bytes, entregado_en (null = grupo formado, sin entregar)
entrega_miembros   entrega_id, tarea_id, alumno_id    UNIQUE(tarea_id, alumno_id) → un alumno, una entrega por tarea
retos              id, titulo, descripcion_md, inicio, fin, max_miembros, clase_id → clases, asignatura_id (null), creado_por
equipos            id, reto_id, nombre, repo_url, demo_url, entregado_en
equipo_miembros    equipo_id, reto_id, usuario_id    UNIQUE(reto_id, usuario_id) → un alumno, un equipo por reto
votos              reto_id, equipo_id, usuario_id    UNIQUE(reto_id, usuario_id) → un voto por reto, nunca a tu equipo
propuestas         id, titulo, descripcion_md, tecnologias (text[]), autor_id,
                   estado (abierta|aprobada|descartada), creado_en
propuesta_interes  propuesta_id + usuario_id (PK)
ofertas            id, titulo, empresa, url, ubicacion, tipo (empleo|practicas), autor_id, aprobada (bool)
```

Las reglas que la BD puede garantizar sola (únicos, enums, claves foráneas) van como **restricciones en Prisma**, no como código.

## 5. Stack (decidido)

| Capa | Elección |
|---|---|
| Frontend | **Vite + TypeScript vanilla + Tailwind**. Router propio con History API. |
| Backend | **Node + Express + TypeScript** |
| BD | **PostgreSQL en Supabase**, con **Prisma** como ORM |
| Archivos | **Supabase Storage** (bucket privado + URLs firmadas) |
| Auth | Propia: **bcrypt + JWT en cookie httpOnly**, más **login con GitHub (OAuth2)** |
| Tests | **Vitest** (front y back) + **Supertest** (API) + **Playwright** (E2E) |
| Despliegue | **Vercel** para todo: 2 proyectos de Vercel en el mismo repo (`frontend/` y `backend/`) |
| Local | **`prisma dev`** (Postgres local que trae Prisma, **sin Docker**): `npm run db:local`. Storage sobre el Supabase de desarrollo |

Detalles de despliegue:
- **Mismo origen:** el `vercel.json` del frontend redirige `/api/*` al proyecto del backend. Así la cookie es "first-party" y no la bloquean Safari ni Chrome.
- **Prisma + Supabase en Vercel (serverless):** en ejecución, el *Transaction pooler* (puerto 6543); en las migraciones, el *Session pooler* (puerto 5432). Paso a paso en [`despliegue.md`](despliegue.md).
- **Backend sin bundler:** Vercel transpila cada `.ts` por separado y Node lo ejecuta como ESM, así que los imports relativos del backend llevan **extensión `.js`** (`import { prisma } from './db.js'`).
- **Supabase** pausa el proyecto tras 7 días sin actividad. Basta con entrar al panel. Comprobarlo el día antes de la demo.
- Secretos en las variables de entorno de Vercel y en `.env` local, nunca en el repo. Mantener `.env.example` al día.

## 6. Estructura del repo

```
/frontend    SPA (Vite)
/backend     API Express + Prisma (schema, migraciones y seed)
/e2e         tests de Playwright
/docs        plan y registro del vibe coding
```

Un único `package.json` raíz con **npm workspaces** para lanzar todo con `npm run dev` y `npm test`.

## 7. Pantallas (rutas de la SPA)

`/login` · `/registro` · `/` (panel: próximos exámenes, retos activos, últimos recursos) · `/asignaturas/:id` · `/asignaturas/:id/tareas/:tarea` · `/calendario` · `/notas` · `/retos` · `/retos/:id` · `/propuestas` · `/clase` · `/clase/:id` (perfil) · `/unirse` · `/herramientas` · `/skills` · `/ofertas` · `/admin/usuarios`

## 8. Alcance

**Núcleo (obligatorio):** auth + 3 roles, asignaturas/temas/recursos con visibilidad y archivos, evaluaciones + notas, retos/hackathons, propuestas, clase con GitHub, skills, ofertas, tests y despliegue.

**Opcional que hacemos seguro:** **login con GitHub (OAuth2)**. Rellena solo el `github_username` y el avatar del alumno.

**Opcional, hecho el 03/12: funcionalidad con IA** («Pregúntale a los apuntes», ver §12). Requiere llamar a la API de un modelo (Gemini, OpenAI o Claude) con una clave propia; las de pago cobran por uso, y Gemini tiene capa gratuita. Ideas que encajan:
- "Pregúntale a los apuntes": un chat que responde usando los apuntes visibles de la asignatura (aprovecha nuestro ProyectoRAG).
- Revisar propuestas de proyecto: sugiere tecnologías y alcance y detecta duplicados.
- Moderación automática de ofertas.

**Fuera:** foro y todo lo que sea en tiempo real. Las notificaciones y los avisos (05/12) se actualizan al cambiar de página, sin WebSockets.

## 9. Reparto (alineado con los deep-dives de 5 min)

| Persona | Bloque | Deep-dive |
|---|---|---|
| A | Backend: auth, JWT, middleware de roles, OAuth GitHub, admin de usuarios | "Login, OAuth con GitHub y control de permisos" |
| B | Frontend: router History API, componentes, layout; asignaturas/recursos con visibilidad y subida de archivos | "Una SPA sin framework + archivos con URLs firmadas" |
| C | Evaluaciones + notas, retos/hackathons (equipos, entregas, votos), propuestas, ofertas | "Cómo funciona un hackathon en Commit" |

> **Cambio (09/12):** Javier hace su deep-dive sobre **la IA** (Claude en el servidor y Ollama en local). Sale el de "Una SPA sin framework + archivos", que ya se cuenta por encima en la parte de arquitectura. Login y permisos (A) los hace **Alejandro** y el hackathon (C), **Miguel**. Reparto de la exposición: Javier abre (1), Miguel cuenta la idea y los roles (2-6), Alejandro hace la demo en directo con la clase uniéndose por QR a una clase creada ahí mismo (7), Javier hace la parte en local y tests y casi todo el «por dentro» (8-13 y 17) y Miguel las ramas, el CI/CD y la seguridad (14-16). El detalle, en `docs/guion-demo.md`.

Cada uno hace los tests de su bloque. Los E2E se reparten por flujo.

## 10. Orden de trabajo

1. Montar el monorepo, el esquema de Prisma y un seed con datos de demo (1 admin, 2 profesores, 6 alumnos, asignaturas reales de DAW).
2. **Desplegar un "hola mundo" en Supabase y en los 2 proyectos de Vercel antes de programar funcionalidades.**
3. Auth + roles, que bloquea todo lo demás.
4. Bloques A/B/C en paralelo, en ramas y con PR.
5. OAuth GitHub.
6. E2E completos, README y `docs/vibe-coding.md`.
7. El 10/12, ensayo de la demo sobre producción.

## 10 bis. Flujo con Git

- `test` es la rama por defecto. Cada cambio va en su rama y se integra con un PR a `test`.
- Nombres de rama: `feat/<cosa>` (funcionalidad: `feat/auth`, `feat/recursos`, `feat/retos`…), `fix/<cosa>` (arreglo), `docs/<cosa>` (solo documentación) y `chore/<cosa>` (configuración, despliegue, dependencias). En minúsculas y con guiones.
- Commits en español con el mismo prefijo: `feat: login y registro`, `fix: …`.
- Vercel: **`master` = producción**; `test` y las ramas generan despliegues de preview para probar.
- Antes de la exposición: PR `test` → `master`.

## 11. Decisiones tomadas y por qué (contexto de la conversación con la IA)

| Tema | Decisión | Motivo |
|---|---|---|
| Idea | Portal de clase para informática, no un Moodle genérico | Retos/hackathons, propuestas de proyecto, GitHub y skills lo hacen único |
| Roles | 3 valores en una columna (`admin`, `profesor`, `alumno`) | admin = desarrolladores; cumple "Administrador + Usuario estándar" |
| Recursos | Una tabla `recursos` con `tipo` | Apuntes, vídeos, enlaces, proyectos y skills en un único CRUD |
| Archivos | Sí, en Supabase Storage con URLs firmadas | La BD solo guarda la ruta; se evita el límite de 4,5 MB de Vercel |
| Auth | Propia (bcrypt + JWT en cookie httpOnly) + GitHub OAuth | Es lo que se evalúa; con Supabase Auth el backend quedaría vacío |
| BD | PostgreSQL en Supabase + Prisma | Gratis, Postgres real, migraciones + seed + Prisma Studio para la demo |
| Despliegue | Todo en Vercel (2 proyectos) | El equipo ya usa Vercel; no duerme como Render |
| Repo | Público, llamado `proy-fullstack` (como la carpeta local) | Lo permite el enunciado y facilita la revisión del profesor |
| Ramas | `test` (por defecto, donde se integra todo) y `master` (lo que se presenta) | Se trabaja en ramas de funcionalidad con PR a `test`; antes de la exposición, `test` → `master` |
| BD local | `prisma dev` en vez de Docker | El equipo no tiene Docker; Prisma trae un Postgres local con un comando |
| IA | «Pregúntale a los apuntes» en cada asignatura y un **asistente general** en Hoy (agenda, notas y apuntes), con dos modos: servidor (Claude **Haiku 5.5**, nuestra clave, **10 preguntas al día** por usuario entre los dos) y local (el Ollama del alumno, desde su navegador) (03/12) | El modo local es gratis y privado (nada sale del ordenador); el de servidor funciona para todos sin instalar nada |
| Nombre | **Commit** (27/11) | Lo que hace un programador cada día y el compromiso que se pide al alumno |
| Clases | Varias clases con código de invitación y aceptación del tutor (03/12). Desde el 05/12 solo las crea el admin, que asigna tutor y profesores | Antes, cualquiera que se registraba entraba en la única clase. Así un centro puede tener 1º y 2º DAW y nadie de fuera ve nada |
| Diseño | Mundo "pegatinas del portátil": rail grafito, pegatinas troqueladas por asignatura, Bricolage Grotesque + Figtree | Elegido con la skill de diseño Impeccable entre 4 direcciones; ver `frontend/PRODUCT.md` y `frontend/.impeccable/surfaces/` |

**Decidido (03/12):** la funcionalidad con IA (§8 y §12).

**Aclaración sobre la IA (pregunta del equipo: "¿los alumnos tendrían que usar su propia IA?"):**
- Si la integramos, **los alumnos no necesitan nada**: la plataforma llama al modelo con **nuestra** clave de API, guardada en el backend. El coste lo pone la plataforma (con la capa gratuita de Gemini, 0 € para una clase) y se limita el número de mensajes por usuario.
- "Iniciar sesión con su IA" no es viable: no existe un "login con ChatGPT/Claude" que permita a una web usar la suscripción del alumno. La alternativa sería que cada alumno pegara su propia clave de API (de pago, distinta de la suscripción). Mala experiencia y riesgo de seguridad.
- Por tanto, las opciones reales son **integrar una con nuestra clave** o **no hacer IA**. El punto opcional de OAuth ya lo cubrimos con GitHub, así que la IA es un extra.

## 12. Estado actual y siguiente paso

**Hecho (27/11):**
- Monorepo con npm workspaces: `backend/`, `frontend/` y `e2e/`.
- Esquema Prisma completo (§4) con la migración `init` y un seed de demo: admin, 2 profesores, 6 alumnos, asignaturas, notas, un reto con equipos, propuestas y ofertas. Contraseña de todos: `dawhub123`.
- Backend Express: `GET /api/health` comprueba la API y la BD. Exporta la app para Vercel y escucha en el puerto 3000 en local.
- Frontend: router propio (`frontend/src/router.ts`), layout con navegación, home y 404, helpers `api()` y `html()`/`esc()`.
- Tests: Vitest en el backend (Supertest) y en el frontend (router con jsdom), y Playwright (home conectada y navegación SPA sin recarga). Todo en verde.

**Hecho (27/11, tarde):**
- Backend listo para Vercel: imports con `.js` (comprobado con `vercel build`). Guía de despliegue en [`despliegue.md`](despliegue.md). PR `chore/despliegue`.
- **Bloque A (auth), rama `feat/auth`:** registro (entra como alumno), login, logout, `GET /api/me`, middleware `requireRol` y admin de usuarios (`GET /api/admin/usuarios`, `PATCH /api/admin/usuarios/:id` con `{ rol }`). En el front: `/login`, `/registro`, `/admin/usuarios`, cabecera con sesión y guardia (sin sesión, todo lleva a `/login`). Tests: 7 de API, 1 del router y 4 E2E.

**Cómo usar la auth en los bloques B y C:**
- Backend: protege cada ruta con `requireRol()` (cualquiera con sesión) o `requireRol('profesor', 'admin')`, y usa `req.usuario` (`id`, `rol`…). "Solo las suyas" (asignaturas del profesor, notas del alumno) se comprueba en la consulta con `req.usuario.id`. Cada bloque tiene su archivo en `backend/src/routes/` y se monta en `app.ts`.
- Frontend: `usuario()` (de `session.ts`) para ocultar botones según el rol, y `navigate('/ruta')` (de `router.ts`) para navegar desde código.
- Tests de API: crea tus usuarios en el test (ver `backend/src/auth.test.ts`). En E2E, `entrar(page, email)` de `e2e/tests/helpers.ts` con los usuarios del seed.

**Hecho (27/11, noche):**
- Producción desplegada desde `master`: https://proy-fullstack.vercel.app (front) y https://proy-fullstack-api.vercel.app (API), con la función en `fra1` junto a la BD.
- Nombre **Commit** y diseño completo de la interfaz (ver §11).
- **Bloque B, rama `feat/recursos`:** asignaturas (lista, crear, editar, borrar), temas (crear, renombrar, borrar) y recursos (apunte en Markdown, vídeo, enlace, proyecto) con visibilidad: visible, oculto o programado (`visible` + `visible_desde`). El alumno y los demás profesores solo ven lo publicado; el profesor de la asignatura y el admin lo ven todo, con su estado. "Ver como alumno" para comprobarlo. Archivos en Supabase Storage con URL firmada de subida y de descarga (5 min), que respeta la visibilidad. `GET /api/panel` para "Hoy" (lo próximo, retos abiertos, últimos recursos). Markdown propio y seguro (`frontend/src/markdown.ts`). Tests: 9 de API (Storage simulado), 4 de front y 1 E2E del flujo profesor → alumno.

**Hecho (28/11): Bloque C, rama `feat/bloque-c`:**
- **Calendario** (`/calendario`): exámenes, entregas y cierres de retos por mes, con lo pasado plegado.
- **Notas** (`/notas`): el alumno ve las suyas con la media ponderada por peso. El profesor (o el admin) tiene un cuaderno por asignatura (alumnos × evaluaciones) donde la nota se guarda al salir de la casilla, y crea, edita (nombre, tipo, fecha y %) o borra evaluaciones. Para corregir una nota, se cambia en su casilla. Cada nota puede llevar un comentario que ve el alumno, y el cuaderno se exporta a CSV (para Excel, con «;» y coma decimal).
- **Retos** (`/retos`, `/retos/:id`): el profesor los publica. Los alumnos crean un equipo o se unen (un equipo por reto, con límite de miembros) y entregan repo y demo mientras el reto está abierto. Votan a equipos que han entregado, nunca al suyo, con un voto por reto que se puede cambiar. La clase ve los votos al cerrarse; el profesor, siempre.
- **Propuestas** (`/propuestas`): cualquiera propone; la gente se apunta con "Me interesa" y el profesor aprueba o descarta.
- **Ofertas** (`/ofertas`): la de un alumno queda pendiente hasta que la aprueba un profesor.
- El admin puede **borrar usuarios**, salvo a sí mismo o a quien tenga asignaturas, recursos o retos a su nombre (409).
- Tests: 25 de API y 10 E2E. Como `prisma dev` no aguanta bien conexiones en paralelo, los tests van en serie: Vitest con `fileParallelism: false` y Playwright con `workers: 1`.

**Hecho (28/11): La clase y Skills, rama `feat/clase-skills`:**
- **La clase** (`/clase`, `/clase/:id`): profesores y alumnos (sin admins ni emails), cada uno con "su portátil". Las pegatinas son las asignaturas que imparte, los retos en los que ha participado y las tecnologías de sus propuestas. El perfil enseña GitHub, bio, proyectos en retos (repo y demo) y propuestas. Cada uno edita el suyo (`PATCH /api/me`: nombre, GitHub con formato válido y bio de 280 caracteres como máximo), y el nombre del menú lleva a tu perfil.
- **Skills** (`/skills`): por categoría, cada una con su pegatina (el 03/12 pasaron a ser skills para agentes de IA, ver abajo). Son recursos sin tema (`tipo = skill`). La de un alumno queda oculta hasta que la aprueba un profesor.
- Avatares neutros: el color saturado es solo de las pegatinas (regla de DESIGN.md).
- Tests: 29 de API y 12 E2E.

**Hecho (28/11): Login con GitHub, rama `feat/github-oauth`:**
- OAuth2 propio, sin librerías. `GET /api/auth/github` lleva a GitHub con un `state` aleatorio en una cookie (CSRF). En el callback se comprueba el `state`, el `code` se cambia por un token y se leen el perfil y el email verificado.
- Se entra en la cuenta que ya tiene ese GitHub. Si hay sesión, se conecta GitHub a tu cuenta. Si no, se enlaza por **email verificado** o se crea una cuenta nueva de alumno, sin contraseña. Se guardan `githubUsername` y `avatarUrl` (la foto sale en el menú, la clase y los usuarios).
- `GET /api/auth/config` dice si hay claves configuradas: sin ellas no aparece el botón. Botón "Conectar con GitHub" en tu perfil. Tests con un GitHub falso (`fetch` simulado): 5 casos.

**Hecho (03/12): skills de IA y una clase más llena, rama `feat/skills-ia-seed`:**
- Skills = skills para agentes de IA de [skills.sh](https://skills.sh). Categorías: diseño, frontend, backend, calidad, flujo de trabajo, multimedia y herramientas. Si el enlace es de skills.sh, se enseña el comando `npx skills add owner/repo --skill nombre` (`instalarSkill()` en `ui.ts`, con test).
- Seed: 20 alumnos (unos con GitHub y otros sin él), 21 skills reales (impeccable, las de Matt Pocock, las de Anthropic, Vercel, Supabase…) más 2 pendientes, un reto cerrado con entregas y votos y 4 retos próximos (12, 40, 75 y 110 días).
- Los retos próximos se ordenan del más cercano al más lejano.
- Login con GitHub activo en producción.

**Hecho (03/12): varias clases con código, rama `feat/clases`:**
- Tabla `clases` (nombre, código único, tutor). Alumnos con `clase_id` + `aceptado`; asignaturas y retos con `clase_id`. La migración pasa lo que ya hubiera a una primera clase ("Mi clase", código `CLASE1`).
- Registro con código de clase. El alumno sin aceptar solo ve `/unirse` ("Ya casi estás"); la API le responde 403 en todo salvo `/me` y `/clases/unirse`. Con GitHub, se pide el código después.
- El tutor ve en La clase el código y las solicitudes (Aceptar / Rechazar). Un profesor con varias clases cambia con pestañas y puede crear una clase nueva (se genera el código).
- Todo filtrado por clase en la API: asignaturas, archivos, panel, calendario, notas, cuaderno, retos (y equipos, entregas y votos) y La clase.
- Seed: 2º DAW (tutora Ana, código `DAW226`, 20 alumnos + 2 solicitudes) y 1º DAW (tutor Luis, código `DAW126`, 8 alumnos, 3 asignaturas y un reto).

**Hecho (04/12): QR para unirse y Herramientas, rama `feat/qr-herramientas`:**
- QR en La clase (solo el tutor): abre `/unirse?invitacion=…` y quien lo escanea entra **ya aceptado**. Usa una invitación secreta distinta del código, porque el código es público en el repo. El tutor puede «Cambiar QR» (el anterior deja de valer) y «Proyectar el QR» a pantalla completa. Sin sesión, el enlace lleva a crear la cuenta.
- No hay lector de QR dentro de la app: lo lee la cámara del móvil (iOS no tiene `BarcodeDetector`). El QR se dibuja con `uqr` (SVG, sin dependencias).
- **Herramientas** (`/herramientas` y en cada asignatura): el profesor de la asignatura añade webs o programas para descargar (VS Code, DBeaver, Ollama, AWS…). La clase las ve agrupadas por asignatura. Seed con 15 herramientas reales.
- Los profesores no pueden unirse a equipos de un reto (ya era así en la API y en la interfaz): organizan y ven los votos en todo momento.

**Hecho (04/12): notas con porcentaje, rama `feat/notas-porcentaje`:**
- El peso de cada evaluación es el **% de la nota final** (antes era un peso relativo, «×2»). La API lo pide al crear y no deja que una asignatura pase del 100 %.
- El alumno ve, en cada evaluación, cuánto vale, su nota y **cuántos puntos le aporta** (nota × %), más un total y «con el 30 % evaluado llevas 0,9 de 3 puntos». Si todo está evaluado, pone «Nota final».
- El profesor ve en el cuaderno cuánto ha repartido y cuánto le queda, y el formulario propone por defecto lo que falta.
- No hay migración: es el mismo campo con otro significado. En producción se actualizaron los porcentajes con un `UPDATE` en el SQL Editor, sin volver a cargar el seed.

**Hecho (04/12): el seed respeta las cuentas reales y calendario por meses, rama `feat/seed-cuentas-calendario-mes`:**
- El seed (y su SQL del plan B) solo borra los usuarios de demo (`@dawhub.dev`). Las cuentas reales se conservan con su rol y su GitHub, y vuelven a la clase nueva que se llame igual. Antes, cada carga borraba todas las cuentas.
- Calendario: botón **Lista / Mes**. La vista de mes es una cuadrícula de lunes a domingo con las evaluaciones (examen en rojo), el inicio y el cierre de los retos y el día de hoy, y permite ir al mes anterior o siguiente. La vista elegida se recuerda. En el móvil, la cuadrícula marca los días con puntos y debajo va la lista del mes.
- En local el backend usa una sola conexión a la BD, porque `prisma dev` cerraba conexiones con varias peticiones a la vez (el calendario hace dos).

**Hecho (05/12): horario, Hoy rediseñado, clases desde admin y La clase en lista, rama `feat/horario-hoy-clases-admin`:**
- **Horario** (`/horario`): sesiones semanales de cada asignatura (día, hora, aula). El alumno ve el de su clase y el profesor el suyo, en todas sus clases. Lo editan el profesor de la asignatura y el admin. La API impide los choques: una clase no tiene dos asignaturas a la vez ni un profesor está en dos sitios.
- **Hoy**: arriba, «Tus clases de hoy», con «Ahora» y «Siguiente». La frase resumen empieza por la siguiente clase. El tutor ve un aviso con las solicitudes pendientes. Se quitó la fila con todas las asignaturas, que para un profesor eran demasiadas.
- **Clases** solo desde admin (`/admin/clases`): crear, elegir tutor, asignar y quitar profesores, y borrar. Un profesor solo crea asignaturas y retos en las clases que tiene asignadas. Ya no puede crear clases.
- **La clase**: profesores y alumnos en listas verticales. Al pulsar un nombre se abre su perfil, con «su portátil».
- Seed: horario de 28 horas en 2º y 24 en 1º, sin choques entre Ana y Luis, que dan clase en las dos clases. Si se recarga el seed, los profesores reales vuelven a sus clases.

**Hecho (05/12): avisos y notificaciones, rama `feat/avisos-notificaciones`:**
- **Avisos** en cada asignatura: es un tablón donde solo escribe su profesor («Recordad que el examen es el día 22»). Admite Markdown y muestra los 3 últimos a la vista y el resto plegado.
- **Campana de notificaciones** arriba del menú, con un número de pendientes. Avisa de lo nuevo de los últimos 30 días en tus clases que han añadido otros: avisos, apuntes publicados (los programados cuentan desde que se publican), evaluaciones, retos y herramientas. No hay tabla de notificaciones: se calculan de lo que ya existe. Al abrir la campana todo pasa a visto (`notificacionesVistasEn`).
- Fuera el indicador «API y BD conectadas» del menú, que no aporta nada al usuario (el E2E comprueba `/api/health` directamente).
- Arreglo: el router perdía el `#ancla` al navegar dentro de la app (afectaba a «ir al recurso» desde Hoy y a «ir al aviso»).

**Hecho (05/12): mensajes privados, rama `feat/mensajes`:**
- **Mensajes** (`/mensajes`): chat privado con cualquiera de tus clases (alumnos aceptados y profesores; el admin, con todos). Admite texto y archivos, que se suben a Storage con URL firmada y solo descargan los dos de la conversación. Tiene marca de leído y un contador de no leídos en el menú. Desde el perfil de alguien hay un botón «Enviar mensaje».
- Sin tiempo real: la conversación abierta se refresca cada 8 s mientras la pestaña está a la vista.
- Si Storage no está configurado, adjuntar un archivo (en mensajes o en recursos) da un aviso claro (503) en vez de un error 500.
- Las reglas de los archivos (tamaño, extensiones y nombre seguro) se movieron a `storage.ts` para compartirlas.
- Arreglo: el menú del admin no cabía en pantallas de 720 px de alto y «Usuarios» quedaba tapado. Ahora la lista hace scroll y el pie se queda abajo.

**Hecho (05/12): privacidad y cookies (RGPD y LSSI), rama `feat/privacidad`:**
- Página pública **/privacidad**: qué datos se guardan y para qué, quién los ve, encargados (Supabase en la UE, Vercel y GitHub), conservación, derechos y seguridad. Enlazada desde el login, el registro y el menú.
- **Cookies**: solo técnicas (`token` de sesión y `oauth_state` del login con GitHub) y dos valores de almacenamiento local de la interfaz. No hay analítica ni terceros, así que **no hace falta banner** (art. 22.2 LSSI), solo informar.
- **Derechos en el perfil**: «Descargar mis datos» (`GET /api/me/datos`, un JSON con perfil, notas, mensajes, retos, propuestas, ofertas, skills y avisos) y «Borrar mi cuenta» (`DELETE /api/me`, en dos pasos). El borrado se lleva lo del usuario y los archivos de sus conversaciones. Quien tiene clases, asignaturas o retos a su nombre tiene que pasarlos antes a otro profesor, y el último admin no se puede borrar.
- Storage ya funciona en producción: el bucket `recursos` se creó el 05/12.

**Hecho (03/12): «Pregúntale a los apuntes», rama `feat/ia-apuntes`:**
- En cada asignatura, un panel donde la IA contesta **solo con los apuntes publicados** (los ocultos nunca llegan a la IA) y cita en cuáles se basa.
- **Modo servidor**: Claude (`claude-opus-5-5`, esfuerzo bajo) con la clave de la plataforma (`ANTHROPIC_API_KEY` en Vercel). Los apuntes van en el `system` con **caché de prompt**. Tiene el fallback del servidor si el modelo rechaza, y un límite de **20 preguntas al día** por usuario (tabla `UsoIA`). Sin la clave, este modo aparece desactivado.
- **Modo local**: el navegador pide a Commit el contexto (`/ia/contexto`) y se lo pasa al **Ollama del alumno** (`localhost:11434`). La conversación no pasa por nuestro servidor. Si no lo encuentra, el panel explica cómo prepararlo (`OLLAMA_ORIGINS`).
- La política de privacidad añade a Anthropic como encargado (solo en el modo servidor) y las claves `ia-modo` e `ia-modelo` del almacenamiento local.

**Hecho (03/12): asistente general y Haiku, rama `feat/asistente-ia`:**
- En **Hoy**, «Pregúntale a tu asistente» (`POST /api/ia`, `GET /api/ia/contexto`): sabe tu horario, las evaluaciones con su % (desde hace 30 días), los retos, los avisos de las últimas 3 semanas, los apuntes publicados de todas tus asignaturas y, si eres alumno, **tus notas y tu asistencia**. Nunca recibe tu email.
- El `system` va en dos bloques: los apuntes con **caché** (cambian poco) y la agenda después, sin caché (cambia cada día).
- Modelo **`claude-haiku-5-5`** con esfuerzo bajo en los dos paneles, para gastar poco: unos 0,1-0,2 céntimos por pregunta. Haiku no tiene fallback del servidor, así que se llama con `messages.create` normal y se comprueba `stop_reason: refusal`.
- El límite baja a **10 preguntas al día** por usuario, compartidas entre el asistente y las asignaturas.

**Hecho (03/12): calendario en el móvil (iCal), rama `feat/calendario-ical`:**
- «Añadir a tu calendario», en Calendario: un enlace privado de suscripción (`/api/calendario/<secreto>.ics`) con exámenes y entregas (con su %), retos y el **horario semanal** (repetido cada semana hasta el 30 de junio, en hora de Madrid). Sirve para Google Calendar, el iPhone u Outlook.
- Las apps de calendario no mandan cookies: el secreto va en `Usuario.calendarioToken` y se puede cambiar, con lo que el anterior deja de valer.
- iCal generado a mano (`src/ical.ts`, unas 60 líneas, con test): escapado, líneas plegadas a 75 octetos, CRLF y zona horaria de Madrid.

**Hecho (03/12): actividad de GitHub en los retos, rama `feat/retos-github`:**
- Bajo cada equipo con un repo público de GitHub: commits **durante el reto** (entre su inicio y su fin), el último (cuándo, qué y quién) y un enlace a los commits. `GET /api/retos/:id/actividad` consulta la API de GitHub sin token, con 10 minutos de caché en memoria. Un repo privado o un GitHub caído dan un aviso, no un error.
- En el seed, el equipo «Los Commits» lleva el repo de este proyecto: en la demo se ve actividad real.

**Hecho (03/12): pasar lista, rama `feat/asistencia`:**
- Desde Horario o Hoy, «Pasar lista» en cada clase tuya: los alumnos de esa clase con **Presente / Falta / Retraso / Justificada**, que se guarda al pulsar, y navegación por semanas. Tabla `Falta` (sesión, alumno, fecha y tipo). Si no hay fila, el alumno estuvo.
- La API comprueba que el día cae en el día de la semana de esa clase y que el alumno es de esa clase. Solo pasa lista el profesor de la asignatura (o el admin).
- El alumno ve **«Tu asistencia»** en Horario: por asignatura, faltas, retrasos y justificadas, con los días.

**Hecho (03/12): límite de intentos de login, rama `feat/limite-login`:**
- Con 5 contraseñas incorrectas seguidas para un email en 15 minutos, el login responde 429 hasta que pasen, aunque la contraseña sea buena. Al entrar bien, el contador vuelve a cero.
- Tabla `IntentoLogin` (email y fecha), que se limpia de lo que tiene más de un día. Cuenta igual para emails que no existen, para no revelar cuáles hay.

**Hecho (05/12): tareas con entrega, en grupo y con nota, rama `feat/tareas`:**
- **Tareas** en cada asignatura (panel «Tareas», entre los avisos y la IA) y una página por tarea (`/asignaturas/:id/tareas/:tarea`). El profesor de la asignatura pone título, enunciado en Markdown, archivos, **fecha límite** (que puede cambiar para ampliar el plazo), si es **en grupo** (hasta N personas) y si **cuenta para nota** (tipo y %).
- **Sincronizada con las notas**: si cuenta, la tarea crea su evaluación (columna del cuaderno, con el mismo título, fecha y %, y la regla de no pasar del 100 %). Editar la tarea la actualiza; si deja de contar, la columna se borra con sus notas, y si se borra la columna desde el cuaderno, la tarea deja de contar.
- **Entregas**: un enlace, un archivo (Storage con URL firmada) o los dos, y se puede volver a entregar hasta la fecha límite. Pasada esa hora, la API no deja entregar ni cambiar de grupo.
- **Grupos**: un alumno forma grupo y los demás se unen desde la tarea, hasta llenarlo. Una entrega por grupo, y «un alumno, una entrega por tarea» lo garantiza la BD (`UNIQUE(tarea_id, alumno_id)`, como los equipos de los retos). Los demás grupos ven quién está, pero no lo que ha entregado nadie.
- **Calificar** en la propia tarea: nota y comentario por entrega, que van al cuaderno **a cada miembro del grupo**. Si el profesor cambia después la de uno en el cuaderno, manda la del cuaderno. El profesor ve también quién no ha entregado.
- «Descargar mis datos» incluye las entregas. Seed: una práctica en grupo en DIW (20 %, un grupo ya entregado y otro formado) y unos ejercicios individuales ya cerrados en DWEC. Migración `20261209100000_tareas`.
- Tests: 4 de API y 1 E2E (la profe crea una tarea en grupo que cuenta, dos alumnos entregan juntos, la profe califica y la nota llega a los dos).

**Hecho (06/12): cada profesor ve solo sus asignaturas, rama `fix/profesor-solo-sus-asignaturas`:**
- Antes, un profesor veía todas las asignaturas de las clases donde daba clase, también las de sus compañeros (solo lo publicado). Ahora ve **solo las que da él**. El alumno sigue viendo todas las de su clase, y el admin, todas.
- Un solo criterio en `clases.ts` (`misAsignaturas` y `veoAsignatura`), que usan la lista y la página de la asignatura, sus archivos, tareas, herramientas, Hoy, el calendario (también el iCal), las notificaciones y la IA. Si un profesor abre por URL la de un compañero, recibe un 404.
- Los retos siguen siendo de toda la clase: un profesor ve los de las clases donde da clase.

**Hecho (06/12): Dependabot, rama `chore/dependabot`:**
- `.github/dependabot.yml`: cada lunes, PRs a `test` con las dependencias de npm (lo menor y los parches juntos en un PR; las versiones mayores, una a una) y de las GitHub Actions. Cada PR pasa el CI como cualquier otro.
- Activadas en el repo las **alertas de Dependabot** y los **parches de seguridad** automáticos.
- `npm audit fix` (sin `--force`) arregló `cross-spawn` (vía `prisma dev`, solo afecta a Windows) y `@stablelib/ed25519` (vía el SDK de Anthropic, en la verificación de webhooks, que no usamos). Quedan 3 avisos de `effect` dentro del CLI de Prisma (ReDoS que no se alcanza con datos de usuarios): npm solo propone bajar a Prisma 6, así que se espera a que Prisma lo actualice.

**Hecho (08/12): las tareas en Hoy y en el calendario, rama `feat/tareas-hoy-calendario`:**
- `GET /tareas`: las tareas de las asignaturas que ve cada uno (mismo criterio que `misAsignaturas`), con su %, cuántas entregas hay y si el alumno ya ha entregado.
- **Hoy**: bloque «Por entregar» (alumno: lo abierto que aún no ha entregado, en rojo si queda menos de un día) o «Tus tareas abiertas» (profesor: con el número de entregas). La frase de arriba añade «te quedan N tareas por entregar».
- **Calendario**: las tareas que cuentan para nota ya salían como evaluación; ahora enlazan a su tarea. Las que **no** cuentan salen también, como «Tarea», en la web y en el iCal («Entrega: …»).
- Tests: 1 de API más (y el del iCal ampliado) y 1 E2E.

**Hecho (08/12): escaneo de secretos de GitHub:** activados en el repo el *secret scanning* y la *push protection*: si alguien intenta subir una clave reconocible (Supabase, Anthropic, Vercel…), GitHub rechaza el push. Sin alertas en el historial.

**Hecho (08/12): la campana avisa de tareas y notas, rama `feat/avisos-tareas`:**
- **Tarea nueva**: al alumno le llega «Tarea nueva en DIW · 20 %» con la fecha de entrega, y lleva a la tarea. Si cuenta para nota ya no avisa también como evaluación (antes habría salido dos veces).
- **Nota nueva**: cuando el profesor le pone o le cambia una nota (en la tarea o en el cuaderno), el alumno recibe «Tienes un 8,5 en …», que lleva a la tarea o a Notas. Cada alumno solo ve las suyas.
- Nueva columna `Nota.calificadaEn` (opcional), que rellenan las dos rutas que ponen notas. Las notas de antes se quedan en null, así que no aparecen de golpe como nuevas. Migración `20261210100000_nota_calificada_en`: **hay que pegar `migracion-supabase.sql` en Supabase antes de mergear a `master`**.
- Seed: las tareas llevan fecha de creación (la práctica de DIW, hace 4 días; los ejercicios de DWEC, «de hace tiempo»), para que la campana de la demo empiece por el aviso de Ana.
- Tests: la campana en el test de API de tareas en grupo y en el del cuaderno, y en el E2E Lucía abre la campana y el aviso de la nota la lleva a la tarea.

**Hecho (08/12): repaso en el móvil, rama `fix/hoy-movil-por-entregar`:** en Hoy, «Por entregar» sale justo debajo de las clases (antes quedaba al final, tras el asistente y los recursos); en el escritorio no cambia. Los comandos largos de Ollama del asistente ya no se salen de la tarjeta.

**Hecho (09/12): code scanning con CodeQL, rama `fix/code-scanning`:** activado en el repo con la configuración por defecto (JS/TS y GitHub Actions, en cada PR y cada semana; no es un check obligatorio). El primer análisis dio 8 alertas:
- **Arregladas (6):** el registro comprobaba el formato del email con una regex que tarda segundos con textos enormes (ReDoS: 90 KB ≈ 4 s), así que ahora se rechaza antes cualquier email de más de 254 caracteres. El iCal no escapaba el `;` (`'\;'` en JS es solo `;`), y el test tenía el mismo error. El CI y el CD ahora dan al token de GitHub solo permiso de lectura (`permissions: contents: read`).
- **Descartadas (2), con su motivo en GitHub:** la contraseña que imprime el seed es la de demo, pública en el README; y el límite de peticiones por IP (el login ya bloquea tras 5 fallos por email) queda para después de la exposición.

**Hecho (09/12): la presentación, rama `docs/presentacion`:** `docs/presentacion/index.html`, un solo archivo que se abre sin internet (fuentes incrustadas), con 21 diapositivas en el orden del apartado 4 de la guía: (1) demo en vivo, (2) despliegue en local y tests en directo, (3) stack, arquitectura, Supabase y Vercel, variables, ramas y PRs, CI/CD, seguridad y vibe coding, y (4) un deep-dive por persona (A, B y C, sin nombres todavía). El índice de la izquierda es un grafo de ramas: cada parte, una rama con su color. Se navega con las flechas, F para pantalla completa y `#n` en la URL, y se ajusta sola a un proyector de 1280×720. El guion (`docs/guion-demo.md`) sigue las mismas partes y dura unos 60 minutos (la guía pide 50-120).

**Siguiente:**
1. Ensayo el 10/12 (guion en `docs/guion-demo.md`): crear el bucket `recursos` y las 2 variables (pasos en `despliegue.md` §7).
2. Volver a ejecutar el seed en Supabase (los datos nuevos) tras pasar este cambio a `master`.
4. Decidir si se hace la funcionalidad con IA (§8).
