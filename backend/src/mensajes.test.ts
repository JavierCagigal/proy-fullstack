import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { prisma } from './db.js'
import { usuariosDeTest } from './test-helpers.js'

vi.mock('./storage.js', async (original) => ({
  ...(await original<typeof import('./storage.js')>()),
  hayStorage: () => true,
  urlDeSubida: vi.fn(async (path: string) => `https://storage.test/subir/${path}`),
  urlDeDescarga: vi.fn(async (path: string) => `https://storage.test/bajar/${path}`),
}))

const { conSesion, limpiar } = usuariosDeTest('test-mensajes.dawhub')
beforeAll(limpiar)
afterAll(limpiar)

describe('mensajes privados', () => {
  it('solo entre gente de la misma clase; texto y archivo; al abrir la conversación pasa a leído', async () => {
    const ana = await conSesion('alumno')
    const beto = await conSesion('alumno')
    const profe = await conSesion('profesor')
    const deFuera = await conSesion('alumno', { fuera: true })
    const tutor2 = await conSesion('profesor', { fuera: true })
    const otra = await prisma.clase.create({ data: { nombre: 'Otra', codigo: `M${crypto.randomUUID().slice(0, 5).toUpperCase()}`, tutorId: tutor2.u.id } })
    await prisma.usuario.update({ where: { id: deFuera.u.id }, data: { claseId: otra.id, aceptado: true } })

    // Contactos: compañeros y profesores de su clase, nunca de otra
    const { contactos } = (await ana.agent.get('/api/mensajes').expect(200)).body
    const ids = contactos.map((c: any) => c.id)
    expect(ids).toEqual(expect.arrayContaining([beto.u.id, profe.u.id]))
    expect(ids).not.toContain(deFuera.u.id)
    expect(JSON.stringify(contactos)).not.toContain('@test-mensajes') // sin emails
    await ana.agent.post(`/api/mensajes/${deFuera.u.id}`).send({ texto: 'Hola' }).expect(403)
    await ana.agent.get(`/api/mensajes/${deFuera.u.id}`).expect(404)

    await ana.agent.post(`/api/mensajes/${beto.u.id}`).send({ texto: '  ' }).expect(400)
    await ana.agent.post(`/api/mensajes/${beto.u.id}`).send({ texto: '¿Me pasas los apuntes?' }).expect(201)
    await ana.agent.post(`/api/mensajes/${beto.u.id}`).send({ archivo: { nombre: 'virus.exe', bytes: 10 } }).expect(400)
    const conArchivo = (await ana.agent.post(`/api/mensajes/${beto.u.id}`).send({ texto: 'Toma', archivo: { nombre: 'Tema 1.pdf', bytes: 2048 } }).expect(201)).body
    expect(conArchivo.uploadUrl).toMatch(/^https:\/\/storage\.test\/subir\/mensajes\/\d+\/.+-Tema_1\.pdf$/)

    // Beto tiene 2 sin leer, también en la campana; al abrir la conversación, a 0
    const deBeto = (await beto.agent.get('/api/mensajes').expect(200)).body.conversaciones.find((c: any) => c.con.id === ana.u.id)
    expect(deBeto).toMatchObject({ noLeidos: 2, ultimo: { texto: 'Toma', archivoNombre: 'Tema 1.pdf', mio: false } })
    expect((await beto.agent.get('/api/notificaciones').expect(200)).body.mensajesSinLeer).toBe(2)
    const conversacion = (await beto.agent.get(`/api/mensajes/${ana.u.id}`).expect(200)).body
    expect(conversacion.mensajes.map((m: any) => m.texto)).toEqual(['¿Me pasas los apuntes?', 'Toma'])
    expect(conversacion.puedeEscribir).toBe(true)
    expect((await beto.agent.get('/api/notificaciones').expect(200)).body.mensajesSinLeer).toBe(0)

    // El archivo solo lo descargan los dos de la conversación
    const id = conArchivo.mensaje.id
    await beto.agent.get(`/api/mensajes/archivo/${id}`).expect(302)
    await profe.agent.get(`/api/mensajes/archivo/${id}`).expect(404)

    // Un alumno puede escribir a su profesor y el profesor contestar
    await ana.agent.post(`/api/mensajes/${profe.u.id}`).send({ texto: 'Una duda del examen' }).expect(201)
    await profe.agent.post(`/api/mensajes/${ana.u.id}`).send({ texto: 'Dime' }).expect(201)
  })
})
