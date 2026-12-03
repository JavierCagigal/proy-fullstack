import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prisma } from './db.js'
import { usuariosDeTest } from './test-helpers.js'

const { clase, conSesion, limpiar } = usuariosDeTest('test-avisos.dawhub')
beforeAll(limpiar)
afterAll(limpiar)

describe('avisos y notificaciones', () => {
  it('solo el profesor de la asignatura publica avisos; la clase los ve y le llegan como notificación hasta que abre la campana', async () => {
    const profe = await conSesion('profesor')
    const otroProfe = await conSesion('profesor')
    const alumno = await conSesion('alumno')
    const deFuera = await conSesion('alumno', { fuera: true })
    const tutor2 = await conSesion('profesor', { fuera: true })
    const otra = await prisma.clase.create({ data: { nombre: 'Otra', codigo: `A${crypto.randomUUID().slice(0, 5).toUpperCase()}`, tutorId: tutor2.u.id } })
    await prisma.usuario.update({ where: { id: deFuera.u.id }, data: { claseId: otra.id, aceptado: true } })
    const a = await prisma.asignatura.create({ data: { nombre: 'Cliente', curso: 'x', claseId: (await clase()).id, profesorId: profe.u.id } })
    const ruta = `/api/asignaturas/${a.id}/avisos`

    await alumno.agent.post(ruta).send({ texto: 'Hola' }).expect(403)
    await otroProfe.agent.post(ruta).send({ texto: 'Hola' }).expect(403)
    await profe.agent.post(ruta).send({ texto: '   ' }).expect(400)
    const aviso = (await profe.agent.post(ruta).send({ texto: 'Recordad que el examen es el día 22' }).expect(201)).body
    expect(aviso).toMatchObject({ texto: 'Recordad que el examen es el día 22', autor: { id: profe.u.id } })
    expect((await alumno.agent.get(`/api/asignaturas/${a.id}`).expect(200)).body.avisos[0].texto).toContain('día 22')

    // Un apunte oculto no se notifica; uno publicado, sí
    const t = await prisma.tema.create({ data: { asignaturaId: a.id, titulo: 'T1' } })
    await prisma.recurso.create({ data: { temaId: t.id, tipo: 'apunte', titulo: 'Oculto', visible: false, autorId: profe.u.id } })
    await prisma.recurso.create({ data: { temaId: t.id, tipo: 'apunte', titulo: 'Publicado', visible: true, autorId: profe.u.id } })

    const notis = (await alumno.agent.get('/api/notificaciones').expect(200)).body
    const titulos = notis.items.map((i: any) => i.titulo)
    expect(titulos).toContain('Publicado')
    expect(titulos).not.toContain('Oculto')
    expect(notis.items.find((i: any) => i.tipo === 'aviso')).toMatchObject({ texto: 'Recordad que el examen es el día 22', href: `/asignaturas/${a.id}#avisos` })
    expect(notis.noLeidas).toBeGreaterThanOrEqual(2)

    // Lo propio no se notifica; de otra clase, tampoco
    expect((await profe.agent.get('/api/notificaciones').expect(200)).body.items.some((i: any) => i.titulo === 'Publicado')).toBe(false)
    expect((await deFuera.agent.get('/api/notificaciones').expect(200)).body.items.some((i: any) => i.titulo === 'Publicado')).toBe(false)

    await alumno.agent.post('/api/notificaciones/vistas').expect(204)
    expect((await alumno.agent.get('/api/notificaciones').expect(200)).body.noLeidas).toBe(0)

    await otroProfe.agent.delete(`/api/avisos/${aviso.id}`).expect(403)
    await profe.agent.delete(`/api/avisos/${aviso.id}`).expect(204)
  })
})
