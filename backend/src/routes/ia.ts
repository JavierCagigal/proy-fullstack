// IA de Commit, en dos sitios:
// - "Pregúntale a los apuntes" en cada asignatura: contesta solo con los apuntes publicados de esa asignatura.
// - El asistente general (en Hoy): conoce tu agenda (horario, exámenes con su %, retos, avisos y, si eres alumno, tus notas)
//   y los apuntes de todas tus asignaturas.
// Dos modos: en el servidor (Claude, con la clave de la plataforma y un límite diario por usuario) o en el ordenador del alumno
// (su Ollama): para ese, el navegador pide aquí el contexto y habla él con localhost.
import Anthropic from '@anthropic-ai/sdk'
import { Router, type Request, type Response } from 'express'
import { requireRol, type UsuarioSesion } from '../auth.js'
import { prisma } from '../db.js'
import { idDe, texto } from '../validar.js'
import { publicados } from './asignaturas.js'
import { enClases, misAsignaturas, misClases, veoAsignatura } from './clases.js'
import { media } from './evaluaciones.js'

export const iaRouter = Router()

const MODELO = 'claude-haiku-5-5' // barato y rápido: para responder con unos apuntes y una agenda basta (decidido con el equipo)
const PREGUNTAS_AL_DIA = 10 // entre el asistente y los paneles de las asignaturas
const MAX_APUNTES = 120_000 // caracteres; si los apuntes pasan de aquí, se avisa de que no se han usado todos

const hayClave = () => !!process.env.ANTHROPIC_API_KEY

/** Qué modos hay: el del servidor solo si está la clave en Vercel. */
iaRouter.get('/ia/config', requireRol(), (_req, res) => {
  res.json({ servidor: hayClave(), preguntasAlDia: PREGUNTAS_AL_DIA })
})

const REGLAS = `Responde en español, tuteando, en pocas frases (máximo unas 150 palabras). Usa Markdown sencillo y bloques de código si ayudan.
Si usas un apunte, indica al final entre corchetes su título, por ejemplo: [Tipos básicos].`

/** Los apuntes publicados de esas asignaturas, como texto (hasta MAX_APUNTES). Lo oculto nunca llega a la IA. */
async function apuntesDe(asignaturaIds: number[]) {
  const recursos = await prisma.recurso.findMany({
    where: { tema: { asignaturaId: { in: asignaturaIds } }, ...publicados() },
    orderBy: [{ tema: { asignatura: { nombre: 'asc' } } }, { tema: { orden: 'asc' } }, { creadoEn: 'asc' }],
    select: { titulo: true, contenidoMd: true, url: true, tema: { select: { titulo: true, asignatura: { select: { nombre: true } } } } },
  })
  let texto = ''
  const fuentes: string[] = []
  let incompleto = false
  for (const r of recursos) {
    const bloque = `## ${r.titulo} (${r.tema!.asignatura.nombre}, tema: ${r.tema!.titulo})\n${r.contenidoMd ?? ''}${r.url ? `\nEnlace: ${r.url}` : ''}\n\n`
    if (texto.length + bloque.length > MAX_APUNTES) { incompleto = true; continue }
    texto += bloque
    fuentes.push(r.titulo)
  }
  return { texto: texto || '(Todavía no hay apuntes publicados.)', fuentes, incompleto }
}

type Contexto = { sistema: Anthropic.TextBlockParam[]; fuentes: string[]; incompleto: boolean }

/** Asignatura: instrucciones y sus apuntes (o responde 404 si no es de tus clases). */
async function contextoAsignatura(req: Request, res: Response): Promise<Contexto | undefined> {
  const a = await prisma.asignatura.findUnique({ where: { id: idDe(req.params.id) }, select: { id: true, nombre: true, claseId: true, profesorId: true } })
  if (!a || !(await veoAsignatura(req.usuario!, a))) return void res.status(404).json({ error: 'Esa asignatura no existe' })
  const apuntes = await apuntesDe([a.id])
  return {
    sistema: [{ type: 'text', text: `Eres el asistente de la asignatura «${a.nombre}» en Commit, una plataforma de clase de informática. Respondes a alumnos.
Usa SOLO la información de los apuntes que hay entre <apuntes> y </apuntes>. Si la respuesta no está en ellos, dilo claramente y sugiere preguntárselo al profesor; no te la inventes.
${REGLAS}

<apuntes>
${apuntes.texto}
</apuntes>`, cache_control: { type: 'ephemeral' } }],
    fuentes: apuntes.fuentes, incompleto: apuntes.incompleto,
  }
}

const TIPO = { examen: 'Examen', practica: 'Práctica', proyecto: 'Proyecto' }
const DIAS = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes']
const fechaLarga = (d: Date) => new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' }).format(d)

/** Asistente general: instrucciones y apuntes de todas tus asignaturas (fijo, con caché) y tu agenda de hoy (cambia, sin caché). */
async function contextoGeneral(u: UsuarioSesion): Promise<Contexto> {
  const deMisClases = enClases(await misClases(u)) // retos: son de toda la clase
  const misAsig = await misAsignaturas(u)
  const ahora = new Date()
  const [asignaturas, evaluaciones, retos, avisos, sesiones] = await Promise.all([
    prisma.asignatura.findMany({ where: misAsig, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true, profesor: { select: { nombre: true } } } }),
    prisma.evaluacion.findMany({ where: { asignatura: misAsig, fecha: { gte: new Date(ahora.getTime() - 30 * 86_400_000) } }, orderBy: { fecha: 'asc' }, select: { titulo: true, tipo: true, fecha: true, peso: true, asignatura: { select: { nombre: true } } } }),
    prisma.reto.findMany({ where: { ...deMisClases, fin: { gte: ahora } }, orderBy: { inicio: 'asc' }, select: { titulo: true, inicio: true, fin: true } }),
    prisma.aviso.findMany({ where: { asignatura: misAsig, creadoEn: { gte: new Date(ahora.getTime() - 21 * 86_400_000) } }, orderBy: { creadoEn: 'desc' }, take: 15, select: { texto: true, creadoEn: true, asignatura: { select: { nombre: true } } } }),
    prisma.sesion.findMany({
      where: u.rol === 'alumno' ? { asignatura: { claseId: u.claseId! } } : u.rol === 'profesor' ? { asignatura: { profesorId: u.id } } : {},
      orderBy: [{ dia: 'asc' }, { inicio: 'asc' }], select: { dia: true, inicio: true, fin: true, aula: true, asignatura: { select: { nombre: true } } },
    }),
  ])
  const apuntes = await apuntesDe(asignaturas.map((a) => a.id))

  // Notas y asistencia: solo las tuyas y solo si eres alumno
  let notas = ''
  if (u.rol === 'alumno') {
    const [conNotas, faltas] = await Promise.all([
      prisma.asignatura.findMany({
        where: { claseId: u.claseId!, evaluaciones: { some: {} } }, orderBy: { nombre: 'asc' },
        select: { nombre: true, evaluaciones: { orderBy: { fecha: 'asc' }, select: { titulo: true, peso: true, notas: { where: { alumnoId: u.id }, select: { nota: true } } } } },
      }),
      prisma.falta.groupBy({ by: ['tipo'], where: { alumnoId: u.id }, _count: true }),
    ])
    notas = `\n\nTUS NOTAS (cada evaluación vale un % de la nota final; la nota final es la suma de nota × % / 100):\n${conNotas.map((a) => {
      const evs = a.evaluaciones.map((e) => ({ ...e, nota: e.notas[0]?.nota ?? null }))
      const m = media(evs)
      return `- ${a.nombre}: ${evs.map((e) => `${e.titulo} (${e.peso} %): ${e.nota ?? 'sin nota'}`).join('; ')}. Media de lo evaluado: ${m ?? '—'}`
    }).join('\n') || '(Sin notas todavía.)'}\nTU ASISTENCIA: ${faltas.map((f) => `${f._count} ${f.tipo}`).join(', ') || 'sin faltas ni retrasos'}.`
  }

  const agenda = `TU AGENDA (${u.nombre}, ${u.rol}${u.clase ? ` de ${u.clase.nombre}` : ''}). Ahora es ${fechaLarga(ahora)}.

ASIGNATURAS: ${asignaturas.map((a) => `${a.nombre} (${a.profesor.nombre})`).join('; ') || 'ninguna'}.

HORARIO SEMANAL:
${sesiones.map((s) => `- ${DIAS[s.dia]} ${s.inicio}-${s.fin}: ${s.asignatura.nombre}${s.aula ? ` (${s.aula})` : ''}`).join('\n') || '(Sin horario.)'}

EXÁMENES Y ENTREGAS (desde hace 30 días):
${evaluaciones.map((e) => `- ${fechaLarga(e.fecha)}: ${TIPO[e.tipo]} «${e.titulo}» de ${e.asignatura.nombre}, vale el ${e.peso} %`).join('\n') || '(Ninguno.)'}

RETOS (abiertos y próximos):
${retos.map((r) => `- «${r.titulo}»: del ${fechaLarga(r.inicio)} al ${fechaLarga(r.fin)}`).join('\n') || '(Ninguno.)'}

AVISOS RECIENTES DE LOS PROFESORES:
${avisos.map((a) => `- ${a.asignatura.nombre}, ${fechaLarga(a.creadoEn)}: ${a.texto}`).join('\n') || '(Ninguno.)'}${notas}`

  return {
    sistema: [
      // Lo fijo primero, con la caché: las preguntas siguientes reutilizan los apuntes
      { type: 'text', text: `Eres el asistente de Commit, una plataforma de clase de informática. Ayudas a una persona con sus clases: sus exámenes y entregas, su horario, sus notas y las dudas sobre sus asignaturas.
Usa SOLO la información de su agenda (más abajo) y de los apuntes entre <apuntes> y </apuntes>. Si algo no está, dilo y sugiere preguntárselo al profesor; no te lo inventes.
Para cuentas con notas usa el % de cada evaluación: la nota final es la suma de nota × % / 100.
${REGLAS}

<apuntes>
${apuntes.texto}
</apuntes>`, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: agenda }, // cambia con la hora y con cada nota: después de la caché
    ],
    fuentes: apuntes.fuentes, incompleto: apuntes.incompleto,
  }
}

/** Para el modo local: el navegador recibe lo mismo que usaría el servidor y se lo pasa a su Ollama. */
const comoTexto = (c: Contexto) => ({ sistema: c.sistema.map((b) => b.text).join('\n\n'), fuentes: c.fuentes, incompleto: c.incompleto })
iaRouter.get('/asignaturas/:id/ia/contexto', requireRol(), async (req, res) => {
  const c = await contextoAsignatura(req, res)
  if (c) res.json(comoTexto(c))
})
iaRouter.get('/ia/contexto', requireRol(), async (req, res) => {
  res.json(comoTexto(await contextoGeneral(req.usuario!)))
})

/** Modo servidor: pregunta a Claude con la clave de la plataforma (y cuenta la pregunta para el límite diario). */
async function preguntar(req: Request, res: Response, contexto: (req: Request, res: Response) => Promise<Contexto | undefined>) {
  if (!hayClave()) return void res.status(503).json({ error: 'La IA del servidor no está activada. Usa el modo local con Ollama.' })
  const pregunta = texto(req.body?.pregunta)
  if (!pregunta) return void res.status(400).json({ error: 'Escribe tu pregunta' })
  if (pregunta.length > 1000) return void res.status(400).json({ error: 'La pregunta tiene un máximo de 1000 caracteres' })
  const c = await contexto(req, res)
  if (!c) return
  const usadas = await prisma.usoIA.count({ where: { usuarioId: req.usuario!.id, creadoEn: { gte: new Date(Date.now() - 86_400_000) } } })
  if (usadas >= PREGUNTAS_AL_DIA) return void res.status(429).json({ error: `Has hecho las ${PREGUNTAS_AL_DIA} preguntas de hoy. Mañana más, o usa el modo local.` })
  await prisma.usoIA.create({ data: { usuarioId: req.usuario!.id } })

  try {
    const respuesta = await new Anthropic().messages.create({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: 'low' }, // respuestas cortas sobre unos apuntes y una agenda: no hace falta pensar mucho
      system: c.sistema,
      messages: [{ role: 'user', content: pregunta }],
    })
    if (respuesta.stop_reason === 'refusal') return void res.status(422).json({ error: 'La IA no puede responder a esa pregunta. Prueba a reformularla.' })
    const textoRespuesta = respuesta.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim()
    res.json({ respuesta: textoRespuesta, fuentes: c.fuentes, incompleto: c.incompleto, quedan: PREGUNTAS_AL_DIA - usadas - 1 })
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return void res.status(429).json({ error: 'La IA está saturada. Prueba en un minuto.' })
    if (err instanceof Anthropic.AuthenticationError) return void res.status(503).json({ error: 'La clave de la IA del servidor no es válida.' })
    if (err instanceof Anthropic.APIError) return void res.status(502).json({ error: 'La IA no ha respondido. Prueba otra vez.' })
    throw err
  }
}

iaRouter.post('/asignaturas/:id/ia', requireRol(), (req, res) => preguntar(req, res, contextoAsignatura))
iaRouter.post('/ia', requireRol(), (req, res) => preguntar(req, res, async (r) => contextoGeneral(r.usuario!)))
