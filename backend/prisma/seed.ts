// Datos de demo. Contraseña de todos los usuarios: SEED_PASSWORD, o dawhub123 en local.
// En producción (repo público) usa otra: SEED_PASSWORD='...' npx prisma db seed
import { hash } from 'bcryptjs'
import { prisma } from '../src/db.js'

const TIPOS_MD = `## Tipos primitivos

TypeScript añade **tipos** a JavaScript. Los básicos son \`string\`, \`number\` y \`boolean\`.

\`\`\`ts
const nombre: string = 'Lucía'
let intentos: number = 0
\`\`\`

- Usa \`unknown\` en vez de \`any\` cuando no sepas el tipo.
- Deja que TypeScript **infiera** siempre que puedas.

Más en la [documentación oficial](https://www.typescriptlang.org/docs/).`

const day = (n: number) => new Date(Date.now() + n * 86_400_000)
const finDe = (n: number) => new Date(day(n).setHours(23, 59, 0, 0)) // fecha límite de una tarea: a última hora del día

async function main() {
  // Las cuentas reales (las que no son @dawhub.dev, como quien entró con GitHub) se conservan con su rol.
  // Se apunta en qué clase estaban para devolverlas a la clase nueva que se llame igual.
  const DEMO = { email: { endsWith: '@dawhub.dev' } }
  const reales = await prisma.usuario.findMany({ where: { NOT: DEMO, clase: { isNot: null } }, select: { id: true, aceptado: true, clase: { select: { nombre: true } } } })
  const profesoresReales = await prisma.claseProfesor.findMany({ where: { profesor: { NOT: DEMO } }, select: { profesorId: true, clase: { select: { nombre: true } } } })

  // Vacía el contenido en orden inverso a las FK (las relaciones con cascade arrastran el resto) y los usuarios de demo
  await prisma.oferta.deleteMany()
  await prisma.propuesta.deleteMany()
  await prisma.reto.deleteMany()
  await prisma.asignatura.deleteMany()
  await prisma.recurso.deleteMany()
  await prisma.clase.deleteMany()
  await prisma.usuario.deleteMany({ where: DEMO })

  const password = process.env.SEED_PASSWORD ?? 'dawhub123'
  const passwordHash = await hash(password, 10)
  const u = (nombre: string, email: string, rol: 'admin' | 'profesor' | 'alumno', githubUsername?: string) =>
    prisma.usuario.create({ data: { nombre, email, rol, passwordHash, githubUsername } })

  await u('Admin', 'admin@dawhub.dev', 'admin')
  const ana = await u('Ana Profesora', 'ana@dawhub.dev', 'profesor')
  const luis = await u('Luis Profesor', 'luis@dawhub.dev', 'profesor')

  // Dos clases, cada una con su tutor y su código para unirse. Ana da asignaturas en las dos.
  const segundo = await prisma.clase.create({ data: { nombre: '2º DAW 2026/27', codigo: 'DAW226', tutorId: ana.id } })
  const primero = await prisma.clase.create({ data: { nombre: '1º DAW 2026/27', codigo: 'DAW126', tutorId: luis.id } })
  // Profesores de cada clase (en la app los asigna el admin): Ana y Luis dan clase en las dos
  await prisma.claseProfesor.createMany({ data: [segundo, primero].flatMap((c) => [ana, luis].map((p) => ({ claseId: c.id, profesorId: p.id }))) })
  for (const r of reales) {
    const nueva = [segundo, primero].find((c) => c.nombre === r.clase!.nombre)
    if (nueva) await prisma.usuario.update({ where: { id: r.id }, data: { claseId: nueva.id, aceptado: r.aceptado } })
  }
  for (const p of profesoresReales) {
    const nueva = [segundo, primero].find((c) => c.nombre === p.clase.nombre)
    if (nueva) await prisma.claseProfesor.create({ data: { claseId: nueva.id, profesorId: p.profesorId } })
  }

  // 2º DAW: 20 alumnos. Unos tienen GitHub puesto y otros no, como en una clase de verdad.
  const ALUMNOS: [string, string][] = [
    ['Lucía', 'Frontend y accesibilidad. Siempre con el inspector abierto.'],
    ['Pablo', 'Me pierdo en las bases de datos (para bien).'],
    ['Marta', 'Diseño primero, código después.'],
    ['Diego', 'Backend, APIs y café.'],
    ['Sara', 'Aprendiendo DevOps a base de romper cosas.'],
    ['Hugo', 'Videojuegos en mis ratos libres.'],
    ['Álvaro', 'Si se puede automatizar, lo automatizo.'],
    ['Irene', 'TypeScript estricto o nada.'],
    ['Nerea', 'Haciendo mi primera app con agentes de IA.'],
    ['Sergio', 'Linux, la terminal y vim (sí, sé salir).'],
    ['Carla', 'UX, prototipos y post-its por todas partes.'],
    ['Adrián', 'Quiero dedicarme a la ciberseguridad.'],
    ['Elena', 'Datos, gráficas y SQL.'],
    ['Mario', 'Del ciclo de SMR a DAW. Vamos a por ello.'],
    ['Paula', 'Me encantan las animaciones CSS.'],
    ['Raúl', 'Hackathons todos los findes que puedo.'],
    ['Noelia', 'Buscando prácticas en una startup.'],
    ['Iván', 'Open source y mi primer PR aceptado.'],
    ['Claudia', 'Mobile first, siempre.'],
    ['Óscar', 'Testing: si no tiene test, no está hecho.'],
  ]
  const slug = (n: string) => n.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const alumnos: { id: number }[] = []
  for (const [i, [nombre, bio]] of ALUMNOS.entries()) {
    const a = await u(nombre, `${slug(nombre)}@dawhub.dev`, 'alumno', i % 4 === 3 ? undefined : `${slug(nombre)}-dev`)
    alumnos.push(await prisma.usuario.update({ where: { id: a.id }, data: { bio, claseId: segundo.id, aceptado: true } }))
  }

  const dwec = await prisma.asignatura.create({
    data: {
      nombre: 'Desarrollo Web en Entorno Cliente', curso: '2º DAW', claseId: segundo.id, profesorId: ana.id,
      temas: {
        create: [
          {
            titulo: 'TypeScript y el DOM', orden: 1,
            recursos: {
              create: [
                { tipo: 'apunte', titulo: 'Tipos básicos', contenidoMd: TIPOS_MD, visible: true, autorId: ana.id },
                { tipo: 'video', titulo: 'Manipular el DOM', url: 'https://developer.mozilla.org/es/docs/Web/API/Document_Object_Model', visible: true, autorId: ana.id },
                { tipo: 'apunte', titulo: 'Solución del examen (oculto)', contenidoMd: '# Solución', visible: false, autorId: ana.id },
              ],
            },
          },
          {
            titulo: 'SPA y History API', orden: 2,
            recursos: {
              create: [{ tipo: 'apunte', titulo: 'Router propio', contenidoMd: '# pushState y popstate', visible: true, visibleDesde: day(3), autorId: ana.id }],
            },
          },
        ],
      },
      evaluaciones: { create: [{ titulo: 'Examen T1', tipo: 'examen', fecha: day(-10), peso: 30 }, { titulo: 'Examen T2 · TypeScript y el DOM', tipo: 'examen', fecha: day(3), peso: 30 }, { titulo: 'Práctica SPA', tipo: 'practica', fecha: day(7), peso: 40 }] },
    },
    include: { evaluaciones: true },
  })

  const dwes = await prisma.asignatura.create({
    data: {
      nombre: 'Desarrollo Web en Entorno Servidor', curso: '2º DAW', claseId: segundo.id, profesorId: luis.id,
      temas: { create: [{ titulo: 'APIs REST con Express', orden: 1, recursos: { create: [{ tipo: 'enlace', titulo: 'Guía de Express', url: 'https://expressjs.com/es/', visible: true, autorId: luis.id }] } }] },
      evaluaciones: { create: [{ titulo: 'Examen API REST', tipo: 'examen', fecha: day(14), peso: 100 }] },
    },
  })

  await prisma.asignatura.create({
    data: {
      nombre: 'Despliegue de Aplicaciones Web', curso: '2º DAW', claseId: segundo.id, profesorId: luis.id,
      temas: {
        create: [
          { titulo: 'Servidores web y HTTP', orden: 1, recursos: { create: [
            { tipo: 'apunte', titulo: 'Qué pasa cuando escribes una URL', contenidoMd: '## DNS, TCP y TLS\n\n1. El navegador resuelve el **dominio**.\n2. Abre una conexión TCP y negocia TLS.\n3. Envía `GET /` y pinta la respuesta.', visible: true, autorId: luis.id },
            { tipo: 'video', titulo: 'HTTP en 10 minutos', url: 'https://developer.mozilla.org/es/docs/Web/HTTP/Overview', visible: true, autorId: luis.id },
          ] } },
          { titulo: 'Despliegue continuo', orden: 2, recursos: { create: [
            { tipo: 'enlace', titulo: 'Documentación de Vercel', url: 'https://vercel.com/docs', visible: true, autorId: luis.id },
            { tipo: 'proyecto', titulo: 'Práctica: despliega tu API', contenidoMd: 'Despliega una API Express en Vercel con su BD en Supabase. Entrega la URL y el repo.', visible: true, visibleDesde: day(2), autorId: luis.id },
          ] } },
        ],
      },
      evaluaciones: { create: [{ titulo: 'Proyecto · Despliegue en Vercel', tipo: 'proyecto', fecha: day(15), peso: 100 }] },
    },
  })

  const diw = await prisma.asignatura.create({
    data: {
      nombre: 'Diseño de Interfaces Web', curso: '2º DAW', claseId: segundo.id, profesorId: ana.id,
      temas: { create: [
        { titulo: 'Color, tipografía y contraste', orden: 1, recursos: { create: [
          { tipo: 'apunte', titulo: 'Contraste accesible (WCAG AA)', contenidoMd: '## La regla\n\nTexto normal: contraste de **4,5:1**. Texto grande: **3:1**.\n\nComprueba tus colores antes de entregar.', visible: true, autorId: ana.id },
          { tipo: 'enlace', titulo: 'Comprobador de contraste', url: 'https://webaim.org/resources/contrastchecker/', visible: true, autorId: ana.id },
        ] } },
      ] },
    },
  })

  // Tareas: una en grupo que cuenta para nota (con un grupo que ya ha entregado y otro formado) y otra individual ya cerrada
  const landing = await prisma.tarea.create({
    data: {
      asignatura: { connect: { id: diw.id } }, titulo: 'Práctica · Landing accesible', entregaHasta: finDe(6), maxMiembros: 3,
      descripcionMd: '## Qué hay que hacer\n\nMaquetad la landing de una app para vuestro barrio:\n\n- Contraste **AA** en todo el texto.\n- Se usa entera con el teclado.\n- Funciona en móvil.\n\nEntregad el enlace al repo (y a la demo, si la tenéis).',
      evaluacion: { create: { asignatura: { connect: { id: diw.id } }, titulo: 'Práctica · Landing accesible', tipo: 'practica', fecha: finDe(6), peso: 20 } },
    },
  })
  await prisma.entrega.create({ data: { tareaId: landing.id, url: 'https://github.com/marta-dev/landing-barrio', entregadoEn: day(-1), miembros: { create: [{ alumnoId: alumnos[2].id }, { alumnoId: alumnos[10].id }] } } })
  await prisma.entrega.create({ data: { tareaId: landing.id, miembros: { create: [{ alumnoId: alumnos[3].id }, { alumnoId: alumnos[4].id }] } } })
  const eventos = await prisma.tarea.create({
    data: { asignaturaId: dwec.id, titulo: 'Ejercicios · Eventos del DOM', entregaHasta: finDe(-2), descripcionMd: 'Resuelve los 5 ejercicios de `addEventListener` y sube tu carpeta en un ZIP o el enlace al repo.' },
  })
  for (const i of [0, 7]) await prisma.entrega.create({ data: { tareaId: eventos.id, url: `https://github.com/${slug(ALUMNOS[i][0])}-dev/eventos-dom`, entregadoEn: day(-3), miembros: { create: { alumnoId: alumnos[i].id } } } })

  await prisma.asignatura.create({
    data: { nombre: 'Empresa e Iniciativa Emprendedora', curso: '2º DAW', claseId: segundo.id, profesorId: luis.id, temas: { create: [{ titulo: 'La idea de negocio', orden: 1 }] } },
  })

  await prisma.nota.createMany({
    // Notas entre 3 y 9,9 repartidas (alguno suspende)
    data: alumnos.map((a, i) => ({ evaluacionId: dwec.evaluaciones[0].id, alumnoId: a.id, nota: 3 + ((i * 37) % 70) / 10 })),
  })

  // Skills para agentes de IA, de skills.sh. [skill, owner/repo, categoría, para qué sirve, quién la recomienda]
    const SKILLS: [string, string, string, string, number][] = [
    ['impeccable', 'pbakaus/impeccable', 'diseño', 'Diseña, critica y pule interfaces con criterio. Con ella hicimos el diseño de Commit.', ana.id],
    ['frontend-design', 'anthropics/skills', 'diseño', 'La de Anthropic para interfaces con personalidad, lejos del look genérico de IA.', ana.id],
    ['web-design-guidelines', 'vercel-labs/agent-skills', 'diseño', 'Revisa tu interfaz con las guías de Vercel: accesibilidad, foco, formularios…', alumnos[2].id],
    ['vercel-react-best-practices', 'vercel-labs/agent-skills', 'frontend', 'Buenas prácticas de rendimiento en React y Next.js del equipo de Vercel.', alumnos[0].id],
    ['supabase-postgres-best-practices', 'supabase/agent-skills', 'backend', 'Consultas, índices y esquemas de Postgres como los haría Supabase.', luis.id],
    ['mcp-builder', 'anthropics/skills', 'backend', 'Guía para construir servidores MCP que conecten un agente con tu API.', luis.id],
    ['code-review', 'mattpocock/skills', 'calidad', 'Revisa un diff con dos ojos: las normas del repo y lo que pedía la tarea.', luis.id],
    ['tdd', 'mattpocock/skills', 'calidad', 'Rojo, verde, refactor: el agente escribe el test antes que el código.', alumnos[19].id],
    ['diagnosing-bugs', 'mattpocock/skills', 'calidad', 'Un bucle de diagnóstico para bugs difíciles: reproducir, acotar y arreglar la causa.', luis.id],
    ['codebase-design', 'mattpocock/skills', 'calidad', 'Vocabulario para diseñar módulos profundos y fáciles de testear.', ana.id],
    ['webapp-testing', 'anthropics/skills', 'calidad', 'Prueba tu web en local con Playwright: capturas, logs y clics.', alumnos[7].id],
    ['grill-me', 'mattpocock/skills', 'flujo de trabajo', 'El agente te acribilla a preguntas sobre tu plan hasta que no quedan huecos.', ana.id],
    ['prototype', 'mattpocock/skills', 'flujo de trabajo', 'Prototipos de usar y tirar para resolver una duda antes de construir.', alumnos[10].id],
    ['pr', 'mattpocock/skills', 'flujo de trabajo', 'Escribe la descripción de tus pull requests.', alumnos[17].id],
    ['domain-modeling', 'mattpocock/skills', 'flujo de trabajo', 'Glosario del dominio y decisiones de arquitectura (ADR) del proyecto.', luis.id],
    ['writing-for-agents', 'mattpocock/skills', 'flujo de trabajo', 'Cómo escribir AGENTS.md, CLAUDE.md y skills que un agente entienda.', ana.id],
    ['hyperframes', 'heygen-com/hyperframes', 'multimedia', 'Vídeos hechos con HTML: intros, explicaciones y títulos animados.', alumnos[14].id],
    ['remotion-best-practices', 'remotion-dev/skills', 'multimedia', 'Buenas prácticas para crear vídeos con React y Remotion.', alumnos[5].id],
    ['find-skills', 'vercel-labs/skills', 'herramientas', 'Busca e instala skills desde el propio agente. La más instalada de skills.sh.', ana.id],
    ['skill-creator', 'anthropics/skills', 'herramientas', 'Para crear tus propias skills y comprobar si funcionan.', luis.id],
    ['pdf', 'anthropics/skills', 'herramientas', 'Leer, rellenar, unir y crear PDFs.', alumnos[12].id],
  ]
  // Dos propuestas de alumnos, pendientes de aprobar
  const PENDIENTES: [string, string, string, string, number][] = [
    ['agent-browser', 'vercel-labs/agent-browser', 'herramientas', 'Le da al agente un navegador para abrir páginas, hacer clic y rellenar formularios.', alumnos[5].id],
    ['triage', 'mattpocock/skills', 'flujo de trabajo', 'Ordena y clasifica los issues que van entrando.', alumnos[4].id],
  ]
  await prisma.recurso.createMany({
    data: [...SKILLS.map((x) => [...x, true] as const), ...PENDIENTES.map((x) => [...x, false] as const)].map(([titulo, repo, categoria, contenidoMd, autorId, visible]) => ({
      tipo: 'skill' as const, titulo, url: `https://skills.sh/${repo}/${titulo}`, categoria, contenidoMd, autorId, visible,
    })),
  })

  const reto = await prisma.reto.create({
    data: {
      titulo: 'Hackathon: app para tu barrio', descripcionMd: 'Construid en 48 h una app útil para vuestro barrio.',
      inicio: day(-1), fin: day(1), maxMiembros: 3, claseId: segundo.id, asignaturaId: dwec.id, creadoPorId: ana.id,
      equipos: { create: [{ nombre: 'Los Commits', repoUrl: 'https://github.com/JavierCagigal/proy-fullstack' }, { nombre: 'Null Pointers' }] }, // el repo de este proyecto: actividad real en la demo
    },
    include: { equipos: true },
  })
  await prisma.equipoMiembro.createMany({
    data: alumnos.slice(0, 6).map((a, i) => ({ equipoId: reto.equipos[i % 2].id, retoId: reto.id, usuarioId: a.id })),
  })

  // Un reto ya cerrado, con entregas y votos, para ver el resultado
  const cerrado = await prisma.reto.create({
    data: {
      titulo: 'Reto relámpago: CSS sin frameworks', descripcionMd: 'Maquetad una landing **solo con CSS**: nada de Tailwind ni Bootstrap. Gana la más votada.',
      inicio: day(-35), fin: day(-33), maxMiembros: 3, claseId: segundo.id, asignaturaId: diw.id, creadoPorId: ana.id,
      equipos: { create: ['Flexbox Fans', 'Grid Lock', 'Cascada'].map((nombre) => ({ nombre, entregadoEn: day(-33.2) })) },
    },
    include: { equipos: true },
  })
  const enCerrado = alumnos.slice(6, 15) // 9 alumnos en 3 equipos
  await prisma.equipoMiembro.createMany({
    data: enCerrado.map((a, i) => ({ equipoId: cerrado.equipos[i % 3].id, retoId: cerrado.id, usuarioId: a.id })),
  })
  // Votan los que no participaron: gana Grid Lock
  await prisma.voto.createMany({
    data: [...alumnos.slice(0, 6), ...alumnos.slice(15)].map((a, i) => ({ retoId: cerrado.id, equipoId: cerrado.equipos[[1, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0][i]].id, usuarioId: a.id })),
  })

  // Retos que vienen: unos ya con equipos formándose y otros sin nadie todavía
  const proximos = [
    { titulo: 'Game jam de invierno', descripcionMd: 'Un juego en el navegador en 48 h con el tema que se anuncia al empezar. Canvas, DOM o lo que queráis, sin motores.', inicio: day(12), fin: day(14), maxMiembros: 4, asignaturaId: dwec.id, creadoPorId: ana.id,
      equipos: [['Pixel Pushers', [15, 16, 17]], ['Bug Busters', [18, 19]]] as const },
    { titulo: 'Hackathon IA: agentes que ayudan en clase', descripcionMd: 'Construid una herramienta con un agente de IA que resuelva un problema real de la clase. Valen skills, MCP y lo que se os ocurra.', inicio: day(40), fin: day(42), maxMiembros: 4, asignaturaId: dwes.id, creadoPorId: luis.id,
      equipos: [['Prompt Injection', [6, 8, 11]]] as const },
    { titulo: 'Hackathon de accesibilidad', descripcionMd: 'Elegid una web pública que se use mucho y rehacedla para que cumpla WCAG AA. Se valora el antes y el después.', inicio: day(75), fin: day(77), maxMiembros: 3, asignaturaId: diw.id, creadoPorId: ana.id, equipos: [] as const },
    { titulo: 'Reto API abierta: datos de tu ciudad', descripcionMd: 'Una semana para montar una API y una web con datos abiertos de vuestra ciudad: transporte, calidad del aire, eventos…', inicio: day(110), fin: day(117), maxMiembros: 4, asignaturaId: dwes.id, creadoPorId: luis.id, equipos: [] as const },
  ]
  for (const { equipos, ...data } of proximos) {
    const r = await prisma.reto.create({ data: { ...data, claseId: segundo.id, equipos: { create: equipos.map(([nombre]) => ({ nombre })) } }, include: { equipos: true } })
    await prisma.equipoMiembro.createMany({
      data: equipos.flatMap(([, miembros], e) => miembros.map((i) => ({ equipoId: r.equipos[e].id, retoId: r.id, usuarioId: alumnos[i].id }))),
    })
  }

  // 1º DAW: otra clase con sus alumnos, asignaturas, notas y un reto
  const dePrimero: { id: number }[] = []
  for (const [i, nombre] of ['Alba', 'Bruno', 'Celia', 'Dani', 'Eva', 'Fran', 'Gema', 'Héctor'].entries()) {
    dePrimero.push(await prisma.usuario.create({ data: { nombre, email: `${slug(nombre)}@dawhub.dev`, rol: 'alumno', passwordHash, githubUsername: i % 3 ? `${slug(nombre)}-dev` : null, claseId: primero.id, aceptado: true } }))
  }
  const prog = await prisma.asignatura.create({
    data: {
      nombre: 'Programación', curso: '1º DAW', claseId: primero.id, profesorId: luis.id,
      temas: { create: [{ titulo: 'Variables, bucles y funciones', orden: 1, recursos: { create: [
        { tipo: 'apunte', titulo: 'Tu primer programa', contenidoMd: '## Hola, mundo\n\nTodo programa empieza igual:\n\n```java\nSystem.out.println("Hola, mundo");\n```', visible: true, autorId: luis.id },
      ] } }] },
      evaluaciones: { create: [{ titulo: 'Examen T1 · Fundamentos', tipo: 'examen', fecha: day(-12), peso: 40 }, { titulo: 'Examen T2 · Programación orientada a objetos', tipo: 'examen', fecha: day(9), peso: 60 }] },
    },
    include: { evaluaciones: true },
  })
  await prisma.asignatura.create({
    data: {
      nombre: 'Bases de Datos', curso: '1º DAW', claseId: primero.id, profesorId: luis.id,
      temas: { create: [{ titulo: 'SQL desde cero', orden: 1, recursos: { create: [{ tipo: 'enlace', titulo: 'SQLBolt: SQL con ejercicios', url: 'https://sqlbolt.com/', visible: true, autorId: luis.id }] } }] },
      evaluaciones: { create: [{ titulo: 'Práctica · Modelo entidad-relación', tipo: 'practica', fecha: day(5), peso: 100 }] },
    },
  })
  await prisma.asignatura.create({
    data: {
      nombre: 'Lenguajes de Marcas', curso: '1º DAW', claseId: primero.id, profesorId: ana.id,
      temas: { create: [{ titulo: 'HTML semántico', orden: 1, recursos: { create: [{ tipo: 'enlace', titulo: 'MDN: aprende HTML', url: 'https://developer.mozilla.org/es/docs/Learn/HTML', visible: true, autorId: ana.id }] } }] },
    },
  })
  await prisma.nota.createMany({ data: dePrimero.map((a, i) => ({ evaluacionId: prog.evaluaciones[0].id, alumnoId: a.id, nota: 4 + ((i * 29) % 60) / 10 })) })
  await prisma.reto.create({
    data: { titulo: 'Reto de bienvenida: tu primera web', descripcionMd: 'Una página personal con HTML y CSS, publicada en GitHub Pages. Por parejas.', inicio: day(18), fin: day(20), maxMiembros: 2, claseId: primero.id, creadoPorId: luis.id },
  })

  // Herramientas de cada asignatura: [asignatura, nombre, enlace, para qué, ¿hay que descargarla?]
  const HERRAMIENTAS: [string, string, string, string, boolean][] = [
    ['Desarrollo Web en Entorno Cliente', 'VS Code', 'https://code.visualstudio.com/download', 'El editor que usamos en clase.', true],
    ['Desarrollo Web en Entorno Cliente', 'Node.js', 'https://nodejs.org/es/download', 'Para ejecutar Vite y los proyectos con npm.', true],
    ['Desarrollo Web en Entorno Cliente', 'Git', 'https://git-scm.com/downloads', 'Control de versiones: sin él no hay entrega.', true],
    ['Desarrollo Web en Entorno Servidor', 'Postman', 'https://www.postman.com/downloads/', 'Para probar tu API REST sin tener frontend.', true],
    ['Desarrollo Web en Entorno Servidor', 'Ollama', 'https://ollama.com/download', 'Modelos de IA en tu ordenador, para las prácticas con agentes.', true],
    ['Despliegue de Aplicaciones Web', 'Consola de AWS', 'https://aws.amazon.com/es/console/', 'EC2, S3 y compañía. Entra con tu cuenta de AWS Academy.', false],
    ['Despliegue de Aplicaciones Web', 'Vercel', 'https://vercel.com', 'Donde desplegamos el frontend y la API.', false],
    ['Despliegue de Aplicaciones Web', 'Docker Desktop', 'https://www.docker.com/products/docker-desktop/', 'Contenedores para levantar servicios en local.', true],
    ['Diseño de Interfaces Web', 'Figma', 'https://www.figma.com', 'Prototipos y diseño de interfaces.', false],
    ['Diseño de Interfaces Web', 'Coolors', 'https://coolors.co', 'Para sacar paletas de color.', false],
    ['Empresa e Iniciativa Emprendedora', 'Canva', 'https://www.canva.com', 'Para el plan de empresa y las presentaciones.', false],
    ['Programación', 'IntelliJ IDEA Community', 'https://www.jetbrains.com/es-es/idea/download/', 'El IDE para Java (la versión Community es gratis).', true],
    ['Programación', 'Java (Temurin)', 'https://adoptium.net/es/temurin/releases/', 'El JDK para compilar y ejecutar tus programas.', true],
    ['Bases de Datos', 'DBeaver', 'https://dbeaver.io/download/', 'Cliente para conectarte a cualquier base de datos.', true],
    ['Lenguajes de Marcas', 'VS Code', 'https://code.visualstudio.com/download', 'Para escribir HTML, XML y JSON.', true],
  ]
  const todas = await prisma.asignatura.findMany({ select: { id: true, nombre: true } })
  await prisma.herramienta.createMany({
    data: HERRAMIENTAS.map(([asignatura, nombre, url, descripcion, descarga]) => ({ asignaturaId: todas.find((x) => x.nombre === asignatura)!.id, nombre, url, descripcion, descarga })),
  })

  // Horario semanal: 6 horas al día con el recreo entre la 3ª y la 4ª. Cada fila es un día (lunes a viernes).
  // Está cuadrado para que ni Ana ni Luis tengan dos clases a la vez.
  const HORAS = [['08:30', '09:25'], ['09:25', '10:20'], ['10:20', '11:15'], ['11:45', '12:40'], ['12:40', '13:35'], ['13:35', '14:30']]
  const HORARIOS: [string, string, (string | null)[][]][] = [
    ['2º DAW 2026/27', 'Aula 2.1', [
      ['Desarrollo Web en Entorno Cliente', 'Desarrollo Web en Entorno Cliente', 'Desarrollo Web en Entorno Servidor', 'Desarrollo Web en Entorno Servidor', 'Diseño de Interfaces Web', 'Diseño de Interfaces Web'],
      ['Desarrollo Web en Entorno Servidor', 'Desarrollo Web en Entorno Servidor', 'Desarrollo Web en Entorno Cliente', 'Despliegue de Aplicaciones Web', 'Empresa e Iniciativa Emprendedora', 'Empresa e Iniciativa Emprendedora'],
      ['Diseño de Interfaces Web', 'Diseño de Interfaces Web', 'Desarrollo Web en Entorno Cliente', 'Desarrollo Web en Entorno Servidor', 'Desarrollo Web en Entorno Servidor', 'Despliegue de Aplicaciones Web'],
      ['Desarrollo Web en Entorno Cliente', 'Desarrollo Web en Entorno Cliente', 'Empresa e Iniciativa Emprendedora', 'Diseño de Interfaces Web', 'Desarrollo Web en Entorno Servidor', 'Desarrollo Web en Entorno Servidor'],
      ['Despliegue de Aplicaciones Web', 'Despliegue de Aplicaciones Web', 'Diseño de Interfaces Web', 'Desarrollo Web en Entorno Cliente', null, null],
    ]],
    ['1º DAW 2026/27', 'Aula 1.3', [
      ['Programación', 'Programación', 'Lenguajes de Marcas', 'Lenguajes de Marcas', 'Bases de Datos', 'Bases de Datos'],
      ['Lenguajes de Marcas', 'Lenguajes de Marcas', 'Programación', null, null, null],
      ['Bases de Datos', 'Bases de Datos', 'Programación', 'Lenguajes de Marcas', null, null],
      ['Programación', 'Programación', 'Lenguajes de Marcas', 'Bases de Datos', null, null],
      ['Lenguajes de Marcas', 'Lenguajes de Marcas', 'Programación', 'Bases de Datos', null, null],
    ]],
  ]
  const asignaturasDe = await prisma.asignatura.findMany({ select: { id: true, nombre: true, clase: { select: { nombre: true } } } })
  await prisma.sesion.createMany({
    data: HORARIOS.flatMap(([clase, aula, semana]) => semana.flatMap((horas, d) => horas.flatMap((nombre, h) => nombre
      ? [{ asignaturaId: asignaturasDe.find((a) => a.nombre === nombre && a.clase.nombre === clase)!.id, dia: d + 1, inicio: HORAS[h][0], fin: HORAS[h][1], aula }]
      : []))),
  })

  // Algunas faltas y retrasos en la última clase de DWEC de los lunes (para que "Tu asistencia" y "Pasar lista" tengan algo)
  const dwecLunes = await prisma.sesion.findFirst({ where: { dia: 1, asignatura: { nombre: 'Desarrollo Web en Entorno Cliente' } }, orderBy: { inicio: 'asc' } })
  if (dwecLunes) {
    const hoy = new Date()
    const ultimoLunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - ((hoy.getDay() - 1 + 7) % 7))
    const fecha = `${ultimoLunes.getFullYear()}-${String(ultimoLunes.getMonth() + 1).padStart(2, '0')}-${String(ultimoLunes.getDate()).padStart(2, '0')}`
    await prisma.falta.createMany({
      data: [[0, 'retraso'], [3, 'falta'], [5, 'justificada']].map(([i, tipo]) => ({ sesionId: dwecLunes.id, alumnoId: alumnos[i as number].id, fecha, tipo: tipo as 'falta' | 'retraso' | 'justificada' })),
    })
  }

  // Avisos de los profesores en el tablón de cada asignatura: [asignatura, aviso, hace cuántas horas]
  const diaLargo = (n: number) => new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(day(n))
  const AVISOS: [string, string, number][] = [
    ['Desarrollo Web en Entorno Cliente', `Recordad que el **Examen T2** es el ${diaLargo(3)}. Entra todo el tema 1: tipos, DOM y eventos.`, 2],
    ['Desarrollo Web en Entorno Cliente', 'He subido las soluciones de los ejercicios del DOM. Repasadlas antes de empezar la práctica SPA.', 30],
    ['Desarrollo Web en Entorno Servidor', 'Mañana traed el portátil con **Node 22** instalado: empezamos la API con Express.', 20],
    ['Despliegue de Aplicaciones Web', 'Para la práctica de despliegue necesitáis una cuenta en Vercel. Creadla con vuestro GitHub antes de la próxima clase.', 50],
    ['Programación', `El examen de programación orientada a objetos es el ${diaLargo(9)}. Haced los ejercicios del tema antes.`, 5],
  ]
  const conProfesor = await prisma.asignatura.findMany({ select: { id: true, nombre: true, profesorId: true } })
  await prisma.aviso.createMany({
    data: AVISOS.map(([nombre, texto, horas]) => {
      const a = conProfesor.find((x) => x.nombre === nombre)!
      return { asignaturaId: a.id, autorId: a.profesorId, texto, creadoEn: new Date(Date.now() - horas * 3_600_000) }
    }),
  })

  // Para que la campana de la demo parezca real: lo del seed es "de hace tiempo" (fuera de los 30 días de las
  // notificaciones) salvo unas pocas novedades. Los avisos ya van fechados arriba.
  const antes = day(-40)
  await prisma.recurso.updateMany({ data: { creadoEn: antes } })
  await prisma.evaluacion.updateMany({ data: { creadoEn: antes } })
  await prisma.reto.updateMany({ data: { creadoEn: antes } })
  await prisma.herramienta.updateMany({ data: { creadoEn: antes } })
  await prisma.recurso.updateMany({ where: { titulo: 'Qué pasa cuando escribes una URL' }, data: { creadoEn: day(-1) } })
  await prisma.evaluacion.updateMany({ where: { titulo: 'Práctica SPA' }, data: { creadoEn: day(-3) } })
  await prisma.reto.updateMany({ where: { titulo: 'Game jam de invierno' }, data: { creadoEn: day(-2) } })
  await prisma.tarea.updateMany({ data: { creadoEn: antes } })
  await prisma.tarea.updateMany({ where: { titulo: 'Práctica · Landing accesible' }, data: { creadoEn: day(-4) } })
  await prisma.herramienta.updateMany({ where: { nombre: 'Ollama' }, data: { creadoEn: new Date(Date.now() - 6 * 3_600_000) } })

  // Dos solicitudes pendientes en 2º DAW, para enseñar cómo las acepta la tutora
  for (const nombre of ['Rubén', 'Lola']) {
    await prisma.usuario.create({ data: { nombre, email: `${slug(nombre)}@dawhub.dev`, rol: 'alumno', passwordHash, claseId: segundo.id } })
  }

  await prisma.propuesta.create({
    data: {
      titulo: 'Bot de Discord para dudas de clase', descripcionMd: 'Un bot que responda dudas frecuentes.',
      tecnologias: ['Node', 'discord.js'], autorId: alumnos[0].id,
      interesados: { create: [{ usuarioId: alumnos[1].id }, { usuarioId: alumnos[2].id }] },
    },
  })

  await prisma.oferta.createMany({
    data: [
      { titulo: 'Prácticas Frontend', empresa: 'Acme Tech', url: 'https://example.com/oferta-1', ubicacion: 'Madrid (híbrido)', tipo: 'practicas', autorId: alumnos[3].id, aprobada: true },
      { titulo: 'Junior Fullstack', empresa: 'Startup X', url: 'https://example.com/oferta-2', tipo: 'empleo', autorId: alumnos[4].id },
    ],
  })

  console.log(`Cuentas reales conservadas: ${await prisma.usuario.count({ where: { NOT: DEMO } })}`)
  console.log(`Seed OK. Usuarios: admin@dawhub.dev, ana@dawhub.dev (tutora de 2º), luis@dawhub.dev (tutor de 1º), lucia@ (2º), alba@ (1º)… (contraseña: ${process.env.SEED_PASSWORD ? 'la de SEED_PASSWORD' : password}). Códigos de clase: DAW226 (2º) y DAW126 (1º)`)
}

main().finally(() => prisma.$disconnect())
