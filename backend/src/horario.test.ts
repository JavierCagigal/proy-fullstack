import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from './db.js'
import { usuariosDeTest } from './test-helpers.js'

const { clase, conSesion, limpiar } = usuariosDeTest('test-horario.dawhub')
beforeAll(limpiar)
afterAll(limpiar)

describe('horario', () => {
  it('el profesor pone las horas de su asignatura, sin choques; la clase ve su horario y cada profesor el suyo', async () => {
    const profe = await conSesion('profesor')
    const otroProfe = await conSesion('profesor')
    const alumno = await conSesion('alumno')
    const claseId = (await clase()).id
    const a = await prisma.asignatura.create({ data: { nombre: 'Servidor', curso: 'x', claseId, profesorId: profe.u.id } })
    const b = await prisma.asignatura.create({ data: { nombre: 'Cliente', curso: 'x', claseId, profesorId: otroProfe.u.id } })
    const sesion = (id: number) => `/api/asignaturas/${id}/sesiones`

    await alumno.agent.post(sesion(a.id)).send({ dia: 1, inicio: '08:30', fin: '09:25' }).expect(403)
    await otroProfe.agent.post(sesion(a.id)).send({ dia: 1, inicio: '08:30', fin: '09:25' }).expect(403)
    await profe.agent.post(sesion(a.id)).send({ dia: 6, inicio: '08:30', fin: '09:25' }).expect(400) // sábado
    await profe.agent.post(sesion(a.id)).send({ dia: 1, inicio: '09:25', fin: '08:30' }).expect(400)
    const s = (await profe.agent.post(sesion(a.id)).send({ dia: 1, inicio: '08:30', fin: '09:25', aula: 'Aula 2.1' }).expect(201)).body
    expect(s).toMatchObject({ dia: 1, inicio: '08:30', aula: 'Aula 2.1', asignatura: { nombre: 'Servidor' } })

    // La clase no puede tener dos asignaturas a la vez
    expect((await otroProfe.agent.post(sesion(b.id)).send({ dia: 1, inicio: '09:00', fin: '10:00' }).expect(409)).body.error).toContain('La clase ya tiene Servidor')
    await otroProfe.agent.post(sesion(b.id)).send({ dia: 1, inicio: '09:25', fin: '10:20' }).expect(201) // justo después, sí

    expect((await alumno.agent.get('/api/horario').expect(200)).body.map((x: any) => x.asignatura.nombre)).toEqual(['Servidor', 'Cliente'])
    expect((await profe.agent.get('/api/horario').expect(200)).body.map((x: any) => x.asignatura.nombre)).toEqual(['Servidor'])

    await otroProfe.agent.delete(`/api/sesiones/${s.id}`).expect(403)
    await profe.agent.delete(`/api/sesiones/${s.id}`).expect(204)
  })
})
