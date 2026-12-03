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
    beta = { messages: { create: async (params: any) => {
      llamada.ultima = params
      return { stop_reason: llamada.stop, content: [{ type: 'text', text: 'Con `const` no se puede reasignar. [Tipos básicos]' }] }
    } } }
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
    expect(res).toMatchObject({ respuesta: expect.stringContaining('const'), fuentes: ['Tipos básicos'], quedan: 19 })
    // Los apuntes van en el system con caché, y con fallback si el modelo rechaza
    expect(llamada.ultima).toMatchObject({ model: 'claude-opus-5-5', fallbacks: 'default', system: [{ cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content: '¿let o const?' }] })

    llamada.stop = 'refusal'
    await alumno.agent.post(`/api/asignaturas/${a.id}/ia`).send({ pregunta: 'otra' }).expect(422)

    await prisma.usoIA.createMany({ data: Array.from({ length: 20 }, () => ({ usuarioId: alumno.u.id })) })
    expect((await alumno.agent.post(`/api/asignaturas/${a.id}/ia`).send({ pregunta: 'una más' }).expect(429)).body.error).toContain('20 preguntas')
  })
})
