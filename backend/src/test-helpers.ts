// Utilidades para los tests de la API: crean usuarios propios del test y los borran al acabar.
import { randomUUID } from 'node:crypto'
import { hash } from 'bcryptjs'
import request from 'supertest'
import app from './app.js'
import { prisma } from './db.js'

export const PASSWORD = 'secreta123'

/** Un dominio de email por archivo de test, para poder borrar solo lo suyo. */
export function usuariosDeTest(dominio: string) {
  let i = 0
  const email = (n: string) => `${n}-${Date.now()}-${i++}@${dominio}`

  /** La clase de este archivo de test (con su propio tutor), creada la primera vez que hace falta. */
  let claseDelTest: Promise<{ id: number; codigo: string; tutorId: number }> | undefined
  const clase = () => (claseDelTest ??= (async () => {
    const tutor = await prisma.usuario.create({ data: { nombre: 'Tutor', email: email('tutor'), rol: 'profesor', passwordHash: await hash(PASSWORD, 4) } })
    return prisma.clase.create({ data: { nombre: `Clase ${dominio}`, codigo: `T${randomUUID().slice(0, 5).toUpperCase()}`, tutorId: tutor.id } })
  })())

  /**
   * Crea un usuario con ese rol y devuelve un agente de Supertest con su sesión iniciada.
   * Los alumnos, ya aceptados en la clase del test; los profesores, asignados a ella (salvo `{ fuera: true }`).
   */
  async function conSesion(rol: 'admin' | 'profesor' | 'alumno', { fuera = false } = {}) {
    const enClase = rol === 'alumno' && !fuera ? { claseId: (await clase()).id, aceptado: true } : {}
    const u = await prisma.usuario.create({ data: { nombre: rol, email: email(rol), rol, passwordHash: await hash(PASSWORD, 4), ...enClase } })
    if (rol === 'profesor' && !fuera) await prisma.claseProfesor.create({ data: { claseId: (await clase()).id, profesorId: u.id } })
    const agent = request.agent(app)
    await agent.post('/api/auth/login').send({ email: u.email, password: PASSWORD }).expect(200)
    return { agent, u }
  }

  /** Sesión del tutor de la clase del test. */
  async function comoTutor() {
    const tutor = await prisma.usuario.findUniqueOrThrow({ where: { id: (await clase()).tutorId } })
    const agent = request.agent(app)
    await agent.post('/api/auth/login').send({ email: tutor.email, password: PASSWORD }).expect(200)
    return agent
  }

  /** Borra lo creado por los usuarios de este dominio (sus asignaturas arrastran temas y recursos). */
  async function limpiar() {
    const suyos = { endsWith: `@${dominio}` }
    await prisma.intentoLogin.deleteMany({ where: { email: suyos } })
    await prisma.mensaje.deleteMany({ where: { OR: [{ de: { email: suyos } }, { para: { email: suyos } }] } })
    await prisma.reto.deleteMany({ where: { creadoPor: { email: suyos } } })
    await prisma.oferta.deleteMany({ where: { autor: { email: suyos } } })
    await prisma.asignatura.deleteMany({ where: { profesor: { email: suyos } } })
    await prisma.recurso.deleteMany({ where: { autor: { email: suyos } } })
    await prisma.clase.deleteMany({ where: { tutor: { email: suyos } } })
    await prisma.usuario.deleteMany({ where: { email: suyos } })
    claseDelTest = undefined
  }

  return { email, clase, comoTutor, conSesion, limpiar }
}
