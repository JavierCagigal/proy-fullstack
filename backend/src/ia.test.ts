import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { prisma } from './db.js'
import { usuariosDeTest } from './test-helpers.js'

// Claude simulado: devuelve lo que le pidamos y guarda la última petición
const llamada = vi.hoisted(() => ({ ultima: null as any, stop: 'end_turn' }))
vi.mock('@anthropic-ai/sdk', () => {
  class APIError extends Error {}
  class Anthropic {
    static APIError = APIError
    static RateLimitError = class extends APIError {}
    static AuthenticationError = class extends APIError {}
    messages = { create: async (params: any) => {
      llamada.ultima = params
      // Haiku 5.5 piensa por defecto: la respuesta puede empezar por un bloque de thinking
      return { stop_reason: llamada.stop, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Con `const` no se puede reasignar. [Tipos básicos]' }] }
    } }
  }
  return { default: Anthropic }
})

const { clase, conSesion, limpiar } = usuariosDeTest('test-ia.dawhub')
beforeAll(limpiar)
afterAll(limpiar)
afterEach(() => { delete process.env.ANTHROPIC_API_KEY; llamada.stop = 'end_turn' })

async function asignaturaConApuntes() {
  const profe = await conSesion('profesor')
  const a = await prisma.asignatura.create({ data: { nombre: 'Cliente', curso: 'x', claseId: (await clase()).id, profesorId: profe.u.id } })
  const t = await prisma.tema.create({ data: { asignaturaId: a.id, titulo: 'TypeScript' } })
  await prisma.recurso.create({ data: { temaId: t.id, tipo: 'apunte', titulo: 'Tipos básicos', contenidoMd: 'let se reasigna, const no.', visible: true, autorId: profe.u.id } })
  await prisma.recurso.create({ data: { temaId: t.id, tipo: 'apunte', titulo: 'Solución del examen', contenidoMd: 'SECRETO', visible: false, autorId: profe.u.id } })
  return a
}

describe('pregúntale a los apuntes', () => {
  it('el contexto lleva solo los apuntes publicados, y solo para gente de la clase', async () => {
    const a = await asignaturaConApuntes()
    const alumno = await conSesion('alumno')
    const { sistema, fuentes } = (await alumno.agent.get(`/api/asignaturas/${a.id}/ia/contexto`).expect(200)).body
    expect(sistema).toContain('let se reasigna, const no.')
    expect(sistema).not.toContain('SECRETO') // lo oculto no llega a la IA
    expect(fuentes).toEqual(['Tipos básicos'])
    // Un alumno de otra clase: como si no existiera
    const tutor2 = await conSesion('profesor', { fuera: true })
    const otra = await prisma.clase.create({ data: { nombre: 'Otra', codigo: `I${crypto.randomUUID().slice(0, 5).toUpperCase()}`, tutorId: tutor2.u.id } })
    const deFuera = await conSesion('alumno', { fuera: true })
    await prisma.usuario.update({ where: { id: deFuera.u.id }, data: { claseId: otra.id, aceptado: true } })
    await deFuera.agent.get(`/api/asignaturas/${a.id}/ia/contexto`).expect(404)
  })

  it('sin clave, el modo servidor está desactivado; con clave responde y cuenta las preguntas del día', async () => {
    const a = await asignaturaConApuntes()
    const alumno = await conSesion('alumno')
    expect((await alumno.agent.get('/api/ia/config').expect(200)).body.servidor).toBe(false)
    await alumno.agent.post(`/api/asignaturas/${a.id}/ia`).send({ pregunta: '¿let o const?' }).expect(503)

    process.env.ANTHROPIC_API_KEY = 'clave-de-test'
    await alumno.agent.post(`/api/asignaturas/${a.id}/ia`).send({ pregunta: '  ' }).expect(400)
    const res = (await alumno.agent.post(`/api/asignaturas/${a.id}/ia`).send({ pregunta: '¿let o const?' }).expect(200)).body
    expect(res).toMatchObject({ respuesta: 'Con `const` no se puede reasignar. [Tipos básicos]', fuentes: ['Tipos básicos'], quedan: 9 })
    // Haiku 5.5, esfuerzo bajo y los apuntes en el system con caché
    expect(llamada.ultima).toMatchObject({ model: 'claude-haiku-5-5', output_config: { effort: 'low' }, system: [{ cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content: '¿let o const?' }] })

    llamada.stop = 'refusal'
    await alumno.agent.post(`/api/asignaturas/${a.id}/ia`).send({ pregunta: 'otra' }).expect(422)

    await prisma.usoIA.createMany({ data: Array.from({ length: 10 }, () => ({ usuarioId: alumno.u.id })) })
    expect((await alumno.agent.post(`/api/asignaturas/${a.id}/ia`).send({ pregunta: 'una más' }).expect(429)).body.error).toContain('10 preguntas')
    await alumno.agent.post('/api/ia').send({ pregunta: 'y el asistente' }).expect(429) // el límite es compartido
  })

  it('el asistente general conoce tu agenda (exámenes con su %, horario, avisos y tus notas) y los apuntes publicados de tus asignaturas', async () => {
    const a = await asignaturaConApuntes()
    const alumno = await conSesion('alumno')
    const profe = await prisma.usuario.findFirstOrThrow({ where: { asignaturas: { some: { id: a.id } } } })
    const ev = await prisma.evaluacion.create({ data: { asignaturaId: a.id, titulo: 'Examen T2', tipo: 'examen', fecha: new Date(Date.now() + 3 * 86_400_000), peso: 30 } })
    await prisma.nota.create({ data: { evaluacionId: ev.id, alumnoId: alumno.u.id, nota: 8 } })
    await prisma.sesion.create({ data: { asignaturaId: a.id, dia: 1, inicio: '08:30', fin: '09:25', aula: 'Aula 2.1' } })
    await prisma.aviso.create({ data: { asignaturaId: a.id, autorId: profe.id, texto: 'Traed el portátil' } })

    const { sistema } = (await alumno.agent.get('/api/ia/contexto').expect(200)).body
    expect(sistema).toContain('let se reasigna, const no.') // apuntes publicados
    expect(sistema).not.toContain('SECRETO') // nunca lo oculto
    expect(sistema).toContain('Examen «Examen T2» de Cliente, vale el 30 %')
    expect(sistema).toContain('lunes 08:30-09:25: Cliente (Aula 2.1)')
    expect(sistema).toContain('Traed el portátil')
    expect(sistema).toContain('Examen T2 (30 %): 8') // sus notas
    // A un profesor no se le mandan notas de nadie
    expect((await (await conSesion('profesor')).agent.get('/api/ia/contexto').expect(200)).body.sistema).not.toContain('TUS NOTAS')

    process.env.ANTHROPIC_API_KEY = 'clave-de-test'
    await alumno.agent.post('/api/ia').send({ pregunta: '¿Qué nota necesito?' }).expect(200)
    // Lo fijo (apuntes) con caché y la agenda después, sin caché
    expect(llamada.ultima.system).toHaveLength(2)
    expect(llamada.ultima.system[0].cache_control).toEqual({ type: 'ephemeral' })
    expect(llamada.ultima.system[1].cache_control).toBeUndefined()
    expect(llamada.ultima.system[1].text).toContain('TU AGENDA')
  })
})
