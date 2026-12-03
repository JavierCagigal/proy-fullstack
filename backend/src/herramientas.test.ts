import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from './db.js'
import { usuariosDeTest } from './test-helpers.js'

const { clase, conSesion, limpiar } = usuariosDeTest('test-herramientas.dawhub')
beforeAll(limpiar)
afterAll(limpiar)

describe('herramientas de una asignatura', () => {
  it('solo su profesor las añade y las quita; la clase las ve, otra clase no', async () => {
    const profe = await conSesion('profesor')
    const otroProfe = await conSesion('profesor')
    const alumno = await conSesion('alumno')
    const a = await prisma.asignatura.create({ data: { nombre: 'Bases de datos', curso: '1º', profesorId: profe.u.id, claseId: (await clase()).id } })
    const ruta = `/api/asignaturas/${a.id}/herramientas`

    await alumno.agent.post(ruta).send({ nombre: 'DBeaver', url: 'https://dbeaver.io/download/' }).expect(403)
    await otroProfe.agent.post(ruta).send({ nombre: 'DBeaver', url: 'https://dbeaver.io/download/' }).expect(403)
    await profe.agent.post(ruta).send({ nombre: 'DBeaver', url: 'javascript:alert(1)' }).expect(400)
    const h = (await profe.agent.post(ruta).send({ nombre: 'DBeaver', url: 'https://dbeaver.io/download/', descripcion: 'Cliente de BD', descarga: true }).expect(201)).body
    expect(h).toMatchObject({ nombre: 'DBeaver', descarga: true })

    const deLaClase = (await alumno.agent.get('/api/herramientas').expect(200)).body
    expect(deLaClase.find((x: any) => x.id === h.id)).toMatchObject({ asignatura: { id: a.id } })
    expect((await alumno.agent.get(`/api/asignaturas/${a.id}`).expect(200)).body.herramientas).toHaveLength(1)

    // Un alumno de otra clase no la ve
    const tutor2 = await conSesion('profesor')
    const otra = await prisma.clase.create({ data: { nombre: 'Otra', codigo: `H${crypto.randomUUID().slice(0, 5).toUpperCase()}`, tutorId: tutor2.u.id } })
    const deFuera = await conSesion('alumno')
    await prisma.usuario.update({ where: { id: deFuera.u.id }, data: { claseId: otra.id } })
    expect((await deFuera.agent.get('/api/herramientas').expect(200)).body.some((x: any) => x.id === h.id)).toBe(false)

    await otroProfe.agent.delete(`/api/herramientas/${h.id}`).expect(403)
    await profe.agent.delete(`/api/herramientas/${h.id}`).expect(204)
  })
})
