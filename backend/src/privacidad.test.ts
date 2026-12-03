import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app from './app.js'
import { prisma } from './db.js'
import { PASSWORD, usuariosDeTest } from './test-helpers.js'

const { clase, conSesion, limpiar } = usuariosDeTest('test-privacidad.dawhub')
beforeAll(limpiar)
afterAll(limpiar)

describe('tus datos (RGPD)', () => {
  it('descargas un JSON con tu perfil, tus notas y tus mensajes; solo con sesión', async () => {
    await request(app).get('/api/me/datos').expect(401)
    const alumno = await conSesion('alumno')
    const otro = await conSesion('alumno')
    const profe = await conSesion('profesor')
    const a = await prisma.asignatura.create({ data: { nombre: 'Cliente', curso: 'x', claseId: (await clase()).id, profesorId: profe.u.id } })
    const ev = await prisma.evaluacion.create({ data: { asignaturaId: a.id, titulo: 'Examen T1', tipo: 'examen', fecha: new Date(), peso: 40 } })
    await prisma.nota.create({ data: { evaluacionId: ev.id, alumnoId: alumno.u.id, nota: 7.5, comentario: 'Bien' } })
    await alumno.agent.post(`/api/mensajes/${otro.u.id}`).send({ texto: 'Hola' }).expect(201)

    const res = await alumno.agent.get('/api/me/datos').expect(200)
    expect(res.headers['content-disposition']).toContain('commit-mis-datos.json')
    expect(res.body.perfil).toMatchObject({ email: alumno.u.email, rol: 'alumno' })
    expect(res.body.perfil.passwordHash).toBeUndefined()
    expect(res.body.notas).toEqual([expect.objectContaining({ asignatura: 'Cliente', evaluacion: 'Examen T1', nota: 7.5, vale: '40 %' })])
    expect(res.body.mensajes).toEqual([expect.objectContaining({ de: alumno.u.nombre, texto: 'Hola' })])
  })

  it('un alumno borra su cuenta y desaparece con lo suyo; quien tiene asignaturas a su nombre, no', async () => {
    const alumno = await conSesion('alumno')
    const otro = await conSesion('alumno')
    await prisma.recurso.create({ data: { tipo: 'skill', titulo: 'Skill mía', url: 'https://skills.sh/x/y/z', categoria: 'calidad', autorId: alumno.u.id } })
    await alumno.agent.post(`/api/mensajes/${otro.u.id}`).send({ texto: 'Adiós' }).expect(201)

    await alumno.agent.delete('/api/me').expect(204)
    expect(await prisma.usuario.findUnique({ where: { id: alumno.u.id } })).toBeNull()
    expect(await prisma.recurso.count({ where: { autorId: alumno.u.id } })).toBe(0)
    expect(await prisma.mensaje.count({ where: { deId: alumno.u.id } })).toBe(0)
    await alumno.agent.get('/api/me').expect(401) // la sesión se cierra
    await request(app).post('/api/auth/login').send({ email: alumno.u.email, password: PASSWORD }).expect(401)

    const profe = await conSesion('profesor')
    await prisma.asignatura.create({ data: { nombre: 'Suya', curso: 'x', claseId: (await clase()).id, profesorId: profe.u.id } })
    expect((await profe.agent.delete('/api/me').expect(409)).body.error).toContain('pide al admin')
  })
})
