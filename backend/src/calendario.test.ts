import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app from './app.js'
import { prisma } from './db.js'
import { usuariosDeTest } from './test-helpers.js'

const { clase, conSesion, limpiar } = usuariosDeTest('test-calendario.dawhub')
beforeAll(limpiar)
afterAll(limpiar)

describe('calendario para suscribirse (iCal)', () => {
  it('cada uno tiene su enlace privado con sus exámenes y su horario; al cambiarlo, el viejo deja de valer', async () => {
    const profe = await conSesion('profesor')
    const alumno = await conSesion('alumno')
    const a = await prisma.asignatura.create({ data: { nombre: 'Cliente', curso: 'x', claseId: (await clase()).id, profesorId: profe.u.id } })
    await prisma.evaluacion.create({ data: { asignaturaId: a.id, titulo: 'Examen T2', tipo: 'examen', fecha: new Date('2026-12-06T08:30:00Z'), peso: 30 } })
    await prisma.sesion.create({ data: { asignaturaId: a.id, dia: 1, inicio: '08:30', fin: '09:25', aula: 'Aula 2.1' } })
    await prisma.tarea.create({ data: { asignaturaId: a.id, titulo: 'Ejercicios DOM', descripcionMd: '', entregaHasta: new Date('2026-12-09T22:59:00Z') } })

    await request(app).get('/api/me/calendario').expect(401)
    const { token } = (await alumno.agent.get('/api/me/calendario').expect(200)).body
    expect((await alumno.agent.get('/api/me/calendario')).body.token).toBe(token) // siempre el mismo hasta que lo cambies

    // Sin cookie: lo pide la app de calendario
    const ics = await request(app).get(`/api/calendario/${token}.ics`).expect(200)
    expect(ics.headers['content-type']).toContain('text/calendar')
    expect(ics.text).toContain('SUMMARY:Examen: Examen T2 · Cliente')
    expect(ics.text).toContain('RRULE:FREQ=WEEKLY')
    expect(ics.text).toContain('LOCATION:Aula 2.1')
    expect(ics.text).toContain('SUMMARY:Entrega: Ejercicios DOM · Cliente') // las tareas que no cuentan para nota

    const nuevo = (await alumno.agent.post('/api/me/calendario').expect(200)).body.token
    expect(nuevo).not.toBe(token)
    await request(app).get(`/api/calendario/${token}.ics`).expect(404)
    await request(app).get(`/api/calendario/${nuevo}.ics`).expect(200)
    await request(app).get('/api/calendario/inventado.ics').expect(404)
  })
})
