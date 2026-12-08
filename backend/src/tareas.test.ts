import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { prisma } from './db.js'
import { borrarArchivo } from './storage.js'
import { usuariosDeTest } from './test-helpers.js'

// Supabase Storage no se toca en los tests: devolvemos URLs falsas
vi.mock('./storage.js', async (original) => ({
  ...(await original<typeof import('./storage.js')>()),
  hayStorage: () => true,
  urlDeSubida: vi.fn(async (path: string) => `https://storage.test/subir/${path}`),
  urlDeDescarga: vi.fn(async (path: string) => `https://storage.test/bajar/${path}`),
  borrarArchivo: vi.fn(async () => {}),
}))

// Necesita la BD local en marcha. Todo lo que crean estos usuarios se borra al final.
const { clase, conSesion, limpiar } = usuariosDeTest('test-tareas.dawhub')
beforeAll(limpiar)
afterAll(limpiar)

const dia = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString()

async function asignaturaConProfe() {
  const profe = await conSesion('profesor')
  const a = await prisma.asignatura.create({ data: { nombre: 'Tareas de test', curso: '2º DAW', profesorId: profe.u.id, claseId: (await clase()).id } })
  return { profe, a }
}

describe('tareas', () => {
  it('el profesor crea una tarea que cuenta para nota: su evaluación sale en el cuaderno y sigue a la tarea', async () => {
    const { profe, a } = await asignaturaConProfe()
    const alumna = await conSesion('alumno')
    const tarea = { titulo: 'Práctica Fetch', descripcionMd: 'Consume una **API**', entregaHasta: dia(7), peso: 30, tipo: 'practica' }

    await alumna.agent.post(`/api/asignaturas/${a.id}/tareas`).send(tarea).expect(403)
    await profe.agent.post(`/api/asignaturas/${a.id}/tareas`).send({ ...tarea, entregaHasta: '' }).expect(400)
    const t = (await profe.agent.post(`/api/asignaturas/${a.id}/tareas`).send(tarea).expect(201)).body
    let cuaderno = (await profe.agent.get(`/api/asignaturas/${a.id}/notas`).expect(200)).body
    expect(cuaderno.evaluaciones).toMatchObject([{ titulo: 'Práctica Fetch', peso: 30, tipo: 'practica' }])

    // El % cuenta con el resto de evaluaciones: no se pasa del 100 %
    await profe.agent.post(`/api/asignaturas/${a.id}/evaluaciones`).send({ titulo: 'Examen', tipo: 'examen', fecha: dia(9), peso: 60 }).expect(201)
    expect((await profe.agent.put(`/api/tareas/${t.id}`).send({ ...tarea, peso: 50 }).expect(400)).body.error).toContain('como mucho un 40 %')

    // Cambiar el título, la fecha y el % cambia su columna del cuaderno
    const nuevaFecha = dia(10)
    await profe.agent.put(`/api/tareas/${t.id}`).send({ ...tarea, titulo: 'Práctica Fetch v2', entregaHasta: nuevaFecha, peso: 40 }).expect(200)
    cuaderno = (await profe.agent.get(`/api/asignaturas/${a.id}/notas`).expect(200)).body
    expect(cuaderno.evaluaciones.find((e: { id: number }) => e.id === t.evaluacionId)).toMatchObject({ titulo: 'Práctica Fetch v2', peso: 40, fecha: nuevaFecha })

    // Si deja de contar para nota, su evaluación desaparece; si vuelve a contar, se crea otra
    await profe.agent.put(`/api/tareas/${t.id}`).send({ ...tarea, peso: '' }).expect(200)
    expect(await prisma.evaluacion.findUnique({ where: { id: t.evaluacionId } })).toBeNull()
    const vuelve = (await profe.agent.put(`/api/tareas/${t.id}`).send(tarea).expect(200)).body
    expect(vuelve.evaluacionId).toEqual(expect.any(Number))

    // La alumna la ve en la lista de la asignatura, sin entregar
    const lista = (await alumna.agent.get(`/api/asignaturas/${a.id}/tareas`).expect(200)).body
    expect(lista).toMatchObject([{ id: t.id, titulo: 'Práctica Fetch', peso: 30, entregadoEn: null }])

    // Borrar la tarea se lleva su columna del cuaderno
    await alumna.agent.delete(`/api/tareas/${t.id}`).expect(403)
    await profe.agent.delete(`/api/tareas/${t.id}`).expect(204)
    expect(await prisma.evaluacion.findUnique({ where: { id: vuelve.evaluacionId } })).toBeNull()
  })

  it('en grupo: se forma el grupo, entregan una vez y la nota es la misma para todos (y llega a sus notas)', async () => {
    const { profe, a } = await asignaturaConProfe()
    const [lucia, pablo, marta, intruso] = [await conSesion('alumno'), await conSesion('alumno'), await conSesion('alumno'), await conSesion('alumno')]
    const t = (await profe.agent.post(`/api/asignaturas/${a.id}/tareas`).send({ titulo: 'Proyecto', descripcionMd: '', entregaHasta: dia(3), maxMiembros: 2, peso: 20 }).expect(201)).body

    // Lucía forma grupo y Pablo se une; ya está completo para Marta
    const grupo = (await lucia.agent.post(`/api/tareas/${t.id}/grupo`).expect(201)).body
    await lucia.agent.post(`/api/tareas/${t.id}/grupo`).expect(409)
    await pablo.agent.post(`/api/entregas/${grupo.id}/unirse`).expect(204)
    expect((await marta.agent.post(`/api/entregas/${grupo.id}/unirse`).expect(400)).body.error).toBe('El grupo está completo')

    // Otro grupo ve quién está, nunca lo que han entregado
    await pablo.agent.put(`/api/tareas/${t.id}/entrega`).send({ url: 'javascript:alert(1)' }).expect(400)
    await pablo.agent.put(`/api/tareas/${t.id}/entrega`).send({}).expect(400)
    const entrega = (await pablo.agent.put(`/api/tareas/${t.id}/entrega`).send({ url: 'https://github.com/grupo/proyecto', archivo: { nombre: 'memoria.pdf', bytes: 2048 } }).expect(200)).body
    expect(entrega.uploadUrl).toMatch(/^https:\/\/storage\.test\/subir\/entregas\//)
    const deMarta = (await marta.agent.get(`/api/tareas/${t.id}`).expect(200)).body
    expect(deMarta.miEntrega).toBeNull()
    expect(deMarta.grupos).toEqual([{ id: grupo.id, miembros: expect.arrayContaining([expect.objectContaining({ id: lucia.u.id })]), entregado: true }])
    expect(JSON.stringify(deMarta.grupos)).not.toContain('github.com/grupo')
    await marta.agent.get(`/api/entregas/${grupo.id}/archivo`).expect(404)
    expect((await lucia.agent.get(`/api/entregas/${grupo.id}/archivo`).expect(302)).headers.location).toMatch(/memoria\.pdf$/)

    // Marta entrega sola sin formar grupo; alguien de otra clase ni ve la tarea
    await marta.agent.put(`/api/tareas/${t.id}/entrega`).send({ url: 'https://github.com/marta/proyecto' }).expect(200)
    await prisma.usuario.update({ where: { id: intruso.u.id }, data: { claseId: null } })
    await intruso.agent.get(`/api/tareas/${t.id}`).expect(403) // sin clase: pendiente, no ve nada

    // El profesor ve todas las entregas y quién no ha entregado, y califica al grupo de una vez
    const vista = (await profe.agent.get(`/api/tareas/${t.id}`).expect(200)).body
    expect(vista.entregas).toHaveLength(2)
    await lucia.agent.put(`/api/entregas/${grupo.id}/nota`).send({ nota: 10 }).expect(403)
    await profe.agent.put(`/api/entregas/${grupo.id}/nota`).send({ nota: 11 }).expect(400)
    await profe.agent.put(`/api/entregas/${grupo.id}/nota`).send({ nota: 8.5, comentario: 'Buen README' }).expect(200)
    for (const alumno of [lucia, pablo]) {
      const notas = (await alumno.agent.get('/api/notas').expect(200)).body
      expect(notas.find((x: { id: number }) => x.id === a.id).evaluaciones).toMatchObject([{ titulo: 'Proyecto', nota: 8.5, comentario: 'Buen README' }])
      expect((await alumno.agent.get(`/api/tareas/${t.id}`).expect(200)).body.miEntrega).toMatchObject({ nota: 8.5, comentario: 'Buen README' })
      // En la campana: la tarea nueva (una vez, no también como evaluación) y la nota, que llevan a la tarea
      const { items } = (await alumno.agent.get('/api/notificaciones').expect(200)).body
      const deLaTarea = items.filter((i: { titulo: string }) => i.titulo === 'Proyecto')
      expect(deLaTarea).toHaveLength(2)
      expect(deLaTarea).toEqual(expect.arrayContaining([
        expect.objectContaining({ tipo: 'tarea', texto: 'Tarea nueva en Tareas de test · 20 %', href: `/asignaturas/${a.id}/tareas/${t.id}` }),
        expect.objectContaining({ tipo: 'nota', texto: 'Tienes un 8,5 en Tareas de test', href: `/asignaturas/${a.id}/tareas/${t.id}` }),
      ]))
    }
    // A Marta no le han puesto nota: solo le sale la tarea
    expect((await marta.agent.get('/api/notificaciones').expect(200)).body.items.filter((i: { tipo: string }) => i.tipo === 'nota')).toEqual([])

    // Volver a entregar con otro archivo borra el anterior de Storage; salir del grupo deja a Lucía sola
    vi.mocked(borrarArchivo).mockClear()
    await lucia.agent.put(`/api/tareas/${t.id}/entrega`).send({ url: 'https://github.com/grupo/proyecto', archivo: { nombre: 'memoria-v2.pdf', bytes: 2048 } }).expect(200)
    expect(borrarArchivo).toHaveBeenCalledWith(expect.stringMatching(/memoria\.pdf$/))
    await pablo.agent.post(`/api/entregas/${grupo.id}/salir`).expect(204)
    expect((await lucia.agent.get(`/api/tareas/${t.id}`).expect(200)).body.miEntrega.miembros).toEqual([{ id: lucia.u.id, nombre: 'alumno' }])
  })

  it('fuera de plazo no se entrega ni se cambia de grupo; sin %, no se califica', async () => {
    const { profe, a } = await asignaturaConProfe()
    const alumna = await conSesion('alumno')
    const t = (await profe.agent.post(`/api/asignaturas/${a.id}/tareas`).send({ titulo: 'Ejercicios', descripcionMd: '', entregaHasta: dia(-1) }).expect(201)).body
    expect((await alumna.agent.put(`/api/tareas/${t.id}/entrega`).send({ url: 'https://x.dev' }).expect(400)).body.error).toBe('El plazo de entrega ya ha terminado')
    await alumna.agent.post(`/api/tareas/${t.id}/grupo`).expect(400) // y además es individual

    // El profesor amplía el plazo: ya se puede entregar
    await profe.agent.put(`/api/tareas/${t.id}`).send({ titulo: 'Ejercicios', descripcionMd: '', entregaHasta: dia(1) }).expect(200)
    const { entrega } = (await alumna.agent.put(`/api/tareas/${t.id}/entrega`).send({ url: 'https://x.dev' }).expect(200)).body
    expect((await profe.agent.put(`/api/entregas/${entrega.id}/nota`).send({ nota: 7 }).expect(400)).body.error).toContain('no cuenta para nota')
  })

  it('«mis tareas» (para Hoy y el calendario): el alumno, las de su clase con si ha entregado; el profesor, solo las suyas', async () => {
    const { profe, a } = await asignaturaConProfe()
    const { profe: companero, a: otra } = await asignaturaConProfe() // otro profesor en la misma clase
    const alumna = await conSesion('alumno')
    const t = (await profe.agent.post(`/api/asignaturas/${a.id}/tareas`).send({ titulo: 'Mía', descripcionMd: '', entregaHasta: dia(2) }).expect(201)).body
    const t2 = (await companero.agent.post(`/api/asignaturas/${otra.id}/tareas`).send({ titulo: 'Del compañero', descripcionMd: '', entregaHasta: dia(4), peso: 10 }).expect(201)).body
    await alumna.agent.put(`/api/tareas/${t.id}/entrega`).send({ url: 'https://x.dev' }).expect(200)

    const deLaAlumna = (await alumna.agent.get('/api/tareas').expect(200)).body
    expect(deLaAlumna).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: t.id, asignatura: { id: a.id, nombre: 'Tareas de test' }, peso: null, entregadoEn: expect.any(String) }),
      expect.objectContaining({ id: t2.id, peso: 10, entregadoEn: null }),
    ]))
    const delProfe = (await profe.agent.get('/api/tareas').expect(200)).body.map((x: { id: number }) => x.id)
    expect(delProfe).toContain(t.id)
    expect(delProfe).not.toContain(t2.id)
    expect((await profe.agent.get('/api/tareas')).body.find((x: { id: number }) => x.id === t.id).entregadas).toBe(1)

    // En el calendario, la evaluación de una tarea sabe de qué tarea es (para enlazar a ella)
    const evs = (await alumna.agent.get('/api/evaluaciones').expect(200)).body
    expect(evs.find((e: { titulo: string }) => e.titulo === 'Del compañero').tarea).toEqual({ id: t2.id })
  })

  it('archivos del enunciado: solo los sube el profesor y los descarga su clase', async () => {
    const { profe, a } = await asignaturaConProfe()
    const alumna = await conSesion('alumno')
    const otroProfe = await conSesion('profesor', { fuera: true })
    const t = (await profe.agent.post(`/api/asignaturas/${a.id}/tareas`).send({ titulo: 'Con archivos', descripcionMd: '', entregaHasta: dia(2) }).expect(201)).body

    await alumna.agent.post(`/api/tareas/${t.id}/archivos`).send({ nombre: 'plantilla.zip', bytes: 100 }).expect(403)
    await profe.agent.post(`/api/tareas/${t.id}/archivos`).send({ nombre: 'virus.exe', bytes: 100 }).expect(400)
    const { archivo, uploadUrl } = (await profe.agent.post(`/api/tareas/${t.id}/archivos`).send({ nombre: 'plantilla.zip', bytes: 100 }).expect(201)).body
    expect(uploadUrl).toMatch(/tareas\/\d+\/[\w-]+-plantilla\.zip$/)

    expect((await alumna.agent.get(`/api/tareas/${t.id}`).expect(200)).body.archivos).toEqual([{ id: archivo.id, nombre: 'plantilla.zip', bytes: 100 }])
    await alumna.agent.get(`/api/tareas/archivos/${archivo.id}`).expect(302)
    await otroProfe.agent.get(`/api/tareas/archivos/${archivo.id}`).expect(404)
    await alumna.agent.delete(`/api/tareas/archivos/${archivo.id}`).expect(403)
    await profe.agent.delete(`/api/tareas/archivos/${archivo.id}`).expect(204)
  })
})
