# Commit

> Antes llamado DAWHub.

Portal de clase para profesores y alumnos de informática: apuntes y archivos con control de visibilidad, notas, calendario, retos/hackathons, propuestas de proyectos, perfiles con GitHub, herramientas, skills y ofertas de trabajo.

> Proyecto FullStack con Vibe Coding de Javier, Miguel y Alejandro (DAW). Plan, decisiones y estado: [`docs/PLAN.md`](docs/PLAN.md).

## 1. Descripción y características

**Commit** es el sitio donde vive una clase de informática (DAW, DAM, ASIR). No es otro Moodle: está pensado para gente que programa, así que además de apuntes y notas tiene hackathons con equipos y votaciones, el GitHub de cada alumno, las herramientas que pide cada asignatura y skills para agentes de IA. El nombre viene de lo que hace un programador cada día y del compromiso que se pide en clase.

### Roles

| Rol | Qué puede hacer |
|---|---|
| **Alumno** | Se une a su clase con un código o escaneando el QR del tutor. Ve su horario, los apuntes publicados, su calendario y sus notas (solo las suyas). Forma equipo en los retos, entrega y vota. Propone proyectos, ofertas y skills. |
| **Profesor** | Da clase en los grupos que le asigna el admin. Gestiona sus asignaturas: horario, temas, recursos con visibilidad, evaluaciones y notas. Lanza retos, aprueba ofertas y skills, y comparte herramientas. Si es tutor de una clase, acepta a los alumnos que piden entrar. |
| **Admin** | Lo puede todo. Además crea las clases (con su tutor), asigna los profesores de cada una y gestiona usuarios y roles. |

Los permisos se comprueban **siempre en el backend**. El rol se lee de la base de datos en cada petición, así que un cambio de rol se aplica al momento.

### Funcionalidades

- **Hoy.** Tus clases de hoy, con la que está pasando ahora y la siguiente, y lo próximo: exámenes, entregas y el reto abierto.
- **Notificaciones.** Una campana con lo nuevo que han añadido tus profesores: avisos, apuntes, exámenes, retos y herramientas.
- **Avisos.** Cada asignatura tiene un tablón donde su profesor deja recordatorios y notas para la clase («el examen es el día 22»).
- **Asistente con IA.** En Hoy, un asistente que conoce tu horario, tus exámenes, tus notas y los apuntes («¿qué exámenes tengo esta semana?»). En cada asignatura, «Pregúntale a los apuntes» contesta solo con sus apuntes publicados. Funciona en el servidor (Claude) o **en tu propio ordenador** con Ollama, sin que nada salga de él.
- **Mensajes privados.** Chat con cualquiera de tus clases, compañeros o profesores, con texto y archivos y la marca de leído.
- **Horario.** El de tu clase (alumno) o el tuyo en todos tus grupos (profesor): hoy y la semana entera. No permite choques de horario.
- **Pasar lista.** El profesor marca falta, retraso o justificada en cada hora de clase, y el alumno ve su asistencia por asignatura.
- **Clases con código y QR.** Cada clase (1º DAW, 2º DAW…) la crea el admin, con su tutor y sus profesores, y tiene un código de 6 caracteres. Con el código, el alumno queda pendiente hasta que el tutor lo acepta. Con el QR (se proyecta a pantalla completa), entra directamente. Cada clase solo ve lo suyo.
- **Asignaturas → temas → recursos.** Apuntes en Markdown, vídeos, enlaces, proyectos y archivos (PDF, ZIP, código…). Cada recurso está **visible**, **oculto** o **programado** para una fecha. El alumno solo ve lo publicado, y un archivo oculto no se puede descargar aunque se conozca su ruta.
- **Calendario.** Exámenes, entregas y retos de todas tus asignaturas, en lista o en cuadrícula por meses. Con un enlace privado puedes **suscribirte desde Google Calendar o el iPhone** (horario incluido), y se actualiza solo.
- **Notas.** Cada evaluación vale un % de la nota final. El alumno ve cuánto le aporta cada nota y su total («con el 30 % evaluado llevas 2,4 de 3 puntos»). El profesor tiene un cuaderno por asignatura donde la nota se guarda al salir de la casilla.
- **Tareas.** En cada asignatura, el profesor publica tareas con enunciado, archivos y fecha límite, individuales o en grupos de hasta N personas. Los alumnos forman su grupo dentro de la plataforma y entregan una sola vez un enlace o un archivo. Si la tarea cuenta para nota (con su %), la nota que pone el profesor en la entrega llega sola al cuaderno, la misma para todo el grupo.
- **Retos y hackathons.** El profesor publica el reto con fechas. Los alumnos forman equipos, entregan el repo y la demo, y votan al mejor equipo (nunca al suyo). Los votos se ven al cerrar el reto. Bajo cada equipo se ve su **actividad en GitHub durante el reto** (commits, el último y quién).
- **La clase.** Cada persona tiene un perfil con su GitHub, su bio y «su portátil», con las pegatinas que ha ganado: asignaturas, retos en los que ha participado y tecnologías de sus propuestas.
- **Propuestas de proyectos.** Un alumno propone una idea con sus tecnologías, los demás se apuntan y el profesor la aprueba o la descarta.
- **Herramientas.** Los programas y webs que pide cada asignatura (VS Code, DBeaver, Ollama, la consola de AWS…), con su botón de descargar o abrir.
- **Skills para agentes de IA.** Las de [skills.sh](https://skills.sh) por categoría, cada una con su comando `npx skills add …`.
- **Ofertas de trabajo y prácticas.** Las propone cualquiera. Las de los alumnos esperan la aprobación de un profesor.
- **Login con GitHub (OAuth2).** Además de email y contraseña. Rellena el usuario y la foto de GitHub.
- **Privacidad (RGPD).** Política de privacidad y de cookies pública. Solo se usan cookies técnicas, así que no hay banner. Cada usuario puede **descargar sus datos** y **borrar su cuenta** desde su perfil.

### Cómo está hecho

| Capa | Tecnología |
|---|---|
| Frontend | **TypeScript vanilla** + Tailwind CSS. SPA con **router propio sobre la History API**, sin frameworks ni librerías de componentes. |
| Backend | **Node + Express + TypeScript**: API REST independiente. Sesión con **JWT en cookie httpOnly** y OAuth2 de GitHub hecho a mano. |
| Base de datos | **PostgreSQL** en Supabase con **Prisma** (migraciones y seed). Las reglas que puede garantizar la BD (únicos, enums, claves foráneas) van como restricciones. |
| Archivos | **Supabase Storage**, bucket privado. El navegador sube directamente con una URL firmada y descarga con otra que caduca en 5 minutos. |
| Tests | **Vitest + Supertest** (API y utilidades) y **Playwright** (E2E de los flujos de usuario). |
| Despliegue | **Vercel**, con dos proyectos (web y API). El frontend reenvía `/api/*` a la API para que la cookie sea del mismo dominio. |

El diseño sigue el mundo «pegatinas del portátil»: cada asignatura tiene su pegatina de color, y lo que se gana en la clase acaba pegado en tu portátil. Está documentado en [`frontend/DESIGN.md`](frontend/DESIGN.md).

### Probarlo

El seed crea dos clases con datos de demo:
- **2º DAW**, código `DAW226`, tutora `ana@dawhub.dev`, con 20 alumnos y 2 solicitudes pendientes.
- **1º DAW**, código `DAW126`, tutor `luis@dawhub.dev`.

Hay también un admin (`admin@dawhub.dev`) y alumnos como `lucia@dawhub.dev` (2º) o `alba@dawhub.dev` (1º). En local, la contraseña de todos es `dawhub123`. En producción es otra: pídesela al equipo.

## 2. Puesta en marcha en local

Requisitos: Node 22+ (no hace falta Docker).

```bash
git clone https://github.com/JavierCagigal/proy-fullstack.git && cd proy-fullstack
npm install                          # instala los 3 workspaces y genera el cliente de Prisma
cp backend/.env.example backend/.env
npm run db:local                     # Postgres local (prisma dev) en segundo plano
npm run db:migrate                   # crea las tablas
npm run db:seed                      # datos de demo (contraseña de todos: dawhub123)
npm run dev                          # API en :3000 + web en http://localhost:5173
```

Tests:

```bash
npm test                             # unitarios (backend + frontend); los de la API usan la BD local
npx playwright install chromium      # solo la primera vez
npm run test:e2e                     # E2E (arranca la API y la web solos; la BD local tiene que estar en marcha)
```

Si `prisma dev` da otro puerto, cópialo en `DATABASE_URL` y en `DIRECT_URL` del `.env` (con `npx prisma dev ls` lo ves, desde `backend/`).

Los tests de la API y los E2E usan esa BD local y van en serie, porque `prisma dev` se atasca con varias conexiones a la vez. Por eso, contra una BD en `localhost` el backend usa **una sola conexión** (`src/db.ts`). Si aun así algo falla con `ConnectionClosed`, es la BD local y no tu código: reiníciala con `npm run db:local`.

### Despliegue (Supabase + Vercel)

Paso a paso, qué clave va en cada sitio y cómo se conecta todo: [`docs/despliegue.md`](docs/despliegue.md).

## 3. URLs de producción
| Componente | URL |
|---|---|
| Frontend | https://proy-fullstack.vercel.app |
| Backend | https://proy-fullstack-api.vercel.app/api/health |
| Base de datos | Supabase, proyecto `proy-fullstack` (Frankfurt) |

## 4. Proceso de Vibe Coding
- Reglas para la IA: [`AGENTS.md`](AGENTS.md) (también `CLAUDE.md` y `.agent/rules/` para Antigravity)
- Registro de prompts: [`docs/vibe-coding.md`](docs/vibe-coding.md)
