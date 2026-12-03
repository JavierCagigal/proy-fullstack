import { hash } from 'bcryptjs'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import app from './app.js'
import { prisma } from './db.js'
import { PASSWORD, usuariosDeTest } from './test-helpers.js'

const { email, clase, comoTutor, conSesion, limpiar } = usuariosDeTest('test-clases.dawhub')
beforeAll(limpiar)
afterAll(limpiar)

const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString()

/** Otra clase con su tutor, una asignatura, un reto abierto y un alumno aceptado. */
async function otraClase() {
  const tutor = await conSesion('profesor')
  const c = await prisma.clase.create({ data: { nombre: 'Otra', codigo: `O${crypto.randomUUID().slice(0, 5).toUpperCase()}`, tutorId: tutor.u.id } })
  const a = await prisma.asignatura.create({ data: { nombre: 'De la otra', curso: 'x', claseId: c.id, profesorId: tutor.u.id } })
  const ev = await prisma.evaluacion.create({ data: { asignaturaId: a.id, titulo: 'Examen', tipo: 'examen', fecha: dia(3) } })
  const reto = await prisma.reto.create({ data: { titulo: 'Reto de la otra', descripcionMd: 'x', inicio: dia(-1), fin: dia(1), claseId: c.id, creadoPorId: tutor.u.id } })
  const alumno = await prisma.usuario.create({ data: { nombre: 'De la otra', email: email('otra'), rol: 'alumno', claseId: c.id, aceptado: true } })
  return { tutor, c, a, ev, reto, alumno }
}

describe('unirse a una clase', () => {
  it('con el código queda pendiente: no ve nada hasta que su tutor lo acepta', async () => {
    const { id, codigo } = await clase()
    const agent = request.agent(app)
    const correo = email('nueva')
    await agent.post('/api/auth/registro').send({ nombre: 'Nueva', email: correo, password: PASSWORD, codigo }).expect(201)
    expect((await agent.get('/api/me').expect(200)).body).toMatchObject({ claseId: id, aceptado: false, clase: { nombre: `Clase test-clases.dawhub` } })
    await agent.get('/api/panel').expect(403)
    await agent.get('/api/asignaturas').expect(403)

    // El tutor la ve en las solicitudes; otro profesor no puede aceptarla
    const tutor = await comoTutor()
    const vista = (await tutor.get(`/api/clase?id=${id}`).expect(200)).body
    expect(vista.clase).toMatchObject({ codigo, gestiona: true })
    const nueva = vista.solicitudes.find((s: any) => s.email === correo)
    expect(nueva).toBeTruthy()
    await (await conSesion('profesor')).agent.post(`/api/clases/${id}/alumnos/${nueva.id}/aceptar`).expect(403)

    await tutor.post(`/api/clases/${id}/alumnos/${nueva.id}/aceptar`).expect(204)
    await agent.get('/api/panel').expect(200)
  })

  it('si el tutor la rechaza vuelve a necesitar un código; un código falso no sirve', async () => {
    const { id, codigo } = await clase()
    const alumna = await prisma.usuario.create({ data: { nombre: 'X', email: email('rechazada'), rol: 'alumno', claseId: id, passwordHash: await hash(PASSWORD, 4) } })
    const admin = await conSesion('admin') // el admin también gestiona cualquier clase
    await admin.agent.delete(`/api/clases/${id}/alumnos/${alumna.id}`).expect(204)
    expect(await prisma.usuario.findUnique({ where: { id: alumna.id } })).toMatchObject({ claseId: null, aceptado: false })

    const agent = request.agent(app)
    await agent.post('/api/auth/login').send({ email: alumna.email, password: PASSWORD }).expect(200)
    await agent.post('/api/clases/unirse').send({ codigo: 'FALSO1' }).expect(404)
    expect((await agent.post('/api/clases/unirse').send({ codigo }).expect(200)).body).toMatchObject({ claseId: id, aceptado: false })
  })

  it('solo el admin crea clases (con su tutor) y asigna profesores; un profesor solo crea asignaturas en sus clases', async () => {
    const profe = await conSesion('profesor', { fuera: true })
    const admin = await conSesion('admin')
    await (await conSesion('alumno')).agent.post('/api/clases').send({ nombre: 'X' }).expect(403)
    await profe.agent.post('/api/clases').send({ nombre: 'X', tutorId: profe.u.id }).expect(403)
    await admin.agent.post('/api/clases').send({ nombre: '', tutorId: profe.u.id }).expect(400)
    await admin.agent.post('/api/clases').send({ nombre: 'Sin tutor' }).expect(400)

    const c = (await admin.agent.post('/api/clases').send({ nombre: '1º DAW 2027/28', tutorId: profe.u.id }).expect(201)).body
    expect(c.codigo).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    // El tutor da clase en su grupo; en la del test, no (hasta que el admin lo asigne)
    const suyas = (await profe.agent.get('/api/clases').expect(200)).body.map((x: any) => x.id)
    expect(suyas).toEqual([c.id])
    const delTest = (await clase()).id
    await profe.agent.post('/api/asignaturas').send({ nombre: 'Colada', claseId: delTest }).expect(403)
    await admin.agent.put(`/api/clases/${delTest}/profesores/${profe.u.id}`).expect(204)
    await profe.agent.post('/api/asignaturas').send({ nombre: 'Ya puedo', claseId: delTest }).expect(201)

    // Al tutor no se le quita de su clase sin cambiar antes el tutor
    await admin.agent.delete(`/api/clases/${c.id}/profesores/${profe.u.id}`).expect(400)
    await admin.agent.delete(`/api/clases/${delTest}/profesores/${profe.u.id}`).expect(204)
    await admin.agent.delete(`/api/clases/${c.id}`).expect(204)
  })
})

describe('cada clase ve lo suyo', () => {
  it('un alumno no ve ni toca asignaturas, notas, retos ni compañeros de otra clase', async () => {
    const otra = await otraClase()
    const alumno = await conSesion('alumno')

    const asignaturas = (await alumno.agent.get('/api/asignaturas').expect(200)).body
    expect(asignaturas.some((a: any) => a.id === otra.a.id)).toBe(false)
    await alumno.agent.get(`/api/asignaturas/${otra.a.id}`).expect(404)
    expect((await alumno.agent.get('/api/evaluaciones').expect(200)).body.some((e: any) => e.id === otra.ev.id)).toBe(false)

    expect((await alumno.agent.get('/api/retos').expect(200)).body.some((r: any) => r.id === otra.reto.id)).toBe(false)
    await alumno.agent.get(`/api/retos/${otra.reto.id}`).expect(404)
    await alumno.agent.post(`/api/retos/${otra.reto.id}/equipos`).send({ nombre: 'Colados' }).expect(404)

    const { personas } = (await alumno.agent.get('/api/clase').expect(200)).body
    expect(personas.some((p: any) => p.id === otra.alumno.id)).toBe(false)
    await alumno.agent.get(`/api/clase/${otra.alumno.id}`).expect(404)
  })

  it('el cuaderno solo lista los alumnos de esa clase y no se pone nota a uno de fuera', async () => {
    const otra = await otraClase()
    const mio = await conSesion('alumno') // de la clase del test, no de la otra
    const cuaderno = (await otra.tutor.agent.get(`/api/asignaturas/${otra.a.id}/notas`).expect(200)).body
    expect(cuaderno.alumnos.map((a: any) => a.id)).toEqual([otra.alumno.id])
    await otra.tutor.agent.put(`/api/evaluaciones/${otra.ev.id}/notas/${mio.u.id}`).send({ nota: 7 }).expect(404)
    await otra.tutor.agent.put(`/api/evaluaciones/${otra.ev.id}/notas/${otra.alumno.id}`).send({ nota: 7 }).expect(200)
  })
})

describe('entrar con el QR', () => {
  it('con la invitación entra ya aceptado (registro o con sesión); el tutor puede cambiarla y la vieja deja de valer', async () => {
    const { id } = await clase()
    const tutor = await comoTutor()
    const { invitacion } = (await tutor.get(`/api/clase?id=${id}`).expect(200)).body.clase
    expect(invitacion).toMatch(/^[0-9a-f-]{36}$/)

    // Registro desde el QR: dentro al momento
    const agent = request.agent(app)
    const res = await agent.post('/api/auth/registro').send({ nombre: 'QR', email: email('qr'), password: PASSWORD, invitacion }).expect(201)
    expect(res.body).toMatchObject({ claseId: id, aceptado: true })
    await agent.get('/api/panel').expect(200)

    // Un alumno ni el resto de profesores ven la invitación ni pueden cambiarla
    expect((await (await conSesion('alumno')).agent.get('/api/clase').expect(200)).body.clase.invitacion).toBeNull()
    await (await conSesion('profesor')).agent.post(`/api/clases/${id}/invitacion`).expect(403)

    const nueva = (await tutor.post(`/api/clases/${id}/invitacion`).expect(200)).body.invitacion
    expect(nueva).not.toBe(invitacion)
    const sinClase = await prisma.usuario.create({ data: { nombre: 'Sin clase', email: email('sin-clase'), rol: 'alumno', passwordHash: await hash(PASSWORD, 4) } })
    const otro = request.agent(app)
    await otro.post('/api/auth/login').send({ email: sinClase.email, password: PASSWORD }).expect(200)
    await otro.post('/api/clases/unirse').send({ invitacion }).expect(404) // la vieja ya no vale
    expect((await otro.post('/api/clases/unirse').send({ invitacion: nueva }).expect(200)).body).toMatchObject({ claseId: id, aceptado: true })
  })
})
