import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from './db.js'
import { usuariosDeTest } from './test-helpers.js'

const { clase, conSesion, limpiar } = usuariosDeTest('test-asistencia.dawhub')
beforeAll(limpiar)
afterAll(limpiar)

describe('pasar lista', () => {
  it('el profesor marca faltas en su hora de clase; el alumno ve las suyas por asignatura', async () => {
    const profe = await conSesion('profesor')
    const otroProfe = await conSesion('profesor')
    const ana = await conSesion('alumno')
    const beto = await conSesion('alumno')
    const a = await prisma.asignatura.create({ data: { nombre: 'Servidor', curso: 'x', claseId: (await clase()).id, profesorId: profe.u.id } })
    const lunes = await prisma.sesion.create({ data: { asignaturaId: a.id, dia: 1, inicio: '08:30', fin: '09:25' } })
    const lista = `/api/sesiones/${lunes.id}/lista`

    await ana.agent.get(`${lista}?fecha=2026-12-07`).expect(403)
    await otroProfe.agent.get(`${lista}?fecha=2026-12-07`).expect(403)
    await profe.agent.get(`${lista}?fecha=2026-12-08`).expect(400) // el 8 es martes y la clase es los lunes
    const vacia = (await profe.agent.get(`${lista}?fecha=2026-12-07`).expect(200)).body
    expect(vacia.alumnos.map((x: any) => x.tipo)).toEqual(vacia.alumnos.map(() => null)) // al principio, todos presentes

    await profe.agent.put(`${lista}/${ana.u.id}`).send({ fecha: '2026-12-07', tipo: 'falta' }).expect(204)
    await profe.agent.put(`${lista}/${beto.u.id}`).send({ fecha: '2026-12-07', tipo: 'retraso' }).expect(204)
    await profe.agent.put(`${lista}/${beto.u.id}`).send({ fecha: '2026-12-07', tipo: 'dormido' }).expect(400)
    await profe.agent.put(`${lista}/${ana.u.id}`).send({ fecha: '2026-12-14', tipo: 'falta' }).expect(204)
    await profe.agent.put(`${lista}/${ana.u.id}`).send({ fecha: '2026-12-14', tipo: 'justificada' }).expect(204) // la justifica
    const marcada = (await profe.agent.get(`${lista}?fecha=2026-12-07`).expect(200)).body
    expect(marcada.alumnos.find((x: any) => x.id === ana.u.id).tipo).toBe('falta')

    const deAna = (await ana.agent.get('/api/asistencia').expect(200)).body
    expect(deAna).toEqual([expect.objectContaining({ asignatura: { id: a.id, nombre: 'Servidor' }, falta: 1, retraso: 0, justificada: 1 })])
    expect(deAna[0].dias.map((d: any) => d.fecha)).toEqual(['2026-12-14', '2026-12-07'])

    await profe.agent.put(`${lista}/${beto.u.id}`).send({ fecha: '2026-12-07', tipo: null }).expect(204) // al final sí vino
    expect((await beto.agent.get('/api/asistencia').expect(200)).body).toEqual([])
  })
})
