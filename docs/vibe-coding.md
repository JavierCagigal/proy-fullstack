# Registro del proceso de Vibe Coding

Cada entrada: fecha, quién, herramienta, prompt clave, resultado y correcciones manuales.
Los ficheros de instrucciones usados son `AGENTS.md` (reglas comunes) y `CLAUDE.md` (lo importa).

---

## 2026-11-27 · Javier · Claude Code · Planteamiento del proyecto

**Prompt (resumen):** pegar el enunciado y pedir que proponga un portal para profesores y alumnos de DAW (apuntes con control de visibilidad, temas, exámenes, notas, vídeos, proyectos, skills, ofertas de trabajo, GitHub de cada alumno), con pros y contras, y que cree el repositorio.

**Resultado:** repo creado, `docs/PLAN.md` (modelo de datos, roles, stack, alcance, reparto y calendario) y `AGENTS.md` con las reglas para la IA.

**Decisiones de la IA que conviene destacar:** unificar apuntes, vídeos, enlaces, proyectos y skills en una sola tabla `recursos`; autenticación propia en lugar de Supabase Auth para que el backend tenga peso; avisar de que Render duerme el backend en el plan gratuito.

---

## 2026-11-27 · Javier · Claude Code · Cerrar decisiones

**Prompt (resumen):** respuesta a las preguntas del plan: 3 roles (admin = desarrolladores, profesor y alumno), enfoque en informática con hackathons y propuestas de proyectos, permitir la subida de archivos, Vercel para el backend, Prisma, GitHub OAuth, repo público y dejar todo el contexto en un .md para Antigravity.

**Resultado:** `docs/PLAN.md` reescrito como fuente de verdad (§11 recoge las decisiones con su motivo), con nuevas tablas `retos`, `equipos`, `votos`, `propuestas` y archivos en `recursos`. Regla de Antigravity en `.agent/rules/proyecto.md`.

**Decisiones de la IA que conviene destacar:**
- Una sola columna `rol` en vez de dos (`rol_principal` + `rol_usuario`), porque dos permiten combinaciones inválidas.
- Archivos en Supabase Storage subidos con URL firmada, porque Vercel limita el cuerpo de las peticiones a 4,5 MB.
- Restricciones `UNIQUE` en la BD para "un equipo por reto" y "un voto por reto".

---

## 2026-11-27 · Javier · Claude Code · Ramas, IA y esqueleto del proyecto

**Prompt (resumen):** renombrar el repo a `proy-fullstack`, usar las ramas `master` y `test` (se sube todo a `test` y a `master` antes de presentar), preguntar si la IA obligaría a cada alumno a usar la suya, empezar el desarrollo y dejar el contexto en un .md para Antigravity.

**Resultado:** repo renombrado; `main` → `master` y `test` como rama por defecto. Esqueleto completo: monorepo (npm workspaces), esquema Prisma + migración + seed, API Express con `/api/health`, SPA con router propio, y tests en Vitest y Playwright en verde. `docs/PLAN.md` §12 recoge el estado actual y el siguiente paso.

**Decisiones de la IA que conviene destacar:**
- `prisma dev` en lugar de Docker para la BD local, porque no hay Docker instalado y así basta un comando sin instalar nada más.
- La IA no la tendrían que pagar los alumnos: si se integra, usa la clave de la plataforma. "Iniciar sesión con tu IA" no existe como OAuth. Queda como decisión del equipo.
- Restricciones compuestas en la BD (`EquipoMiembro`/`Voto` → `(equipoId, retoId)`) para que un alumno no pueda estar en dos equipos del mismo reto.
- Prisma fijado en la 7.10.1, porque la etiqueta `latest` de npm apuntaba a una release candidate de la 8.

---

## 2026-11-27 · Javier · Claude Code · Despliegue y bloque A (auth)

**Prompt (resumen):** "empieza con todo, con el nombre de las ramas y con lo que haga falta; pásame los pasos para Supabase y Vercel, qué tokens copio y dónde, y explícame cómo se conecta cada cosa".

**Resultado:**
- PR `chore/despliegue`: `docs/despliegue.md` (arquitectura, tabla de variables y paso a paso), convención de ramas `feat/` `fix/` `docs/` `chore/`, y arreglo del backend para Vercel.
- Rama `feat/auth`: registro, login, logout, `/api/me`, `requireRol`, admin de usuarios, páginas de login, registro y usuarios, y guardia de rutas en el router. Tests unitarios y E2E.

**Decisiones de la IA que conviene destacar:**
- Antes de escribir la guía, **compiló el backend como lo hace Vercel** (`vercel build` en local) y encontró que en producción habría fallado (`ERR_MODULE_NOT_FOUND`): Vercel no empaqueta el backend y Node ESM exige la extensión en los imports. Solución: imports con `.js` y Prisma generando igual. Nueva regla en `AGENTS.md`.
- `pg` trata `sslmode=require` como "verificar el certificado" y el de Supabase no está en Node: la URL de la app lleva `uselibpqcompat=true&sslmode=require`.
- El JWT solo guarda el id del usuario; el rol se lee de la BD en cada petición, así un cambio de rol se aplica sin volver a iniciar sesión.
- La contraseña del seed sale de `SEED_PASSWORD`: el repo es público y `dawhub123` daría acceso de admin en producción.
- El admin no puede cambiarse su propio rol, para que no se quede la app sin admin.

**Qué hubo que corregir:** dos E2E fallaban de forma intermitente: uno por una carrera entre el logout y la siguiente navegación, y otro porque dos registros en paralelo generaban el mismo email con `Date.now()`. Se corrigieron y se ejecutaron 3 veces seguidas en verde.


---

## 2026-11-27 · Javier · Claude Code (+ skill Impeccable) · Bloque B y diseño de toda la interfaz

**Prompt (resumen):** "sigue con el bloque B, usa las skills de /impeccable para hacer toda la UI de la página web".

**Proceso de diseño (Impeccable):**
1. Entrevista de producto: uso principal en portátil, tono cercano (tuteando) y nombre. La IA propuso cuatro nombres (Forja, Aula.dev, Commit, Localhost) y el equipo eligió **Commit**. Queda en `frontend/PRODUCT.md`.
2. La IA hizo una lista de 7 mundos visuales del entorno del alumno (libro de texto de FP, agenda, separadores, plano de metro, cartel suizo, pegatinas del portátil, grafo de git). La herramienta sorteó cuál construir para no caer en el diseño de siempre y propuso alternativas de un catálogo. En una página de decisión con bocetos HTML, el equipo eligió **"Pegatinas del portátil"**: cada asignatura es una pegatina troquelada con su color.
3. Contrato de dirección en `frontend/.impeccable/surfaces/src-main-ts.md`, detector automático de errores de diseño y revisión final hecha por un agente independiente con capturas a 1440 y 390 px.

**Resultado:** API del bloque B (asignaturas, temas, recursos con visibilidad, archivos con URLs firmadas, panel "Hoy") e interfaz rehecha: login, Hoy, Asignaturas, asignatura con temas y recursos, usuarios y 404.

**Decisiones de la IA que conviene destacar:**
- El color y las siglas de cada asignatura se calculan del id y del nombre (DWEC, DAW…), sin columnas nuevas en la BD.
- La descarga de un archivo oculto responde 404, no 403, para no revelar que existe.
- Markdown propio de ~50 líneas en vez de una librería: primero se escapa todo y solo se permiten enlaces `http(s)`. Tiene tests de XSS.
- El borrado se confirma en dos pasos en el propio botón, sin `confirm()`.
- Cada estado de visibilidad se distingue por la forma y no solo por el color (tachado, borde discontinuo), por accesibilidad.

**Qué hubo que corregir:**
- Al limpiar los nombres de archivo, la tilde se convertía en `_` (`versio_n`); lo cazó un test.
- Dos pegatinas salían grises porque Tailwind v4 no genera las variables de tema que solo se usan en estilos en línea (`@theme static`).
- La cabecera de la asignatura se aplastaba en móvil.
- El botón de borrar en dos pasos no anunciaba la confirmación al lector de pantalla; lo descubrió un E2E.
- La revisión final (un agente independiente, solo con capturas y el contrato) **rechazó las primeras capturas móviles**: la ventana de Chrome no baja de 500 px en macOS, así que "390 px" no era real. Rehechas con Playwright a tamaño exacto, salieron 9 problemas que antes no se veían: scroll horizontal en "Hoy", pegatinas apiladas que empujaban "Lo próximo" fuera de pantalla, "Salir" encima del menú, el discontinuo usado para dos estados distintos, un "0 días" en la cuenta atrás… Se corrigieron en dos rondas hasta el veredicto **ship**.
- Al arreglar las pegatinas en móvil se introdujo un fallo de accesibilidad: un `aria-label` que no empezaba por el texto visible (WCAG 2.5.3). La segunda ronda lo cazó.
- **Lección:** para comprobar el diseño en móvil, capturas con Playwright y `viewport` exacto, nunca redimensionando la ventana del navegador.

---

## 2026-11-28 · Javier · Claude Code · Bloque C (notas, retos, propuestas, ofertas)

**Prompt (resumen):** "sigue con el bloque C".

**Resultado:** calendario, notas (vista del alumno con media ponderada y cuaderno del profesor que guarda al salir de cada casilla), retos/hackathons (equipos, entrega de repo y demo, votos), propuestas y ofertas con aprobación, y borrado de usuarios para el admin. Todo con el mismo sistema de diseño (`frontend/DESIGN.md`), sin inventar estilos nuevos. 25 tests de API y 10 E2E.

**Decisiones de la IA que conviene destacar:**
- Las reglas del hackathon se reparten entre la BD (UNIQUE: un equipo y un voto por reto) y la API (no votarte a ti mismo, solo equipos que han entregado, límite de miembros). Un intento duplicado se convierte en un 409 claro, sin comprobar antes en la aplicación.
- Los votos no se muestran a la clase hasta que cierra el reto, para no influir en la votación.
- Borrar a un profesor con asignaturas da 409 en vez de borrar en cascada su contenido.
- La pegatina "¡Estás dentro!" solo se anima al unirte a un equipo, que es el momento firmado del diseño.

**Qué hubo que corregir:**
- Prisma no admite `retoId` en la creación anidada de un miembro con clave compuesta; se pasó a una transacción.
- `prisma dev` (PGlite) cortaba conexiones con tests en paralelo: se pusieron en serie.
- Tres E2E fallaban por los propios tests: `name: 'Salir'` encontraba también "Salir del equipo"; `selectOption` lanzaba `change` aunque el valor no cambiara, y la app recargaba el cuaderno (arreglado en la app); y una nota igual a la que ya había no disparaba `change` (el test usa ahora un valor distinto en cada ejecución).
- El test de registro creaba un usuario nuevo en cada ejecución y nunca lo borraba. Ahora el admin puede borrar usuarios y el test borra el suyo al final.

---

## 2026-11-28 · Javier · Claude Code · La clase y Skills

**Prompt (resumen):** "sigue con la clase y skills".

**Resultado:** "La clase" con un portátil por persona, en el que las pegatinas son las asignaturas que imparte, sus retos y las tecnologías de sus propuestas. Perfil editable (nombre, GitHub, bio) y Skills por categoría con aprobación del profesor. 29 tests de API y 12 E2E.

**Decisiones de la IA que conviene destacar:**
- La revisión de diseño anterior señaló que "la tapa del portátil" solo salía en el login. Ahora es la identidad de cada perfil, y las pegatinas se ganan con datos reales: nada de logros inventados.
- Las pegatinas libres (tecnologías, retos, categorías) derivan su color, giro y troquel del propio texto: "Node" es siempre la misma pegatina en toda la web.
- Las skills reutilizan la tabla `recursos` (`tipo = skill`, sin tema), como decía el plan, y `visible` hace de "aprobada". No hizo falta migración.
- La clase nunca devuelve emails ni admins, y el nombre de usuario de GitHub se valida con su formato real.
- Los avatares pasan a ser neutros, porque el documentador de diseño avisó de que usaban colores de pegatina.

---

## 2026-11-28 · Javier · Claude Code · Login con GitHub (OAuth2)

**Prompt (resumen):** "sigue con el login de GitHub".

**Resultado:** OAuth2 hecho a mano (unas 80 líneas, sin Passport ni librerías): `state` contra CSRF, intercambio del `code` en el backend, perfil y email verificado. Se reutiliza la misma sesión JWT en cookie, así que el resto de la app no cambia. Botón en login y registro, "Conectar con GitHub" en el perfil y foto de GitHub como avatar.

**Decisiones de la IA que conviene destacar:**
- Una cuenta existente solo se enlaza por email si GitHub dice que es el **principal y verificado**. Si no, cualquiera podría crear un GitHub con tu email y entrar en tu cuenta.
- El callback se construye con `APP_URL` (el dominio del frontend), porque la petición llega reenviada por el rewrite de Vercel y el host del backend no sirve.
- Sin claves no hay botón (`/api/auth/config`), así nadie se encuentra un botón roto en local.
- Los tests simulan GitHub con un `fetch` falso y cubren: `state` falso, cuenta nueva, enlace solo con email verificado, conectar con sesión iniciada y sin claves.

**Qué hubo que corregir:** el botón del registro decía "Entra con GitHub" porque comparaba con el título en vez de con el texto del botón.

---

## 2026-12-03 · Javier · Claude Code · Skills de IA y seed para simular una clase

**Prompt (resumen):** "agrega más usuarios estilo alumnos para ver una simulación, la zona de skills deben ser skills para IA (de skills.sh: las más comunes, impeccable, code-review, las de Matt Pocock…) y más hackathons con fechas más lejanas".

**Resultado:** 20 alumnos, 21 skills reales de skills.sh con su comando de instalación, un reto cerrado con votos y 4 retos próximos.

**Decisiones de la IA que conviene destacar:**
- Antes de meter cada skill se comprobó que su página existe en skills.sh. Esa web devuelve 200 incluso para páginas que no existen, así que se buscó en cada una el comando `npx skills add`.
- El comando de instalación no se guarda en la BD: se deriva del enlace (`instalarSkill()`), y si el enlace no es de skills.sh no se muestra.
- Las categorías cambian (fuera "ia", porque ahora todas lo son) sin migración: son texto validado en la API.

**Qué hubo que corregir:** un E2E contaba exactamente "Alumnos (6)" y se rompió al ampliar el seed. Ahora comprueba el formato y no el número. Las capturas mostraron los retos próximos del más lejano al más cercano y se cambió el orden.

---

## 2026-12-03 · Javier · Claude Code · Varias clases con código de invitación

**Prompt (resumen):** "que al iniciar sesión no entres directamente a una clase, sino que las clases tengan códigos: introduces el código y el tutor te acepta. Ahora hay una única clase… ¿y si hay más?".

**Resultado:** modelo `Clase` (código + tutor), registro con código, pantalla de espera, solicitudes en La clase y todo el contenido filtrado por clase. 39 tests de API (5 nuevos de clases) y 13 E2E.

**Decisiones de la IA que conviene destacar:**
- Antes de hacerlo, la IA avisó del coste (tocar casi todas las rutas a 8 días de la exposición) y ofreció 3 opciones. El equipo eligió la completa.
- El bloqueo del alumno pendiente está en un único sitio: `requireRol()`. Así ninguna ruta se olvida de comprobarlo, y solo `/me` y `/clases/unirse` usan `requireSesion`.
- `misClases(u)` resuelve qué clases ve cada uno (alumno: la suya; profesor: tutor o profesor en ella; admin: todas). Cada ruta solo añade un filtro `enClases(ids)`.
- Lo de otra clase devuelve 404, no 403: un alumno no debe saber ni que existe.
- La migración trae SQL a mano que pasa los datos ya existentes a una primera clase, para que no falle en una BD con datos (las columnas nuevas son NOT NULL).
- Skills, ofertas y propuestas se quedan para todo el centro: compartirlas entre clases es un plus.

**Qué hubo que corregir:**
- Un test esperaba que otro profesor cualquiera viera una asignatura. Con el nuevo modelo solo la ven los profesores de esa clase, y el test pasó a comprobar los dos casos.
- La clase abría por defecto la primera por orden alfabético. Ahora abre la clase de la que eres tutor.
- En un E2E se navegaba antes de que terminara el cierre de sesión (la misma carrera de siempre).

---

## 2026-12-04 · Javier · Claude Code · QR para unirse y Herramientas por asignatura

**Prompt (resumen):** "¿podemos añadir un QR: que el tutor tenga un QR y quien lo escanee entre directamente, sin aceptarlo a mano? Y una zona de Herramientas donde los profesores compartan enlaces o descargas útiles para su asignatura (VS Code, AWS, Ollama, DBeaver)".

**Resultado:** QR con invitación secreta (entra ya aceptado), que se puede proyectar a pantalla completa y cambiar. Página de Herramientas y herramientas dentro de cada asignatura. 41 tests de API y 15 E2E.

**Decisiones de la IA que conviene destacar:**
- El QR **no** lleva el código de clase: el código está en el seed de un repo público, y si diera acceso directo cualquiera entraría. Lleva una invitación aparte (UUID) que el tutor puede cambiar.
- No hay lector de QR propio: la cámara del móvil ya lee QR y abre el enlace (rung "plataforma nativa"). `BarcodeDetector` no existe en Safari de iOS.
- Para dibujar el QR se añadió `uqr` (sin dependencias). Codificar un QR no se hace "en pocas líneas" y el enunciado solo prohíbe frameworks y librerías de componentes.
- La invitación se guarda en `sessionStorage` al abrir el enlace, porque la guardia de rutas manda a crear la cuenta y se perdería la URL.
- "Proyectar el QR" usa la API nativa de pantalla completa (`requestFullscreen`), sin modal propio.
- Herramientas reutiliza la página con formulario de Skills y Ofertas: solo hizo falta que el formulario pudiera no salir (los alumnos no añaden).

**Qué hubo que corregir:** un E2E buscaba el código de clase y lo encontraba dos veces (la pegatina y el pie del QR, que solo se ve al proyectar). Ahora filtra por lo visible.

**Pregunta del equipo:** "en la cuenta de profesora me deja unirme al hackathon". En el código ya estaba restringido (la API da 403 y la interfaz no lo ofrece a profesores). Si a alguien le deja, es que su cuenta es de alumno.

---

## 2026-12-04 · Javier · Claude Code · Plan B para Supabase (SQL Editor)

**Prompt (resumen):** "me da error TLS connection" / "se queda en running seed command y no termina" → "documenta el plan B en despliegue.md".

**Resultado:** dos scripts (`npm run db:migracion:sql` y `npm run db:seed:sql`) que generan SQL para pegarlo en el SQL Editor de Supabase, y la §9 de `docs/despliegue.md` con los pasos. Así se cargaron en producción la migración del QR y las herramientas y los datos de demo.

**Decisiones de la IA que conviene destacar:**
- La IA descartó las causas una a una, con consultas que solo leen: el estado de Supabase, los *Network Bans* y las transacciones abiertas en `pg_stat_activity`. Después cambió de vía en lugar de seguir reintentando.
- El SQL de la migración inserta su registro en `_prisma_migrations` con el SHA-256 del archivo. Antes se comprobó que coincide con el que guarda Prisma, para que un `migrate deploy` posterior no la repita.
- El SQL del seed se probó entero contra la BD local (carga, login con la contraseña y secuencias de ids) y con los E2E en verde, antes de pegarlo en producción.
- La contraseña de demo no pasa por la IA: el SQL lleva un hueco y la cifra Supabase con `extensions.crypt` (bcrypt, el formato del backend).

**Qué hubo que corregir:** un primer intento de poner un tiempo máximo de conexión en la URL no servía: `pg` ignora `connect_timeout` en la cadena de conexión, así que se quitó. La prueba del SQL partía mal las sentencias (un apunte tenía `;` y un salto de línea dentro), así que ahora cada sentencia va en una línea, con los saltos escapados (`E'…\n…'`).

---

## 2026-12-04 · Javier · Claude Code · Notas con porcentaje

**Prompt (resumen):** "en las notas, ¿el peso qué simboliza? Es mejor poner % y así los alumnos saben exactamente de dónde sale su nota final".

**Resultado:** cada evaluación vale un % de la nota final. El alumno ve lo que vale, su nota, los puntos que le aporta y el total. El profesor ve cuánto ha repartido. 41 tests de API y 15 E2E.

**Decisiones de la IA que conviene destacar:**
- La IA explicó que el peso era **relativo** (un ×2 cuenta el doble que un ×1). Con porcentajes la media ponderada es la misma fórmula, así que solo cambiaron las reglas y la interfaz, y no hizo falta migración.
- La regla «entre todas, como mucho 100 %» va en la API (al crear y al editar, sin contar la propia evaluación), no solo en el formulario.
- Con la nota a medias, el número principal sigue siendo la media de lo evaluado, y debajo se explica: «con el 30 % evaluado llevas 0,9 de 3 puntos». Así un 3 en el primer examen no aparece como un 0,9 de nota.
- Para producción se dio un `UPDATE` que pone los porcentajes en el SQL Editor, en lugar de recargar el seed, que borra todas las cuentas (le pasó a Javier con su cuenta de GitHub).

**Qué hubo que corregir:** en una asignatura sin ninguna nota, el total ponía «0 de 10», que parece un cero de verdad. Ahora pone «—».

---

## 2026-12-04 · Javier · Claude Code · El seed respeta las cuentas reales y calendario por meses

**Prompt (resumen):** "haz que el seed no borre las cuentas reales; y en el calendario, que está bien así, añade un botón para verlo en modo mensual, más visual, para ver rápido qué tienes en el mes o los próximos meses".

**Resultado:** el seed solo borra los usuarios `@dawhub.dev`, y las cuentas reales vuelven a su clase. Botón Lista / Mes con una cuadrícula mensual. 41 tests de API y 16 E2E (uno nuevo del calendario).

**Decisiones de la IA que conviene destacar:**
- Cuenta real = la que no es `@dawhub.dev`. Antes de borrar, se apunta en qué clase estaba (por nombre) y después se la devuelve a la clase nueva que se llama igual, con su `aceptado`.
- En el SQL del plan B se cambió `TRUNCATE … CASCADE` por `DELETE`: el TRUNCATE en cascada habría vaciado también la tabla de usuarios, porque apunta a las clases.
- Se probó con dos cuentas «reales» de prueba, por los dos caminos (seed y SQL): conservaron rol, GitHub y clase.
- El calendario mensual reutiliza los datos que ya cargaba la página. La vista va en la URL (`?vista=mes&mes=2026-12`) y se recuerda en `localStorage`. En el móvil, una cuadrícula de 7 columnas con texto no se lee, así que solo marca los días con puntos y debajo pone la lista del mes.

**Qué hubo que corregir:** el calendario hace dos peticiones a la vez y `prisma dev` (la BD local) cerraba la conexión. En lugar de quitar el paralelismo de la página, el backend usa una sola conexión cuando la BD está en `localhost`. Con eso desaparecieron también los `ConnectionClosed` que salían de vez en cuando en los tests.

---

## 2026-12-04 · Javier · Claude Code · README: descripción y características

**Prompt (resumen):** "haz el README sección 1".

**Resultado:** la sección 1 del README explica qué es Commit, qué puede hacer cada rol, todas las funcionalidades, cómo está hecho (stack) y cómo probarlo con los datos de demo.

**Decisiones de la IA que conviene destacar:** la sección se escribió para quien evalúa el proyecto. Cada funcionalidad cuenta lo que hace hoy el código (por ejemplo, las propuestas se aprueban o se descartan, pero no se convierten en reto) y no lo que decía el plan inicial. La contraseña de demo de producción no aparece, porque el repo es público.

---

## 2026-12-05 · Javier · Claude Code · Horario, Hoy rediseñado, clases desde admin y La clase en lista

**Prompt (resumen):** "en Hoy, con una cuenta de profesor me salen todas las asignaturas: deberían salir las clases que tienes hoy. Hagamos un horario (el alumno ve el de su clase, hoy y la semana; el profesor, el suyo). Los profesores no podrán crear clases: solo el admin, que asigna los profesores a cada clase. Mejoremos Hoy, que es poco intuitiva. En La clase, profesores y alumnos en vertical, y para ver a qué está apuntado cada uno, que haya que pulsar su nombre".

**Resultado:** modelos `Sesion` y `ClaseProfesor` (migración con relleno), página Horario, Hoy centrada en «tus clases de hoy», página de admin Clases y La clase en listas. 42 tests de API y 18 E2E (2 nuevos).

**Decisiones de la IA que conviene destacar:**
- Las horas se guardan como texto `"08:30"`: se ordenan bien, se comparan como texto y no dependen de la zona horaria (una clase de las 08:30 lo es siempre).
- La API impide los choques de horario (misma clase o mismo profesor a la misma hora) y explica con qué choca.
- La migración rellena `ClaseProfesor` con lo que ya había (tutores y quien daba alguna asignatura), para no dejar a nadie fuera de sus clases.
- El horario del seed está cuadrado a mano para que Ana y Luis, que dan clase en las dos clases, nunca estén en dos sitios a la vez.
- «Hoy» y «Horario» comparten la misma pieza (`clasesDeHoy`): la clase de ahora y la siguiente se marcan igual en las dos páginas.

**Qué hubo que corregir:**
- Dos tests de API asumían que cualquier profesor podía crear clases o ver una clase en la que no está. El helper de tests ahora asigna los profesores a la clase del test, salvo `{ fuera: true }`.
- Un E2E encontraba DWEC dos veces porque en Hoy salen las dos horas del jueves: ahora espera al título de la página de asignaturas.
- Otro E2E buscaba el desplegable «Tutor» por su etiqueta, y el texto de la etiqueta incluye las opciones: ahora lo busca por su rol.

---

## 2026-12-05 · Javier · Claude Code · La página no se queda colgada si falla la API

**Prompt (resumen):** "no me deja entrar al horario, se me quedó pillado".

**Resultado:** al revisar con su sesión en Chrome, `/api/horario` y `/api/clase` daban 500: en Supabase no se había aplicado la migración de las tablas nuevas, y el SQL del seed, al ir en una transacción, tampoco se había cargado. Además, el router ahora muestra un aviso cuando una página no carga, en vez de dejar la anterior a medias (con test).

**Decisiones de la IA que conviene destacar:** primero se diagnosticó qué respondía cada ruta con la sesión real (desde la consola del navegador, solo con peticiones de lectura). Las rutas que fallaban eran justo las que usan las tablas nuevas, y eso señalaba la migración, no el código. El arreglo del router es genérico: vale para cualquier página que falle, no solo para el horario.

---

## 2026-12-05 · Javier · Claude Code · Avisos por asignatura y campana de notificaciones

**Prompt (resumen):** "quita lo de API y BD de abajo, que no es relevante para el usuario; añade un botón arriba de notificaciones con las cosas nuevas que van añadiendo los profesores; y en cada asignatura un chat donde el profesor escriba notas para los alumnos, como «recordad que tenemos examen el día 22»".

**Resultado:** tablón de avisos en cada asignatura (solo escribe el profesor, decidido con el equipo), campana con las novedades de tus clases y fuera el indicador de salud. 43 tests de API, 14 de frontend y 19 E2E.

**Decisiones de la IA que conviene destacar:**
- Antes de construir el «chat», la IA preguntó quién podía escribir. Con el ejemplo del enunciado encajaba un tablón del profesor, que además no necesita moderación, y así se hizo.
- Las notificaciones no tienen tabla propia: se calculan de lo que ya existe, con una sola fecha por usuario («visto hasta»). Sin tablas que sincronizar ni trabajos en segundo plano.
- No hay tiempo real (estaba fuera del alcance del plan): la campana se refresca al cambiar de página.
- Para que la demo parezca real, el contenido del seed se fecha hace 40 días, salvo unas pocas novedades. Si no, la campana se llenaba de las 15 herramientas «recién creadas».

**Qué hubo que corregir:**
- El E2E destapó un fallo antiguo del router: al navegar perdía el `#ancla`, y «ir al aviso» o «ir al recurso» no llevaban a su sitio. Ahora tiene un test, que falla con la versión antigua.
- El texto del aviso salía en la notificación con el Markdown en bruto (`**Examen**`): ahora va limpio (`sinMarkdown`, con test).

---

## 2026-12-05 · Javier · Claude Code · Mensajes privados

**Prompt (resumen):** "pon que puedas crear un chat privado con cualquiera de tu clase, profesor o alumno, y le puedas pasar archivos o texto".

**Resultado:** página Mensajes con conversaciones, texto y archivos, marca de leído, contador en el menú y botón «Enviar mensaje» en cada perfil. 44 tests de API y 21 E2E.

**Decisiones de la IA que conviene destacar:**
- Una sola tabla `Mensaje` (de, para), sin tabla de conversaciones: una conversación es el par de personas. Es lo más simple para chats de dos.
- «De tu clase» se comprueba en la API con las mismas reglas que el resto (`misClases`): alumnos aceptados y profesores asignados. A alguien de otra clase no se le puede escribir ni ver su conversación.
- Los archivos van como los de los recursos: URL firmada, el navegador sube directo a Supabase y la descarga solo la ven los dos de la conversación.
- Sin WebSockets: la conversación abierta se refresca cada 8 s y solo si la pestaña está a la vista. Es suficiente para una clase y no necesita más servidor.
- Se avisó de que, sin Storage en producción, los archivos no funcionan: la API responde con un mensaje claro (503) en vez de un 500.

**Qué hubo que corregir:** un E2E del admin se colgaba. Con «Mensajes», el menú del admin ya no cabía en 720 px de alto y «Usuarios» quedaba tapado por el pie. Ahora la lista del menú hace scroll.

---

## 2026-12-05 · Javier · Claude Code · Privacidad, cookies y derechos RGPD

**Prompt (resumen):** "¿deberíamos añadir políticas de privacidad y cookies, o temas de compliance?" → "haz lo de privacidad".

**Resultado:** página pública /privacidad (política y cookies), descarga de tus datos en JSON y borrado de tu cuenta desde el perfil. 46 tests de API y 23 E2E.

**Decisiones de la IA que conviene destacar:**
- **Sin banner de cookies**, y justificado: Commit solo usa cookies técnicas (sesión y el `state` del OAuth), exentas de consentimiento por el art. 22.2 de la LSSI. Se informa en la política con una tabla de cada cookie y cada valor de almacenamiento local.
- Los derechos se pueden ejercer **solos**, sin pedírselo a nadie: acceso y portabilidad (JSON) y supresión. La IA aclaró que no es asesoramiento legal, y la política dice que, si un centro usara Commit, el responsable sería el centro.
- El borrado no deja nada roto: quien tiene a su nombre cosas que usan otros (clases, asignaturas o retos) recibe un 409 con la explicación, y el último admin no se puede borrar. También se borran de Storage los archivos de sus conversaciones.

**Qué hubo que corregir:** el título de la página salía diminuto, porque el estilo `prosa` no da formato a los `h1`. Y en un E2E, «Cookies» también encajaba con «Privacidad y cookies».

---

## 2026-12-03 · Javier · Claude Code · IA: «Pregúntale a los apuntes» (servidor + local)

**Prompt (resumen):** "empieza con la IA A + B" (A: con nuestra clave en el servidor; B: con el Ollama local del alumno).

**Resultado:** un panel en cada asignatura que responde usando solo los apuntes publicados, con dos modos, servidor (Claude) y local (Ollama). 48 tests de API y 2 E2E nuevos (Ollama simulado en el navegador).

**Decisiones de la IA que conviene destacar:**
- **Un solo contexto para los dos modos**: el backend arma las instrucciones y los apuntes publicados (`contexto()`). En modo servidor los manda a Claude; en modo local se los da al navegador, que habla directamente con `localhost:11434`. Así la regla «lo oculto nunca llega a la IA» está en un único sitio y tiene test.
- Modo servidor con el SDK oficial, `claude-opus-5-5` a esfuerzo bajo, **caché de prompt** sobre los apuntes (son los mismos en cada pregunta de la asignatura) y fallback del servidor si el modelo rechaza la pregunta. Además, un límite de 20 preguntas al día por usuario, guardado en la BD porque en Vercel cada petición puede ir a una instancia distinta.
- Sin la clave, el modo servidor aparece desactivado y la web sigue funcionando: la clave la pone el equipo en Vercel.
- «Conectar tu ChatGPT o tu Claude» no es posible: no hay un login que deje a una web usar la suscripción del usuario. Por eso la opción local.
- La política de privacidad se actualizó a la vez: Anthropic como encargado, solo en el modo servidor.

**Qué hubo que corregir:** el formulario del panel de la IA está dentro de la página de la asignatura, y su envío también llegaba al manejador de los formularios de la página, que fallaba al buscar un `[data-error]`. Ahora ese manejador solo atiende formularios con `data-form`.

---

## 2026-12-03 · Javier · Claude Code · Calendario en el móvil (iCal)

**Prompt (resumen):** "haz también la 1" (exportar el horario y el calendario al móvil).

**Resultado:** un enlace de suscripción iCal por usuario, con exámenes, retos y el horario semanal, para Google Calendar, el iPhone u Outlook. 51 tests de API y 1 E2E nuevo.

**Decisiones de la IA que conviene destacar:**
- **Enlace con secreto** (como hacen Google y Outlook): las apps de calendario no mandan cookies. Se puede cambiar, y el viejo deja de funcionar.
- **Sin librería**: iCalendar es texto con cuatro reglas (escapar `\ ; ,`, CRLF, plegar líneas a 75 octetos y la zona horaria). Va en `src/ical.ts`, con un test de cada regla, incluido el plegado con tildes (octetos, no caracteres).
- **El horario como evento semanal** (`RRULE:FREQ=WEEKLY` con `TZID=Europe/Madrid`): una clase de las 08:30 sigue siendo a las 08:30 después del cambio de hora.
- Se reutilizan las mismas reglas de «qué ve cada uno» que en el Calendario y el Horario.

---

## 2026-12-03 · Javier · Claude Code · Actividad de GitHub en los retos

**Prompt (resumen):** "haz también la 2" (actividad de GitHub de cada equipo durante el hackathon).

**Resultado:** bajo cada equipo con un repo de GitHub aparecen sus commits durante el reto, el último y los autores. 52 tests de API y 1 E2E.

**Decisiones de la IA que conviene destacar:**
- Solo cuentan los commits **entre el inicio y el fin del reto** (`since`/`until` de la API de GitHub): es lo que interesa para juzgar un hackathon.
- Sin token de GitHub (60 peticiones por hora por IP), con una caché de 10 minutos en memoria. Está marcado con `ponytail:` con su techo: si se queda corto, se añade un token.
- Un repo privado o GitHub caído dan un aviso en la línea del equipo, nunca un error en la página.
- El E2E usa GitHub de verdad (el repo de este proyecto) y acepta las dos salidas, actividad o aviso, para no fallar si GitHub no responde.

---

## 2026-12-03 · Javier · Claude Code · Pasar lista

**Prompt (resumen):** "haz también la 3" (pasar lista con el horario).

**Resultado:** página Pasar lista, accesible desde Horario y Hoy, y «Tu asistencia» para el alumno. 53 tests de API y 1 E2E nuevo.

**Decisiones de la IA que conviene destacar:**
- Solo se guardan las ausencias (falta, retraso o justificada). Si no hay fila, el alumno estuvo: la tabla no crece con cada alumno presente.
- La clave es (hora de clase, alumno, día) y la fecha va como texto `AAAA-MM-DD`: un día de clase es un día del calendario, sin horas ni zonas.
- La API valida que la fecha cae en el día de la semana de esa clase (un lunes para una clase de los lunes).
- «Pasar lista» lleva a la última vez que tocó esa clase. Desde ahí se navega por semanas para corregir una pasada.

---

## 2026-12-03 · Javier · Claude Code · Límite de intentos de login

**Prompt (resumen):** "haz también la 4" (limitar intentos de login contra fuerza bruta).

**Resultado:** con 5 fallos en 15 minutos para un mismo email, el login da 429. 54 tests de API.

**Decisiones de la IA que conviene destacar:**
- El contador va en la BD (`IntentoLogin`) y no en memoria: en Vercel cada petición puede ir a una instancia distinta, y un contador en memoria no serviría.
- Por email, también si no existe: el bloqueo no revela qué cuentas hay.
- El techo está marcado con `ponytail:`: no frena a quien prueba una contraseña en muchas cuentas. Para eso habría que limitar también por IP.
- La política de privacidad dice qué se guarda (email y hora del intento fallido) y cuánto tiempo (un día).

---

## 2026-12-03 · Javier · Claude Code · Asistente general con Haiku

**Prompt (resumen):** "¿hacemos que la IA esté fuera y no por asignaturas? Así le puedes preguntar por tus próximos exámenes. ¿O se disparan los costes?" Elegimos Haiku 5.5 y mantener también el panel de cada asignatura.

**Resultado:** «Pregúntale a tu asistente» en Hoy (`POST /api/ia`), con tu horario, exámenes con su %, retos, avisos, apuntes y, si eres alumno, tus notas y tu asistencia. Los dos paneles pasan a Haiku y comparten un límite de 10 preguntas al día. 1 test de API y 1 E2E nuevos.

**Decisiones de la IA que conviene destacar:**
- El coste lo marcan sobre todo los apuntes. Van en un primer bloque del `system` con caché, y la agenda, que cambia cada día, en un segundo bloque sin caché, para no romper la caché de los apuntes.
- Con Haiku y esfuerzo bajo, una pregunta cuesta unos 0,1-0,2 céntimos: los 7 € de saldo dan para miles.
- Haiku no admite el fallback del servidor que usábamos con Opus. Se quitó la beta y se comprueba `stop_reason: refusal` a mano.
- El asistente no recibe el email ni las notas de otros: solo los datos de quien pregunta.

**Qué hubo que corregir:** las entradas del 03/12 se habían fechado el 06/12 por error.

---

## 2026-12-04 · Javier · Claude Code · Guion de la demo con lo último

**Prompt (resumen):** "sí, actualiza el guion de la demo" (con el asistente, pasar lista, iCal y GitHub en los retos).

**Resultado:** `docs/guion-demo.md` con 15 pasos en el recorrido (asistente, suscripción al calendario, actividad de GitHub y pasar lista), puntos nuevos en los deep-dives B y C, el límite de login en el A, preguntas sobre el coste y la privacidad de la IA y una lista de comprobación previa más completa.

**Decisiones de la IA que conviene destacar:**
- Se avisa del límite de 10 preguntas al día y de no gastarlas con Lucía en el ensayo, y del bloqueo tras 5 contraseñas mal escritas: son las dos cosas que pueden romper la demo en directo.
- Si falla la IA del servidor, el plan B es el modo local con Ollama.

---

## 2026-12-04 · Javier · Claude Code · El QR con una cuenta que ya existe

**Prompt (resumen):** "dice que le falló al escanear el QR, que no le dejó entrar. ¿Escanear el QR te lleva a iniciar sesión?"

**Resultado:** reproducido en un iPhone emulado. El QR lleva a «Crea tu cuenta». Quien ya tenía cuenta recibía «Ese email ya está registrado», y el enlace para entrar quedaba al final de la página. Ahora el aviso del QR va arriba, con «¿Ya tienes cuenta? Entra con ella», el login avisa de que al entrar te unes a la clase, y el error de email repetido dice que entres. 1 E2E nuevo en móvil.

**Decisiones de la IA que conviene destacar:**
- No hacía falta tocar la lógica: la invitación ya se guardaba en `sessionStorage` y se usaba al entrar. Faltaba que la interfaz lo contara.
- El QR sigue llevando a crear cuenta, porque es lo que necesita la mayoría la primera vez.

---

## 2026-12-04 · Javier · Claude Code · Menú del móvil con barra inferior

**Prompt (resumen):** "haz el menú del móvil… ¿sería buena idea que estuviese en una toolbar abajo?"

**Resultado:** en el móvil, una barra fija abajo con Hoy, Asignaturas, Horario, Mensajes y «Más». «Más» abre una hoja inferior con el resto de secciones, el perfil, Privacidad y Salir. Arriba queda una cabecera fija con la marca y la campana. El escritorio no cambia. 1 E2E nuevo en iPhone 13.

**Decisiones de la IA que conviene destacar:**
- Antes, el menú era una fila con scroll horizontal (solo se veían 2 de 12 secciones) y el perfil y Privacidad no se podían abrir desde el móvil.
- La hoja es un `<dialog>` nativo con `showModal()`: trae gratis el foco atrapado, cerrar con Escape y el fondo oscuro, sin librerías.
- `viewport-fit=cover` y `env(safe-area-inset-bottom)` para que la barra no quede debajo de la raya del iPhone.
- «Más» se marca como activo cuando la página actual está dentro de la hoja.

---

## 2026-12-04 · Javier · Claude Code · El menú del móvil en el guion

**Prompt (resumen):** "añádelo al guion de la demo".

**Resultado:** paso 13 nuevo, «Commit en el móvil», justo después del QR (aprovecha el móvil del público), con la barra de abajo y la hoja «Más». También: qué hacer en el QR si ya tienes cuenta, cómo proyectar el móvil, el menú en el deep-dive B y las cifras de tests al día.

**Qué hubo que corregir:** la actualización anterior del guion dejó dos pasos 3 y ningún paso 5. Se renumeró y se ajustó la versión corta.

---

## 2026-12-04 · Javier · Claude Code · Editar evaluaciones en el cuaderno

**Prompt (resumen):** "hay que agregar que en la zona de notas del profesor pueda editar un examen para cambiar el nombre, el porcentaje o las notas de algún alumno, por si se equivocó".

**Resultado:** botón de editar (lápiz) junto al de borrar en cada columna del cuaderno. Rellena el formulario de abajo con los datos de la evaluación («Editar «…»», «Guardar cambios», «Cancelar»). Las notas ya se podían corregir cambiando la casilla: ahora el texto de ayuda lo dice. Ampliados el test de la API y 1 E2E nuevo.

**Decisiones de la IA que conviene destacar:**
- El backend ya tenía `PATCH /evaluaciones/:id`, con la comprobación de no pasar del 100 % sin contarse a sí misma. Solo faltaba la interfaz.
- Se reutiliza el formulario de «Nueva evaluación» en lugar de crear otro o un modal. Al editar, el máximo del % es lo que queda libre más lo que ya valía esa evaluación.
- El E2E crea su propia evaluación en una asignatura sin evaluaciones y la borra al final, para no tocar los datos que usan otros tests.

---

## 2026-12-04 · Javier · Claude Code · Editar evaluaciones en el guion

**Prompt (resumen):** "añádelo al guion de la demo".

**Resultado:** el paso 11 enseña cómo corregir una nota y editar una evaluación con el lápiz (y el límite del 100 %). El deep-dive C lo explica, y las cifras de tests están al día (32 E2E).

---

## 2026-12-04 · Javier · Claude Code · Tests en GitHub Actions

**Prompt (resumen):** "haz las 3 que me dijiste" (esta es la primera: que los tests se ejecuten solos en cada PR).

**Resultado:** `.github/workflows/tests.yml`. En cada PR y en cada push a `test` y `master` se monta un PostgreSQL 17, se aplican las migraciones y el seed y se lanzan `npm test` y `npm run test:e2e`. Si falla, se guarda el informe de Playwright.

**Decisiones de la IA que conviene destacar:**
- La misma BD y el mismo seed que en local. No hay una configuración aparte para CI, salvo las variables de entorno del workflow.
- Sin secretos: ni Storage ni GitHub ni Anthropic hacen falta para los tests (la IA va con mocks y lo demás se salta sin clave).

**Qué hubo que corregir:** en la primera ejecución falló un E2E que en local pasaba. Rellenaba el formulario antes de que el cuaderno se repintara al cambiar de asignatura, y en el runner de GitHub, más lento, se notaba. Ahora espera a ver el título de la asignatura. En la segunda ejecución, el test del calendario encontró dos enlaces «Calendario»: el del menú y otro que sale en Hoy según la hora del día. Los 20 clics de menú de los E2E se acotan ahora al menú principal. Para ver estos fallos en el propio PR, en CI se usa el reporter `github` de Playwright.

---

## 2026-12-04 · Javier · Claude Code · Comentarios en las notas y exportar a CSV

**Prompt (resumen):** "haz las 3 que me dijiste" (tests en GitHub, PWA y comentario en las notas con exportación a CSV).

**Resultado:** en el cuaderno, junto a cada nota hay un botón de comentario (en amarillo si ya tiene uno) que abre un diálogo. El alumno ya veía el comentario en sus notas. Botón «Exportar CSV» con el cuaderno entero y la media. 2 tests unitarios del CSV, test de API ampliado y E2E ampliado.

**Decisiones de la IA que conviene destacar:**
- Había un fallo escondido: al corregir una nota, la API borraba el comentario que tenía. Ahora el comentario solo cambia si viene en la petición.
- El CSV se genera en el navegador con los datos que ya tiene el cuaderno: no hace falta otra ruta en la API. Usa «;» y coma decimal, como lo espera Excel en español, y el BOM para las tildes.
- Un nombre de alumno que empieza por `=`, `+`, `-` o `@` se escapa con `'`, para que Excel no lo ejecute como fórmula (inyección CSV).

**Qué hubo que corregir:** el nombre del archivo salía como «disen-o» porque las tildes no se quitaban antes de cambiar los caracteres raros por guiones. Lo detectó el E2E.

---

## 2026-12-04 · Javier · Claude Code · Instalable en el móvil (PWA)

**Prompt (resumen):** "haz las 3 que me dijiste" (esta es la segunda: que Commit se pueda instalar como app).

**Resultado:** `manifest.webmanifest` (nombre, modo `standalone`, colores de la marca) e iconos de 192 y 512 px y el de iPhone (180 px). En el móvil, «Añadir a pantalla de inicio» abre Commit como una app, sin la barra del navegador. 1 E2E que comprueba el manifiesto y que los iconos existen.

**Decisiones de la IA que conviene destacar:**
- Los iconos son la pegatina «c» de la marca sobre grafito. Se dibujan con Playwright a partir de HTML y la fuente del proyecto, sin programas de diseño, y quedan dentro de la zona segura para que Android pueda recortarlos (maskable).
- Sin service worker: Chrome ya no lo exige para instalar, y una caché sin cuidado podría servir una versión vieja justo el día de la demo. Si algún día se quiere que funcione sin conexión, se añade.
- Barra de estado `black` en iPhone: el contenido empieza debajo y no hay que tocar el diseño.

---

## 2026-12-04 · Javier · Claude Code · CI y CD separados

**Prompt (resumen):** "en workflows no está CI y CD… deberíamos dejar uno llamado CI que salte al hacer PR, que pase unos checks de validate… y por otro lado al mergear el CD, también con checks". Elegimos que el CD despliegue él mismo, con un token de Vercel.

**Resultado:** `ci.yml` (jobs `validate` y `tests`, en cada PR) y `cd.yml` (al entrar en `master`: reutiliza el CI, despliega la API y la web con el CLI de Vercel y comprueba producción). El despliegue automático de Vercel en `master` queda desactivado. La protección de rama exige `validate` y `tests`. Documentado en `docs/despliegue.md` §10.

**Decisiones de la IA que conviene destacar:**
- El CD reutiliza el CI (`workflow_call`) en lugar de copiarlo: los checks son los mismos en los dos.
- `vercel deploy --prod` desde la raíz del repo: Vercel construye con su configuración de siempre (Root Directory y variables de entorno del proyecto). Así no hay que copiar secretos de la app a GitHub, solo el token de despliegue.
- Primero la API y después la web, porque la web reenvía `/api/*` a la API.
- El token lo crea el dueño de la cuenta de Vercel y lo guarda como secreto en GitHub. La IA no crea credenciales. Los IDs de proyecto van a la vista en el workflow porque no son secretos.

---

## 2026-12-05 · Javier · Claude Code · Tareas con entrega, en grupo y con nota

**Prompt (resumen):** "agregar en cada asignatura que el profesor cree tareas con fecha de entrega que se pueda modificar: título, descripción, archivos adjuntos, fecha límite y un espacio para que el alumno entregue. Se sincroniza con las notas: el profesor la califica en la propia tarea y se ve en el cuaderno; marca si cuenta para nota con su %. Si quiere, en grupos de X personas: los alumnos se unen desde la plataforma, suben una sola entrega o enlace y la nota es la misma para el grupo".

**Resultado:** tablas `Tarea`, `TareaArchivo`, `Entrega` y `EntregaMiembro` (migración `20261209100000_tareas`), API en `backend/src/routes/tareas.ts`, panel «Tareas» en cada asignatura y página `/asignaturas/:id/tareas/:tarea` (`frontend/src/pages/tareas.ts`). Seed con una práctica en grupo y unos ejercicios cerrados, y el volcado a SQL del plan B las incluye. 4 tests de API y 1 E2E con el flujo completo. Guion de la demo: paso 12.

**Decisiones de la IA que conviene destacar:**
- **Sincronizar sin duplicar**: la tarea que cuenta para nota crea una evaluación normal del cuaderno (`Tarea.evaluacionId`). Las notas siguen en la tabla `Nota` de siempre, así que el cuaderno, la media, el CSV, el asistente y «Mis notas» funcionan sin tocarlos. Calificar una entrega escribe la misma nota a cada miembro, en una transacción.
- **Un grupo es una entrega**: formar grupo crea una entrega vacía (sin `entregadoEn`) a la que se unen los demás. Una tarea individual es un grupo de uno. Así hay un solo camino para entregar, y la BD garantiza «un alumno, una entrega por tarea» con `UNIQUE(tareaId, alumnoId)`, el mismo truco que los equipos de los retos.
- **Fecha límite estricta**: pasada la hora, la API no deja entregar. Para dar más tiempo, el profesor cambia la fecha, que era lo que se pedía con "que se pueda modificar".
- **Privacidad entre grupos**: un alumno ve quién está en cada grupo (para unirse), pero no el enlace ni el archivo de los demás. El archivo de una entrega solo lo descargan sus miembros y el profesor.
- El cuaderno manda: si el profesor cambia la nota de un alumno en el cuaderno, la tarea enseña esa. Si borra la columna, la tarea deja de contar (`onDelete: SetNull`).

**Correcciones:** `prisma migrate dev` falla con `prisma dev` (base de datos sombra), así que la migración se generó con `prisma migrate diff` y se aplicó con `migrate deploy`. Prisma no deja mezclar `asignaturaId` con la creación anidada de la evaluación: se usa `connect`. En el E2E, `getByLabel('Título')` también encontraba el enunciado (su ayuda dice «## títulos») → `exact: true`. En el móvil, la entrega del alumno salía al final de la página → se ordena con `display: contents` para que vaya justo después del enunciado.

---

## 2026-12-06 · Javier · Claude Code · Cada profesor ve solo sus asignaturas

**Prompt (resumen):** "¿por qué el profesor ve todas las asignaturas? Que vea solo las suyas, en las que él es profesor, que no tiene por qué ver las de otros compañeros. El alumno sí verá todas las de su clase".

**Resultado:** helper `misAsignaturas()` / `veoAsignatura()` en `backend/src/routes/clases.ts`: el profesor, solo `profesorId = él`; el alumno, las de su clase; el admin, todas. Se aplica en la lista y el detalle de asignaturas, la descarga de archivos, las tareas, las herramientas, Hoy, el calendario (y el iCal), las notificaciones y el asistente de IA. Comprobado con el seed: Ana ve 3 asignaturas, Lucía las 5 de 2º y el admin las 8.

**Decisiones de la IA que conviene destacar:**
- Un solo sitio decide qué asignaturas ve cada uno. Antes, cada ruta filtraba por "mis clases" por su cuenta, y cambiar la regla habría supuesto tocar diez consultas con el riesgo de olvidar alguna.
- Los retos no cambian: son de toda la clase, no de una asignatura.
- En las notificaciones, "lo de otros" se escribe con `AND` y no con `{ ...filtro, profesorId: { not: yo } }`: el spread pisaba el `profesorId` del filtro nuevo y habría enseñado justo las asignaturas de los compañeros.

**Correcciones:** el test que comprobaba que un compañero de la misma clase veía lo publicado se cambió para comprobar lo contrario: ahora recibe un 404 y la asignatura no sale en su lista.

---

## 2026-12-06 · Javier · Claude Code · Dependabot

**Prompt (resumen):** "¿activamos el Dependabot de GitHub? Estaría bien tenerlo".

**Resultado:** `.github/dependabot.yml` (npm y GitHub Actions, cada lunes, PRs a `test`), alertas y parches de seguridad activados en el repo y `npm audit fix` para las dos alertas que tenían arreglo sin cambiar de versión mayor.

**Decisiones de la IA que conviene destacar:**
- Un solo bloque de npm en la raíz: con npm workspaces hay un único `package-lock.json` para backend, frontend y e2e.
- Lo menor y los parches van agrupados en un PR a la semana, para no llenar el repo de PRs a días de la exposición. Las versiones mayores llegan una a una, porque son las que pueden romper.
- No usar `npm audit fix --force`: proponía bajar Prisma de la 7 a la 6 para quitar un aviso de una dependencia interna de su CLI que no se alcanza desde la app. Se explica en vez de "arreglarlo" rompiendo cosas.

---

## 2026-12-08 · Javier · Claude Code · Las tareas en Hoy y en el calendario, y escaneo de secretos

**Prompt (resumen):** "haz la 1 y la 3" (de las propuestas: que las tareas salgan en Hoy y en el calendario, también las que no cuentan para nota, y activar el escaneo de secretos con *push protection*).

**Resultado:** `GET /tareas` con un resumen de cada tarea visible; en Hoy, el bloque «Por entregar» (alumno) o «Tus tareas abiertas» (profesor) y la frase «te quedan N tareas por entregar»; en el calendario y en el iCal, las tareas que no cuentan para nota, y las que sí cuentan enlazan a su tarea. En GitHub, *secret scanning* y *push protection* activados.

**Decisiones de la IA que conviene destacar:**
- Las tareas que cuentan para nota ya estaban en el calendario como evaluación: en vez de duplicarlas, la evaluación lleva el id de su tarea y enlaza a ella. Solo se añaden las que no cuentan.
- Un único endpoint de resumen (`resumenes()`) para la lista de la asignatura y para «mis tareas», con el mismo filtro de visibilidad que el resto (`misAsignaturas`).
- El alumno ve lo que le falta por entregar; el profesor, lo abierto con cuántas entregas lleva. Cada uno, lo que le sirve para actuar.

**Correcciones:** el script de capturas hizo la foto de Hoy antes de que terminara el login (aún ponía «Un momento…»): se espera a que el título ya no sea el del login.

---

## 2026-12-08 · Javier · Claude Code · La campana avisa de tareas y notas

**Prompt (resumen):** "haz ahora la 2" (de las propuestas: una notificación en la campana cuando el profesor publica una tarea o pone una nota).

**Resultado:** dos tipos nuevos en `/notificaciones`: «Tarea nueva» (lleva a la tarea, con su % y su fecha de entrega) y «Tienes un 8,5 en…» (lleva a la tarea o a Notas). Las notas puestas desde el cuaderno también avisan.

**Decisiones de la IA que conviene destacar:**
- Se sigue sin tabla de notificaciones: se calculan de lo que existe. Para las tareas bastaba `creadoEn`. Las notas no tenían fecha, así que se añadió `Nota.calificadaEn`, **opcional**: con un `DEFAULT now()`, al migrar en Supabase todas las notas antiguas habrían salido como nuevas en la campana de cada alumno.
- Se rellena a mano en las dos rutas que ponen notas, y no con `@updatedAt`: el seed crea notas con `createMany`, y `@updatedAt` les habría puesto la fecha de hoy.
- Una tarea que cuenta para nota crea su evaluación: se excluyen las evaluaciones con tarea para no avisar dos veces de lo mismo.

**Correcciones:** al recargar el seed, las dos tareas de demo salían como «Tarea nueva · este minuto» encima del aviso de Ana del paso 1 del guion (y una ya había cerrado): ahora el seed les pone fecha de creación, como ya hacía con los avisos y los apuntes.

---

## 2026-12-08 · Javier · Claude Code · Repaso de Hoy en el móvil

**Prompt (resumen):** "¿qué queda por hacer?" → repasar en un iPhone emulado lo añadido esta semana antes de cerrar.

**Resultado:** en el móvil, «Por entregar» quedaba al final de Hoy, después del asistente, lo próximo y los recursos. Ahora las dos columnas se deshacen en el móvil (`display: contents`) y sube justo debajo de las clases. En escritorio no cambia nada. De paso, los comandos de Ollama se salían de la tarjeta del asistente: se cortan con `overflow-wrap: anywhere`.

**Correcciones:** primero se usó `break-all`, pero partía las palabras por cualquier sitio («sete|nv»). `overflow-wrap: anywhere` corta antes por los espacios.

**Lección:** el PR de release a `master` se mergeó sin pegar antes la migración en Supabase, y la campana y las notas fallaron en producción hasta que se pegó. A partir de ahora, comprobarlo con `select migration_name from "_prisma_migrations" order by finished_at desc limit 1;` antes de mergear.

---

## 2026-12-09 · Javier · Claude Code · Code scanning (CodeQL)

**Prompt (resumen):** "¿activamos el code scanning alerts?" y, tras ver las alertas, "sí, arréglalos y descarta las otras dos".

**Resultado:** CodeQL activado con la configuración por defecto. De las 8 alertas del primer análisis se arreglaron 6: la ReDoS del email en el registro, el `;` sin escapar en el iCal y los permisos del token en el CI y el CD. Las otras 2 se descartaron en GitHub con su motivo.

**Decisiones de la IA que conviene destacar:**
- Antes de decidir, se midió si la ReDoS era real: un email falso de 90 KB (cabe en el límite de `express.json`) tenía la API ocupada unos 4 s. Se arregla comprobando la longitud antes que el formato, en una línea y sin cambiar la regex.
- La alerta del iCal ("se reemplaza una cadena por sí misma") parecía cosmética, pero era un bug: `'\;'` en JavaScript es solo `;`. El test tenía el mismo error, así que daba por bueno el resultado incorrecto.
- No se añadió un limitador de peticiones por IP a dos días de la exposición: es otra dependencia y el login ya tiene su propio bloqueo. Queda descartada con su motivo, no ignorada.

**Correcciones:** el script en Python que editaba los archivos no aplicó los cambios en `ical.ts` y su test (con barras invertidas), aunque no dio error. Se vio en el `git diff` y se rehicieron con el editor.

---

## 2026-12-09 · Javier · Claude Code · Presentación de la exposición

**Prompt (resumen):** "créame un html para presentar la plataforma: lo que pueden hacer los usuarios y cómo se ha montado (Supabase con Vercel, variables de entorno, GitHub, Dependabot, CI/CD, tests, PRs y merges), para que se vea que había una persona detrás que sabía lo que había que hacer". Después: "¿cumple con lo que pide la guía para la exposición? Pone que hay que desplegarlo en local y probar los tests" y "rehazla siguiendo la guía, más cómoda y sin palabras como pooler".

**Resultado:** `docs/presentacion/index.html` con 21 diapositivas en las cuatro partes del apartado 4 de la guía, y el guion reorganizado igual (unos 60 minutos). Se diseñó con la skill Impeccable: tres direcciones en una página de decisión (se eligió «el historial del repo»: el índice es un grafo de ramas) y una revisión final por un subagente sin el contexto de la conversación.

**Decisiones de la IA que conviene destacar:**
- La guía estaba en un archivo de Microsoft Loop en binario. Se sacó el texto descomprimiendo sus bloques, y así se vio que faltaban dos partes obligatorias (en local con tests, y los deep-dives) y que el guion de 29 minutos no llegaba al mínimo de 50.
- Las cifras salen del repo (tests contados por paquete, PRs de GitHub) y no hay ningún secreto: de las variables, solo los nombres.

**Correcciones:**
- La primera versión decía «Cinco piezas» con seis pegatinas en el plano, y «arreglamos 6 alertas» enumerando 3. Lo vio la revisión final.
- El ajuste al proyector medía mal la altura: una diapositiva se cortaba a 1280×720 aunque la comprobación decía que cabía. Ahora busca el zoom más grande que cabe, con un mínimo de 0,8 para que el exceso de texto se vea en el ensayo.
- En el móvil, las pegatinas del plano se montaban unas encima de otras y el botón «Siguiente» se salía de la pantalla.


---

## 2026-12-09 · Javier · Claude Code · Deep-dive de la IA y `db:migrate` en local

**Prompt (resumen):** "el mío quiero que sea sobre la IA que tenemos conectada y sobre poder usar la propia local", "quita del pie los atajos de teclado" y el error de `npm run db:migrate` pegado de la terminal (`type "Rol" already exists`).

**Resultado:** la diapositiva 19 pasa a ser «A fondo: la IA» (Claude en el servidor frente a Ollama en tu ordenador) en lugar de «SPA sin framework + archivos»; el guion tiene su sección y el PLAN (§9) recoge el cambio de reparto. El pie de la presentación ya no muestra los atajos (siguen funcionando). `db:migrate` usa `prisma migrate deploy`.

**Decisiones de la IA que conviene destacar:**
- El error no era de la base de datos (`migrate status` decía que estaba al día): `migrate dev` crea una base de datos sombra copiando `template1`, y `prisma dev` usa justo `template1` como principal, así que la sombra nacía con las tablas. Fallaba siempre que se repetía el comando, también en directo. `migrate deploy` no usa sombra y es lo mismo que hacen el CI y producción.

**Correcciones:** el guion decía que el aviso de «IA saturada» proponía el modo local; solo lo hacen el de falta de clave y el de preguntas agotadas.

---

## 2026-12-09 · Javier · Claude Code · Reparto de la exposición

**Prompt (resumen):** "Javi la 1, Miguel hasta la demo, Alejandro la demo en directo creando una clase para que los alumnos se unan con un QR, la prueba en local y cómo está montado Javier, y cada uno su deep-dive" y "A Alejandro y C Miguel".

**Resultado:** tabla de reparto al principio del guion, nombres en cada parte y en las diapositivas (agenda y deep-dives), y el paso 13 del recorrido rehecho: el admin crea una clase en directo, la clase entra por QR y dos o tres por código, que Alejandro acepta.

**Decisiones de la IA que conviene destacar:**
- Antes de dar por buena la idea del QR se comprobó en el código: solo el admin crea clases, el QR mete al alumno sin aceptar y el código lo deja pendiente. Por eso se proponen las dos vías, para enseñar también ese permiso.
- El primer reparto le daba a Javier más de la mitad del tiempo; se propuso que Miguel contase las ramas, el CI/CD y la seguridad (14-16) para equilibrarlo, y se aceptó.

**Correcciones:** en la agenda, «Alejandro, Javier y Miguel» ocupaba dos líneas y descuadraba la tarjeta (ahora «Los tres»), y los nombres de los deep-dives no se veían a 1280×720 porque el subtítulo del índice se oculta en pantallas bajas: ahora van en el propio nombre de la diapositiva.

---

## 2026-12-10 · Javier · Claude Code · Tarea que no cuenta para nota con el 100 % repartido

**Prompt (resumen):** "al crear una tarea que no cuenta para nota, pero ya está al 100 % las notas, no deja, aun marcando que no cuenta para nota".

**Resultado:** el % y el tipo van en un `<fieldset>` que se desactiva al desmarcar «Cuenta para nota», así que el navegador ya no los valida ni los envía. Con el 100 % repartido, el error ya no dice «como mucho un 0 %», sino que bajes el % de otra evaluación, y en las tareas añade «si no tiene que contar, desmarca «Cuenta para nota»». Test E2E del flujo y una comprobación más en `bloque-c.test.ts`.

**Decisiones de la IA que conviene destacar:**
- Antes de tocar nada se probó la API directamente: creaba la tarea sin problema, así que el fallo estaba en el formulario. Se reprodujo con Playwright: el error invitaba a poner un 0, el campo tiene `min="1"` y, al desmarcar, se escondía pero el navegador seguía validándolo; como no puede enseñar el aviso de un campo oculto, el formulario no se enviaba y no decía nada.

**Correcciones:** el primer E2E fallaba por un selector que encontraba dos textos «No cuenta para nota»; se usó `exact`.

## 2026-12-11 · Javier · Claude Code · Diapositiva de los tres tipos de tests

**Prompt (resumen):** "En la presentación, en la zona de tests, agrega más cosas: cómo están divididos en backend, frontend y E2E, y qué zonas controlan, de manera resumida".

**Resultado:** una diapositiva nueva (la 9, antes de «Tests en directo») con tres columnas: backend (60, la API contra una BD de verdad: permisos, reglas y servicios de fuera simulados), frontend (16, sin navegador: router, Markdown sin XSS y CSV de notas) y E2E (36, Chromium con la web y la API arrancadas: entrar, flujos de clase y la app). Las cifras se pusieron al día (35 → 36 E2E, 111 → 112 en total) y el guion se renumeró desde la 9.

**Decisiones de la IA que conviene destacar:**
- Los recuentos salen de contar los `it(`/`test(` de cada fichero, y cada frase se comprobó en el test que la respalda (por ejemplo, que Claude, GitHub y Storage van simulados con `vi.mock` o un `fetch` falso).
- Va como diapositiva aparte para no cargar la de «Tests en directo», que sigue siendo la de los comandos.

**Correcciones:** ninguna; se comprobó con capturas a 1280×720 y 1920×1080 que cabe sin scroll.

---

## 2026-12-11 · Javier · Claude Code · Curso corto de la arquitectura (`docs/aprender/`)

**Prompt (resumen):** "Explícame la arquitectura de manera más amplia, más visual y de cómo está conectado todo; hazlo con /mattpocock-skills:teach".

**Resultado:** un espacio de aprendizaje en `docs/aprender/` con el formato de la skill `teach`: 5 lecciones en HTML (el mapa, el viaje de una petición, la sesión, archivos y servicios de fuera, del commit a producción), una chuleta imprimible con las 5 frases para la exposición, y `MISSION.md`, `RESOURCES.md`, `NOTES.md` y un primer registro de aprendizaje. Cada lección tiene un diagrama de secuencia que se recorre paso a paso, 4 preguntas con corrección al momento y enlaces a las líneas exactas del código en GitHub.

**Decisiones de la IA que conviene destacar:**
- La skill estaba instalada pero no se podía lanzar desde la sesión: se leyeron sus instrucciones y se siguieron a mano. Se puso en `docs/aprender/` y no en la raíz del repo.
- Los componentes se comparten (`assets/curso.css`, `quiz.js`, `secuencia.js` y `mapa.svg`) en vez de repetirse en cada lección, como pide la skill.
- Cada afirmación se comprobó en el código, y cada fuente externa (Vercel, Supabase, MDN, Express, GitHub) se abrió para ver que existe y dice lo que se cita.
- El glosario no se crea todavía: la skill pide añadir términos solo cuando el alumno demuestra que los maneja.

**Correcciones:** en el mapa, dos etiquetas pisaban las curvas y otra se salía de la zona de Vercel. En las listas de los diagramas, los números 10 y 11 salían cortados. Y el revisor de diseño marcó la barra lateral gruesa del recuadro «Al acabar», que se cambió por dos líneas finas.

---

## 2026-12-11 · Javier · Claude Code · Diapositiva «Cómo usamos la IA»: documentos, skills y más

**Prompt (resumen):** "En la zona de la IA y nosotros, agrega una zona de skills y algo más; si eso, mueve ahí lo de los .md".

**Resultado:** una diapositiva nueva (18, «Cómo trabajamos con la IA») con tres columnas:
- **Los documentos que lee:** `AGENTS.md`, al que apuntan `CLAUDE.md` y la regla de Antigravity; `PLAN.md`; `DESIGN.md` y `PRODUCT.md`; y `vibe-coding.md`.
- **Skills:** Impeccable, Ponytail y teach.
- **Y además:** el agente que revisó el diseño solo con capturas, Playwright y Chrome, y que los merges los hacemos nosotros.

La de «La IA y nosotros» (ahora la 19) conserva las correcciones de rumbo. Su columna de los `.md` se cambió por «Cómo lo controlamos»: una rama y un PR por cambio, tests en cada tarea, y todo apuntado. El guion se renumeró: ahora hay 23 diapositivas.

**Decisiones de la IA que conviene destacar:**
- Solo aparecen herramientas que este diario demuestra que se usaron. Las 49 entradas anteriores son de Claude Code. Antigravity sale solo como lector de `AGENTS.md`, que es lo que hace su regla.
- En la diapositiva no se pone el número de tareas, porque cambia con cada entrada.

**Correcciones:** ninguna. Se comprobó con capturas a 1280×720 y 1920×1080 que las dos diapositivas caben sin scroll.

---

## 2026-12-11 · Javier · Claude Code · Una diapositiva de código para cada deep-dive

**Prompt (resumen):** "En los deep-dives, agrega otra diapositiva para cada uno donde enseñemos su parte del código, de manera simple".

**Resultado:** tres diapositivas nuevas, cada una justo después de su deep-dive (21, 23 y 25). Cada una tiene dos fragmentos de código con el fichero de origen, una frase de qué hacen y, abajo, el test que lo demuestra y el comando para lanzarlo:
- **Alejandro:** `requireRol` y el 404 de otra clase.
- **Javier:** el filtro `publicados()`, la caché y el límite de 10, y el modo local con Ollama.
- **Miguel:** los `@@unique`/`@@id` de `schema.prisma` y la ruta del voto.

Se añadió un estilo `.fragmento` para el código, con los colores de la presentación: comentarios apagados y lo importante en amarillo. El guion se renumeró (26 diapositivas) y explica cómo usar las de código.

**Decisiones de la IA que conviene destacar:**
- Los fragmentos salen del código real, simplificados para que quepan, y lo pone en la etiqueta del fichero («simplificado»). Ninguna línea pasa de unos 48 caracteres, para que no se corte a 1280×720.
- Cada test citado se comprobó en su fichero; por ejemplo, el `not.toContain('SECRETO')` de `ia.test.ts`.

**Correcciones:** ninguna. Se comprobó con capturas a 1280×720 y 1920×1080 que las tres caben sin scroll, que no se corta ningún fragmento y que el índice lateral, con 26 entradas, sigue entrando entero.

---

## 2026-12-11 · Javier · Claude Code · Diapositiva técnica de accesos según la base de datos

**Prompt (resumen):** "Agrega una diapositiva de base de datos justo debajo de alumno o roles, donde expliquemos de manera más técnica cómo funcionan los accesos y las redirecciones según la base de datos de cada usuario, incluso con el código de cómo se controla".

**Resultado:** una diapositiva nueva (7, «Qué ves lo decide tu fila de la base de datos»), justo después de «Roles y permisos». Muestra:
- las tres columnas de `Usuario` que deciden el acceso (`rol`, `claseId` y `aceptado`);
- la guardia de `main.ts`, con `pendiente()`: redirige a `/login` o `/unirse`;
- `misClases()` de `clases.ts`, con el filtro `enClases()`, que es lo que protege de verdad;
- y qué pasa cuando cambia la fila (el tutor acepta), con el test que lo comprueba.

El guion se renumeró desde la 7 (ahora hay 27 diapositivas), y Miguel la cuenta antes de la demo.

**Decisiones de la IA que conviene destacar:**
- Los fragmentos salen de `main.ts` y `clases.ts`, simplificados y marcados así. No se inventan funciones: la consulta del profesor queda como `prisma.clase.findMany(…)`, que es lo que hace el código.
- Se deja claro qué es comodidad (la guardia del navegador) y qué es seguridad (el filtro de la API).

**Correcciones:** ninguna. Se comprobó con capturas a 1280×720 y 1920×1080 que cabe sin scroll y que no se corta el código.

---

## 2026-12-11 · Javier · Claude Code · Diapositiva de la PWA

**Prompt (resumen):** "Agrega una de PWA justo después de los tests en directo, explicando cómo se ha hecho y cómo funciona, con código si se puede".

**Resultado:** una diapositiva nueva (12, «Commit se instala en el móvil como una app») con:
- el `manifest.webmanifest` resumido (`standalone`, colores e iconos) y las tres etiquetas de `index.html`;
- a la derecha, cómo se instala en Android y en iPhone, qué hace `standalone`, y por qué no hay service worker;
- abajo, el E2E de `navegacion.spec.ts` que lo comprueba y su comando.

El guion se renumeró desde la 12 (ahora hay 28 diapositivas) y la PWA es el paso 4 de la parte 2, mientras corren los E2E.

**Decisiones de la IA que conviene destacar:**
- El contenido sale de la entrada del 04/12 de este diario y del código. No se añade nada que la app no haga.

**Correcciones:** a 1280×720 la franja del test se salía por debajo. Se acortaron los textos y se quitó la fila «Hecha para el pulgar», que es más de diseño que de PWA. Después se midieron las 28 diapositivas a 1280×720 y a 1920×1080: todas dejan al menos 10 px hasta el pie.

---

## 2026-12-11 · Javier · Claude Code · Cifras de la presentación al día

**Prompt (resumen):** "Actualiza las cifras de las diapositivas 9, 14 y 21" (los números de cuando había 21 diapositivas; ahora son la 11, la 17 y la 28).

**Resultado:**
- Ramas y PRs: 96 PRs mergeados (58 a `test` y 38 a `master`).
- Cierre: 165 commits en `master`, 96 PRs y 112 tests.
- Los tests ya estaban al día: 60 de backend, 16 de frontend y 36 E2E.

**Decisiones de la IA que conviene destacar:**
- Las cifras salen de `gh pr list --state merged` y `git rev-list --count origin/master`. Se ponen como quedarán al publicar este mismo cambio: 1 PR más a `test`, 1 a `master` y 3 commits más en `master`, contando los dos merges. Si después entra otro cambio, hay que volver a sumar.

---
