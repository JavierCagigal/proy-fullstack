# Guion de la demo de Commit

> Exposición: **11/12/2026**. Ensayo: **10/12**. Duración prevista: unos 25 minutos (podéis recortarla con la versión corta, al final).
> Si añadimos funcionalidades antes de la exposición, se actualiza este guion en el mismo PR.

## Antes de empezar (el mismo día, 30 minutos antes)

- [ ] Abrir **https://proy-fullstack.vercel.app/api/health**: tiene que responder `{"api":true,"db":true}`. Si tarda o falla, entrad en el panel de Supabase: el proyecto se **pausa** tras 7 días sin uso.
- [ ] **Datos frescos**: el día **10/12**, recargar el seed (las fechas son relativas: «examen en 3 días», «reto que acaba mañana»). Desde el portátil que conecte: `npm run db:seed`, con las variables de Supabase. Si no conecta, por el SQL Editor (`npm run db:seed:sql`, ver `docs/despliegue.md` §9). Las cuentas reales se conservan.
- [ ] **Dos sesiones a la vez**: Chrome normal con **Lucía** (alumna) y una ventana de incógnito (u otro perfil) con **Ana** (profesora y tutora de 2º). El admin, cuando toque, en la de Ana.
- [ ] **Un móvil** con la cámara a mano para el QR, con datos o en la misma wifi.
- [ ] Zoom del navegador al **125 %**, notificaciones del sistema silenciadas y pestañas que sobren cerradas.
- [ ] Un **PDF pequeño** en el escritorio para enviarlo por mensaje.
- [ ] Plan B por si falla internet: la web en local (`npm run db:local`, `npm run db:seed`, `npm run dev`) con las mismas cuentas y la contraseña `dawhub123`.

| Cuenta | Rol | Para qué |
|---|---|---|
| `lucia@dawhub.dev` | Alumna de 2º DAW | Lo que ve un alumno |
| `ana@dawhub.dev` | Profesora, tutora de 2º (y da clase en 1º) | Lo que hace un profesor |
| `admin@dawhub.dev` | Admin | Clases y usuarios |
| `alba@dawhub.dev` | Alumna de 1º DAW | Demostrar que cada clase ve lo suyo |

La contraseña de producción la tenéis vosotros: **no la escribáis en este archivo** (el repo es público).

## 1. Presentación (2 min)

- Qué es: **el sitio de una clase de informática**. No es otro Moodle: además de apuntes y notas tiene hackathons, el GitHub de cada uno, herramientas, skills para agentes de IA y mensajes.
- Cómo está hecho, en una frase: **SPA en TypeScript sin frameworks** con router propio, **API REST en Express**, **PostgreSQL en Supabase** con Prisma y todo desplegado en **Vercel**.
- Y que lo hemos hecho con **vibe coding**: reglas para la IA en `AGENTS.md` y cada tarea apuntada en `docs/vibe-coding.md`.

## 2. Recorrido: «un día en 2º DAW» (8 min)

Se cuenta como una historia, alternando la ventana de Lucía y la de Ana.

1. **Lucía entra** → **Hoy**: sus clases de hoy, con «Ahora» y «Siguiente», el examen que viene y el reto abierto. Abre la **campana**: le ha llegado el aviso de Ana sobre el Examen T2 → lo pulsa y va directo al aviso.
2. **Horario** (la semana) y **Calendario → Mes**: todo lo de diciembre de un vistazo.
3. **Asignatura DWEC**: avisos arriba, temas con apuntes en Markdown y herramientas a la izquierda (descargar VS Code).
4. **Notas**: cada evaluación vale un %, y Lucía ve **cuánto le aporta** cada nota («con el 30 % evaluado llevas…»).
5. **Retos**: el hackathon abierto con su equipo, y el reto ya cerrado con **los votos** y el ganador.
6. **Mensajes**: Lucía escribe a Ana y le adjunta el PDF.
7. **Ana** (otra ventana): le sale el **contador** de mensajes, lo abre y descarga el PDF.
8. **Ana publica un aviso** en DWEC → en la ventana de Lucía, al cambiar de página, la **campana** muestra 1 nuevo.
9. **Ana pone una nota** en el cuaderno (se guarda al salir de la casilla) → Lucía la ve en Notas.
10. **La clase** (Ana): proyectar el **QR** → alguien del público lo escanea con el móvil, se crea una cuenta y **entra directamente** en 2º DAW, sin que Ana acepte nada. Al lado, las solicitudes por código (Rubén y Lola) con «Aceptar».
11. **Admin → Clases**: cada clase con su tutor y sus profesores; un profesor solo crea asignaturas en sus clases.
12. **Privacidad**: el enlace del menú. «No tenemos banner de cookies porque solo usamos las técnicas». En el perfil: **Descargar mis datos** (un JSON) y **Borrar mi cuenta**.
13. Para cerrar: entrar como **Alba** (1º DAW) y enseñar que **no ve nada de 2º**.

## 3. Deep-dives (5 min cada uno)

Repartidos como en `docs/PLAN.md` §9. Rellenad quién es A, B y C.

### A · Login, OAuth con GitHub y permisos
- **Sesión**: JWT con solo el id en una **cookie httpOnly**. El rol se lee de la BD en cada petición, así que un cambio de rol se aplica al momento (`backend/src/auth.ts`).
- **`requireRol()`** en cada ruta. Un alumno aún sin aceptar recibe 403 en todo salvo `/me` y `/clases/unirse`.
- **Cada clase ve lo suyo**: `misClases(u)` y el filtro `enClases(ids)` (`routes/clases.ts`). Lo de otra clase da **404, no 403**, para no revelar que existe.
- **OAuth hecho a mano** (sin Passport): `state` contra CSRF, el `code` se cambia en el servidor, y una cuenta solo se enlaza por **email verificado** (`routes/github.ts`).
- **QR**: la invitación es un secreto distinto del código de clase, porque el código está en el repo público.
- Para enseñar: `curl` a `/api/asignaturas` sin cookie → 401. O con la cuenta de Alba, la URL de una asignatura de 2º → «no existe».

### B · Una SPA sin framework y archivos con URLs firmadas
- **Router propio** sobre la History API (`frontend/src/router.ts`): intercepta los enlaces, `pushState` y guardia de rutas. Enseñad el test que comprueba que **no recarga** la página.
- Cada página es una función que devuelve un `HTMLElement`. `esc()` en todo dato de usuario contra XSS, y el Markdown propio escapa todo y solo permite enlaces http(s).
- **Archivos**: el backend da una **URL firmada** y el navegador sube **directo a Supabase**, sin pasar por Vercel (que corta a 4,5 MB). La descarga comprueba permisos y redirige a un enlace que **caduca en 5 minutos**.
- **Diseño** «pegatinas del portátil»: el color y el troquel de cada asignatura salen de su id, y Tailwind v4 con tokens (`frontend/DESIGN.md`).

### C · Cómo funciona un hackathon (y las notas)
- **Reto → equipos → entrega → votos**: un alumno, un equipo por reto, y un voto por reto (lo garantiza la BD con `UNIQUE`). Nunca a tu propio equipo (lo comprueba la API).
- Los votos **no se ven hasta que cierra** el reto (el profesor sí los ve), para no influir.
- **Notas con %**: la API no deja pasar del 100 % en una asignatura, y la media ponderada es la misma fórmula en el back y en el front.
- **Horario sin choques**: la API impide dos asignaturas a la vez en una clase o un profesor en dos sitios.

## 4. Cierre (2 min)
- **Tests**: unos 60 unitarios y de API (Vitest + Supertest) y 23 E2E (Playwright), en verde antes de cada merge.
- **Flujo**: una rama por cambio, PR a `test` y de `test` a `master` (producción). Más de 30 PRs.
- **Lo que haríamos después**: ver «Ideas» en `docs/PLAN.md`.

## Preguntas que pueden caer

| Pregunta | Respuesta corta |
|---|---|
| ¿Por qué no React? | Lo prohíbe el enunciado. Y así se ve cómo funciona una SPA por dentro: router, renderizado y eventos. |
| ¿Dónde se comprueban los permisos? | **Siempre en el backend.** El frontend solo oculta botones. |
| ¿Cómo guardáis las contraseñas? | Con bcrypt. La sesión es un JWT en una cookie httpOnly, que JavaScript no puede leer. |
| ¿Es en tiempo real? | No: notificaciones y mensajes se refrescan al cambiar de página o cada 8 s en un chat abierto. Para una clase basta, y no necesita más servidor. |
| ¿Y el RGPD? | Política pública, solo cookies técnicas (sin banner, por el art. 22.2 LSSI), y descarga y borrado de datos desde el perfil. |
| ¿Qué pasa si se borra un profesor con asignaturas? | La BD no lo deja (clave foránea), y la API explica que hay que pasarlas antes a otro profesor. |
| ¿Cuánto cuesta? | 0 €: Vercel Hobby y Supabase Free. |

## Versión corta (12 min)
Presentación (1 min) → recorrido con los pasos 1, 4, 6-7, 10 y 13 (5 min) → un deep-dive cada uno de 2 min → cierre (1 min).
