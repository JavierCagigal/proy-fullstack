// "Pregúntale a los apuntes": la IA contesta usando solo los apuntes publicados de una asignatura.
// Dos modos: en el servidor (Claude, con nuestra clave y un límite diario por usuario) o en el ordenador del alumno
// (su Ollama local): para ese, el navegador pide aquí el contexto y habla él con localhost.
import Anthropic from '@anthropic-ai/sdk'
import { Router, type Request, type Response } from 'express'
import { requireRol } from '../auth.js'
import { prisma } from '../db.js'
import { idDe, texto } from '../validar.js'
import { publicados } from './asignaturas.js'
import { misClases, veo } from './clases.js'

export const iaRouter = Router()

const MODELO = 'claude-opus-5-5'
const PREGUNTAS_AL_DIA = 20
const MAX_APUNTES = 60_000 // caracteres; si los apuntes pasan de aquí, se avisa de que no se han usado todos

const hayClave = () => !!process.env.ANTHROPIC_API_KEY

/** Qué modos hay: el del servidor solo si está la clave en Vercel. */
iaRouter.get('/ia/config', requireRol(), (_req, res) => {
  res.json({ servidor: hayClave(), preguntasAlDia: PREGUNTAS_AL_DIA })
})

/** Las instrucciones y los apuntes publicados de la asignatura (o responde 404 si no es de tus clases). */
async function contexto(req: Request, res: Response) {
  const a = await prisma.asignatura.findUnique({ where: { id: idDe(req.params.id) }, select: { id: true, nombre: true, claseId: true } })
  if (!a || !veo(await misClases(req.usuario!), a.claseId)) return void res.status(404).json({ error: 'Esa asignatura no existe' })
  const recursos = await prisma.recurso.findMany({
    where: { tema: { asignaturaId: a.id }, ...publicados() },
    orderBy: [{ tema: { orden: 'asc' } }, { creadoEn: 'asc' }],
    select: { titulo: true, tipo: true, contenidoMd: true, url: true, tema: { select: { titulo: true } } },
  })
  let apuntes = ''
  const usados: string[] = []
  let incompleto = false
  for (const r of recursos) {
    const bloque = `## ${r.titulo} (tema: ${r.tema!.titulo})\n${r.contenidoMd ?? ''}${r.url ? `\nEnlace: ${r.url}` : ''}\n\n`
    if (apuntes.length + bloque.length > MAX_APUNTES) { incompleto = true; continue }
    apuntes += bloque
    usados.push(r.titulo)
  }
  // Las instrucciones no cambian entre preguntas: así la caché de prompt reutiliza los apuntes
  const sistema = `Eres el asistente de la asignatura «${a.nombre}» en Commit, una plataforma de clase de informática. Respondes a alumnos.
Usa SOLO la información de los apuntes que hay entre <apuntes> y </apuntes>. Si la respuesta no está en ellos, dilo claramente y sugiere preguntárselo al profesor; no te la inventes.
Responde en español, tuteando, en pocas frases (máximo unas 150 palabras). Usa Markdown sencillo y bloques de código si ayudan.
Al final, indica entre corchetes el título del apunte o apuntes en los que te has basado, por ejemplo: [Tipos básicos].

<apuntes>
${apuntes || '(Esta asignatura todavía no tiene apuntes publicados.)'}
</apuntes>`
  return { asignatura: a, sistema, fuentes: usados, incompleto }
}

/** Para el modo local: el navegador recibe lo mismo que usaría el servidor y se lo pasa a su Ollama. */
iaRouter.get('/asignaturas/:id/ia/contexto', requireRol(), async (req, res) => {
  const c = await contexto(req, res)
  if (c) res.json({ sistema: c.sistema, fuentes: c.fuentes, incompleto: c.incompleto })
})

/** Modo servidor: pregunta a Claude con la clave de la plataforma. */
iaRouter.post('/asignaturas/:id/ia', requireRol(), async (req, res) => {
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
    const respuesta = await new Anthropic().beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      output_config: { effort: 'low' }, // respuestas cortas sobre unos apuntes: no hace falta pensar mucho
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // si el modelo rechaza la pregunta, la API la reintenta sola con otro
      system: [{ type: 'text', text: c.sistema, cache_control: { type: 'ephemeral' } }], // los apuntes se reutilizan de la caché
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
})
