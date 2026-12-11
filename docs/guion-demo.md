# Guion de la demo de Commit

> Exposición: **11/12/2026**. Ensayo: **10/12**. Duración prevista: **unos 60 minutos** (la guía pide entre 50 y 120), en las cuatro partes de su apartado 4: demo en vivo, despliegue en local y tests, stack y arquitectura, y un deep-dive por persona.
> Las diapositivas están en `docs/presentacion/index.html` (se abre sin internet; F para pantalla completa). Entre paréntesis, las diapositivas de cada parte.
> Si añadimos funcionalidades antes de la exposición, se actualiza este guion en el mismo PR.

| Quién | Qué presenta | Diapositivas | Minutos aprox. |
|---|---|---|---|
| **Javier** | Presentación del grupo | 1 | 1 |
| **Miguel** | La idea, las cuatro partes, qué hace cada rol y cómo decide el acceso la BD | 2-7 | 8 |
| **Alejandro** | Demo en directo, con la clase uniéndose por QR | 8 | 12 |
| **Javier** | En local, tests y PWA | 9-12 | 11 |
| **Javier** | Tecnologías, arquitectura, Supabase y Vercel, variables | 13-16 | 8 |
| **Miguel** | Ramas y PRs, CI/CD y seguridad | 17-19 | 5 |
| **Javier** | Cómo usamos la IA y La IA y nosotros | 20-21 | 3 |
| **Alejandro · Javier · Miguel** | Deep-dives: permisos, la IA, hackathon y notas (cada uno, su idea y su código) | 22-27 | 15 |
| **Todos** | Cierre y preguntas | 28 | 2 |

## Antes de empezar (el mismo día, 30 minutos antes)

- [ ] Abrir **https://proy-fullstack.vercel.app/api/health**: tiene que responder `{"api":true,"db":true}`. Si tarda o falla, entrad en el panel de Supabase: el proyecto se **pausa** tras 7 días sin uso.
- [ ] **Datos frescos**: el día **10/12**, recargar el seed (las fechas son relativas: «examen en 3 días», «reto que acaba mañana»). Desde el portátil que conecte: `npm run db:seed`, con las variables de Supabase. Si no conecta, por el SQL Editor (`npm run db:seed:sql`, ver `docs/despliegue.md` §9). Las cuentas reales se conservan.
- [ ] **Dos sesiones a la vez**: Chrome normal con **Lucía** (alumna) y una ventana de incógnito (u otro perfil) con **Ana** (profesora y tutora de 2º). El admin, cuando toque, en la de Ana.
- [ ] **Parte en local, preparada**: en el portátil que proyecta, `npm install` y `npx playwright install chromium` ya hechos (tardan), el `backend/.env` creado y una terminal abierta en el repo con letra grande. Ensayadla el 10/12 con cronómetro: `npm run db:local`, `db:migrate`, `db:seed`, `dev`, y después `npm test` y `npm run test:e2e`.
- [ ] **Un móvil** con la cámara a mano para el QR, con datos o en la misma wifi. Probad antes la web en un **iPhone de verdad** (la barra de abajo solo se ha probado emulada). **Instalad Commit** en ese móvil desde la web de producción: en iPhone, Compartir → «Añadir a pantalla de inicio»; en Android, menú ⋮ → «Instalar aplicación».
- [ ] Cómo **proyectar el móvil**: duplicar pantalla (AirPlay, o el cable en Android). Plan B: en Chrome, DevTools → modo dispositivo → iPhone.
- [ ] Zoom del navegador al **125 %**, notificaciones del sistema silenciadas y pestañas que sobren cerradas.
- [ ] Un **PDF pequeño** en el escritorio para enviarlo por mensaje.
- [ ] Plan B por si falla internet: la web en local (`npm run db:local`, `npm run db:seed`, `npm run dev`) con las mismas cuentas y la contraseña `dawhub123`.
- [ ] **IA**: cada cuenta tiene **10 preguntas al día** (entre el asistente y las asignaturas). En el ensayo, probad con otra cuenta que no sea Lucía. Si la IA del servidor falla, mostrad el **modo local** con Ollama en el portátil (`ollama pull llama3.2` y `OLLAMA_ORIGINS=https://proy-fullstack.vercel.app ollama serve`).
- [ ] **Escribid bien la contraseña**: con 5 fallos en 15 minutos la cuenta queda bloqueada un rato (es el límite contra fuerza bruta).
- [ ] El **móvil** con la app de calendario a mano si vais a enseñar la suscripción (iCal).
- [ ] **La clase por QR** (Alejandro): la wifi del aula funciona en los móviles, y la sesión de **admin** abierta en una ventana aparte. Ensayadlo el 10/12 con dos móviles de verdad (uno con QR y otro con código).
- [ ] **Después de la exposición**: Admin → Clases → borrar la clase creada en directo (sus alumnos se quedan sin clase y no ven nada).

| Cuenta | Rol | Para qué |
|---|---|---|
| `lucia@dawhub.dev` | Alumna de 2º DAW | Lo que ve un alumno |
| `ana@dawhub.dev` | Profesora, tutora de 2º (y da clase en 1º) | Lo que hace un profesor |
| `admin@dawhub.dev` | Admin | Clases y usuarios |
| `alba@dawhub.dev` | Alumna de 1º DAW | Demostrar que cada clase ve lo suyo |

La contraseña de producción la tenéis vosotros: **no la escribáis en este archivo** (el repo es público).

## 1. Presentación (3 min · diapositivas 1-3 · Javier la 1, Miguel la 2 y la 3)

- Qué es: **el sitio de una clase de informática**. No es otro Moodle: además de apuntes y notas tiene hackathons, el GitHub de cada uno, herramientas, skills para agentes de IA y mensajes.
- Cómo está hecho, en una frase: **SPA en TypeScript sin frameworks** con router propio, **API REST en Express**, **PostgreSQL en Supabase** con Prisma y todo desplegado en **Vercel**.
- Y que lo hemos hecho con **vibe coding**: reglas para la IA en `AGENTS.md` y cada tarea apuntada en `docs/vibe-coding.md`.
- La diapositiva 3 cuenta las cuatro partes y lo que dura cada una.

## 2. Parte 1 · Demo en vivo (15 min · diapositivas 4-8 · Miguel y Alejandro)

**Miguel** cuenta con las diapositivas 4-6 qué hace cada rol y, con la 7, cómo deciden el acceso tres columnas de la tabla `Usuario` (`rol`, `claseId` y `aceptado`): la guardia del navegador redirige y la API filtra con `misClases()` (3-4 min). En la 8, **Alejandro** pasa al navegador, y el recorrido se cuenta como una historia, alternando la ventana de Lucía y la de Ana.

### Recorrido: «un día en 2º DAW»

1. **Lucía entra** → **Hoy**: sus clases de hoy, con «Ahora» y «Siguiente», el examen que viene, lo que le queda **por entregar** (la práctica de DIW, que cuenta un 20 %) y el reto abierto. Abre la **campana**: le ha llegado el aviso de Ana sobre el Examen T2 → lo pulsa y va directo al aviso.
2. **El asistente** (en Hoy, «Pregúntale a tu asistente»): Lucía pregunta *«¿Qué exámenes tengo esta semana y cuánto valen?»* → responde con el T2 y su 30 %, y lo que dijo Ana en el aviso. Segunda pregunta: *«¿Qué nota necesito en el T2 para llevar un 5?»* (usa sus notas). Señalad el «Te quedan N preguntas hoy».
3. **Horario** (la semana) y **Calendario → Mes**: todo lo de diciembre de un vistazo, también las tareas que no cuentan para nota; cada entrega lleva a su tarea. Pulsad **«Añadir a tu calendario»**: con el móvil, «Abrir en tu app de calendario» y los exámenes aparecen en el calendario del teléfono (y se actualizan solos).
4. **Asignatura DWEC**: avisos arriba, temas con apuntes en Markdown y herramientas a la izquierda (descargar VS Code).
5. **Notas**: cada evaluación vale un %, y Lucía ve **cuánto le aporta** cada nota («con el 30 % evaluado llevas…»).
6. **Retos**: el hackathon abierto con su equipo, **Los Commits**. Debajo, la **actividad de GitHub** de su repo: los commits hechos durante el reto, el último y quién lo hizo (el repo es el de este proyecto, así que salen nuestros commits de verdad). Después, el reto ya cerrado con **los votos** y el ganador.
7. **Mensajes**: Lucía escribe a Ana y le adjunta el PDF.
8. **Ana** (otra ventana): le sale el **contador** de mensajes, lo abre y descarga el PDF.
9. **Ana publica un aviso** en DWEC → en la ventana de Lucía, al cambiar de página, la **campana** muestra 1 nuevo.
10. **Ana pasa lista**: en Horario, «Pasar lista» en su clase de hoy → marca a Lucía con **retraso** (se guarda al pulsar). En la ventana de Lucía, **Horario → Tu asistencia** lo muestra.
11. **Ana pone una nota** en el cuaderno (se guarda al salir de la casilla) → Lucía la ve en Notas. Y si Ana se equivoca: cambia el número en la casilla, o pulsa el **lápiz** de la columna y corrige el nombre, la fecha o el **%** de la evaluación. Si intenta que pase del 100 %, la API le dice cuánto puede valer como mucho. Con el **bocadillo** de la casilla deja un **comentario** («Repasa los formularios») que Lucía ve junto a su nota. Para acabar, **Exportar CSV**: se abre en Excel con las notas y la media.
12. **Tareas** (en **DIW**): Lucía abre la «Práctica · Landing accesible» (en grupos de hasta 3, vale un 20 %). Ve los grupos: Marta y Carla ya han entregado, y Diego y Sara tienen hueco → **Unirme**, pega el enlace a su repo y **Entregar por el grupo**: sale la pegatina «¡Entregada!». Ana abre la misma tarea: ve las entregas, quién no ha entregado todavía, y al grupo de Lucía le pone un **8** con un comentario → **Calificar**. En la ventana de Lucía, al cambiar de página, la **campana** le avisa: «Tienes un 8 en Diseño de Interfaces Web» → lo pulsa y va a la tarea: la nota del grupo sale ahí y en **Notas**, con su 20 %, y también la tienen Diego y Sara. Para acabar, Ana enseña **«Nueva tarea»** (título, enunciado, archivos, fecha límite, «en grupo» y «cuenta para nota») y dice que, si alguien no llega, amplía el plazo cambiando la fecha.
13. **Una clase nueva, en directo** (ventana del admin): Admin → **Clases** → crear «Exposición Commit» con **Ana** de tutora. Abrirla en **La clase** y proyectar el **QR**.
    - **Toda la clase** lo escanea con el móvil y se crea una cuenta: **entra directamente**, sin que nadie acepte nada. Si alguien ya tenía cuenta, pulsa **«Entra con ella»** en el aviso de arriba y se une igual. Al recargar, la lista de personas se va llenando.
    - **Dos o tres** se unen **con el código** de la clase en vez del QR: quedan **pendientes** y no ven nada hasta que Alejandro pulsa **«Aceptar»** en sus solicitudes. Es el permiso que se cuenta a fondo en el deep-dive de permisos.
    - Mientras se registran (3-4 minutos), seguid con el paso 14 en el móvil que se proyecta.
    - Avisad de que lo que escriban como nombre sale en el proyector.
14. **Commit en el móvil** (proyectando ese móvil o el vuestro): abridlo desde su **icono en la pantalla de inicio**, porque se abre como una app, sin la barra del navegador. Después, la **barra de abajo** con Hoy, Asignaturas, Horario y Mensajes, al alcance del pulgar. **«Más»** abre una hoja con el resto de secciones, el perfil y Salir. «En el ordenador el menú es el rail de la izquierda; en el móvil, lo de cada día va abajo, como en una app».
15. **Admin → Clases**: cada clase con su tutor y sus profesores; un profesor solo crea asignaturas en sus clases.
16. **Privacidad**: el enlace del menú. «No tenemos banner de cookies porque solo usamos las técnicas». En el perfil: **Descargar mis datos** (un JSON) y **Borrar mi cuenta**.
17. Para cerrar: entrar como **Alba** (1º DAW) y enseñar que **no ve nada de 2º**.

## 3. Parte 2 · En local, tests y PWA (11 min · diapositivas 9-12 · Javier)

1. **Arrancarla** (diapositiva 9), en la terminal y en directo: `npm run db:local`, `npm run db:migrate`, `npm run db:seed` y `npm run dev`. Abrir `http://localhost:5173` y entrar con una cuenta de demo (contraseña de local en el README).
2. **Unitarios** (diapositivas 10 y 11): primero, con la 10, qué vigila cada tipo de test (backend, frontend y E2E); luego, con la 11, `npm test`. Señalad que pasan los del backend (60, con los de API contra la BD local) y los del frontend (16).
3. **E2E**: `npm run test:e2e`. Usan la web que ya está arrancada. Tardan unos minutos: lanzadlos y seguid; al acabar la parte 3, volved a la terminal y enseñad el resultado en verde.
4. **PWA** (diapositiva 12), mientras corren los E2E: Commit se instala en el móvil como una app gracias al manifiesto (`manifest.webmanifest`) y a tres etiquetas de `index.html`. Contad por qué no hay service worker (una caché mal hecha serviría una versión vieja el día de la demo) y, si da tiempo, enseñadlo instalado en un móvil. Lo comprueba un E2E de `navegacion.spec.ts`.

## 4. Parte 3 · Stack y arquitectura (15 min · diapositivas 13-21 · Javier y Miguel)

- **Javier** · **Tecnologías** (13) y **arquitectura** (14): qué usamos y por qué, y cómo hablan las seis piezas.
- **Javier** · **Supabase y Vercel** (15) y **variables** (16): cómo se conectan, y que ningún secreto está en el repo.
- **Miguel** · **Ramas y PRs** (17) y **CI/CD** (18): una rama por cambio, PR a `test` y de `test` a `master`; en cada PR, el CI pasa todos los tests con una BD de usar y tirar, y `test` y `master` no dejan mergear sin el check verde. Al entrar en `master`, el CD repite los checks, despliega (API y luego web) y comprueba que producción responde. Enseñad la pestaña Actions con los dos.
- **Miguel** · **Seguridad** (19): Dependabot, CodeQL y push protection.
- **Javier** · **Cómo usamos la IA** (20): los documentos que lee (`AGENTS.md`, `PLAN.md`, `DESIGN.md`, `vibe-coding.md`), las skills (Impeccable, Ponytail y teach) y lo demás: el agente que revisó el diseño, Playwright y Chrome, y que los merges los hacemos nosotros. **La IA y nosotros** (21): cuándo hubo que corregirla y cómo la controlamos.
- Antes de pasar a los deep-dives, volved a la terminal: los E2E en verde.

## 5. Parte 4 · Deep-dives (5 min cada uno · diapositivas 22-27)

Tres temas, uno por persona, en este orden: **Alejandro** (login y permisos), **Javier** (la IA) y **Miguel** (hackathon y notas).

Cada uno tiene dos diapositivas: la idea (22, 24 y 26) y, justo después, **su código y su test** (23, 25 y 27). En la del código, leed solo lo resaltado en amarillo y el comentario de encima; después, si da tiempo, lanzad el test con el comando del recuadro de abajo (`npm test -w backend -- src/…`) y que salga en verde.

### Alejandro · Login, OAuth con GitHub y permisos
- **Sesión**: JWT con solo el id en una **cookie httpOnly**. El rol se lee de la BD en cada petición, así que un cambio de rol se aplica al momento (`backend/src/auth.ts`).
- **`requireRol()`** en cada ruta. Un alumno aún sin aceptar recibe 403 en todo salvo `/me` y `/clases/unirse`.
- **Cada clase ve lo suyo**: `misClases(u)` y el filtro `enClases(ids)` (`routes/clases.ts`). Lo de otra clase da **404, no 403**, para no revelar que existe.
- **OAuth hecho a mano** (sin Passport): `state` contra CSRF, el `code` se cambia en el servidor, y una cuenta solo se enlaza por **email verificado** (`routes/github.ts`).
- **QR**: la invitación es un secreto distinto del código de clase, porque el código está en el repo público.
- **Límite de login**: 5 fallos en 15 minutos por email dan 429. El contador va en la BD (en Vercel cada petición puede ir a una instancia distinta) y cuenta también los emails que no existen, para no revelar cuáles hay.
- Para enseñar: `curl` a `/api/asignaturas` sin cookie → 401. O con la cuenta de Alba, la URL de una asignatura de 2º → «no existe».

### Javier · La IA: en nuestro servidor o en tu ordenador
- **Dos modos** (`backend/src/routes/ia.ts` y `frontend/src/pages/ia.ts`): en el **servidor**, responde Claude **Haiku 5.5** con la clave de la plataforma; en **local**, el navegador pide a Commit el mismo contexto y se lo pasa al **Ollama** del alumno en `localhost:11434`. La conversación no pasa por nuestro servidor ni gasta preguntas.
- **Qué sabe**: en el `system` van tu agenda (horario, exámenes con su %, retos, avisos y, si eres alumno, tus notas y tu asistencia) y los apuntes **publicados** de tus asignaturas. Lo oculto nunca llega; hay un test que lo comprueba.
- **Caché de prompt**: los apuntes van primero, con `cache_control`, y la agenda después, porque cambia cada día. Así las preguntas siguientes reutilizan los apuntes y cuestan menos.
- **Límite**: 10 preguntas al día por persona, contadas en la BD (tabla `UsoIA`). Si falta la clave o se acaban las preguntas, el mensaje propone el modo local.
- **Que no se invente nada**: se le pide que use solo la agenda y los apuntes, que diga si algo no está y que cite el apunte que usa.
- **Para el modo local**: `ollama pull llama3.2` y `OLLAMA_ORIGINS=https://proy-fullstack.vercel.app ollama serve` (sin ese permiso, el navegador no puede hablar con Ollama por CORS). La app detecta los modelos instalados.
- Para enseñar: Lucía pregunta *«¿Qué exámenes tengo esta semana y cuánto valen?»* y *«¿Qué nota necesito en el T2 para llevar un 5?»*; después, el mismo panel en modo local.

### Miguel · Cómo funciona un hackathon (y las notas)
- **Reto → equipos → entrega → votos**: un alumno, un equipo por reto, y un voto por reto (lo garantiza la BD con `UNIQUE`). Nunca a tu propio equipo (lo comprueba la API).
- Los votos **no se ven hasta que cierra** el reto (el profesor sí los ve), para no influir.
- **Notas con %**: la API no deja pasar del 100 % en una asignatura (al editar una evaluación, sin contarse a sí misma), y la media ponderada es la misma fórmula en el back y en el front. Al corregir una nota se conserva su comentario. El CSV se genera en el navegador, con «;» y coma decimal para Excel, y escapa los nombres que empiezan por `=` (inyección CSV). Editar reutiliza el formulario de «Nueva evaluación» y el mismo `PATCH /evaluaciones/:id`.
- **Tareas en grupo**: una entrega por grupo y «un alumno, una entrega por tarea» con `UNIQUE(tarea_id, alumno_id)`, igual que los equipos de los retos. Si la tarea cuenta para nota, crea su evaluación en el cuaderno, y calificar la entrega pone la misma nota a cada miembro (en una transacción). Los otros grupos ven quién está, pero no qué han entregado.
- **Horario sin choques**: la API impide dos asignaturas a la vez en una clase o un profesor en dos sitios.
- **Actividad de GitHub**: la API pública de GitHub, sin token, con 10 minutos de caché. Solo cuenta los commits entre el inicio y el fin del reto. Un repo privado da un aviso, no un error.
- **Pasar lista**: solo se guardan las ausencias. Si no hay fila, el alumno estuvo, así que la tabla no crece con cada presente.

## 6. Cierre y preguntas (2 min · diapositiva 28)
- Las cifras (commits, PRs, tests) y lo que haríamos después (ver «Ideas» en `docs/PLAN.md`). Después, preguntas.

## Preguntas que pueden caer

| Pregunta | Respuesta corta |
|---|---|
| ¿Por qué no React? | Lo prohíbe el enunciado. Y así se ve cómo funciona una SPA por dentro: router, renderizado y eventos. |
| ¿Dónde se comprueban los permisos? | **Siempre en el backend.** El frontend solo oculta botones. |
| ¿Cómo guardáis las contraseñas? | Con bcrypt. La sesión es un JWT en una cookie httpOnly, que JavaScript no puede leer. |
| ¿Cómo sabéis que un cambio no rompe nada? | Cada PR ejecuta todos los tests en GitHub Actions (API, frontend y E2E en un navegador de verdad) y solo se mergea en verde. |
| ¿Cómo llega un cambio a producción? | Merge a `master` → el workflow CD repite los tests, despliega con el CLI de Vercel y comprueba `/api/health`. Si algo falla, no se despliega. |
| ¿Y si un alumno entrega tarde? | No puede: a la hora límite, la API cierra la entrega y los cambios de grupo. Si el profesor quiere darle más tiempo, cambia la fecha de la tarea y se vuelve a abrir. |
| ¿Es en tiempo real? | No: notificaciones y mensajes se refrescan al cambiar de página o cada 8 s en un chat abierto. Para una clase basta, y no necesita más servidor. |
| ¿Y el RGPD? | Política pública, solo cookies técnicas (sin banner, por el art. 22.2 LSSI), y descarga y borrado de datos desde el perfil. |
| ¿Qué pasa si se borra un profesor con asignaturas? | La BD no lo deja (clave foránea), y la API explica que hay que pasarlas antes a otro profesor. |
| ¿Cuánto cuesta? | El alojamiento, 0 €: Vercel Hobby y Supabase Free. La IA, unos 0,1-0,2 céntimos por pregunta con Haiku; con 10 preguntas al día por persona, una clase de 30 gasta como mucho unos 60 céntimos al día. |
| ¿La IA ve mis datos? | Solo los tuyos y solo si usas el modo servidor: tu agenda, tus notas y los apuntes, nunca tu email. Con el modo local no sale nada de tu ordenador. |
| ¿Y si la IA se inventa algo? | Solo le damos los apuntes y la agenda, y le pedimos que diga si algo no está ahí. Aun así, el panel avisa: «La IA puede equivocarse». |

## Si vais justos de tiempo
La guía pide al menos 50 minutos, así que no hay versión corta. Si algo se alarga, recortad el recorrido a los pasos 1, 2, 5, 7-8, 12-14 y 17, pero no las partes 2 y 4: son las que más pesan en la rúbrica.
