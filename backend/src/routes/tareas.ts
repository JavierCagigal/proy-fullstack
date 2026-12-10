// Tareas de una asignatura: enunciado con archivos, fecha límite y entrega (individual o en grupo).
// Si la tarea cuenta para nota, lleva su evaluación (con el %) y la nota de la entrega va al cuaderno, la misma para todo el grupo.
import { Router, type Request, type Response } from 'express'
import { requireRol, type UsuarioSesion } from '../auth.js'
import { prisma } from '../db.js'
import type { Prisma } from '../generated/prisma/client.js'
import { TipoEvaluacion } from '../generated/prisma/enums.js'
import { archivoNoValido, borrarArchivo, hayStorage, rutaArchivo, SIN_STORAGE, urlDeDescarga, urlDeSubida } from '../storage.js'
import { esDuplicado, esUrl, fecha, idDe, texto } from '../validar.js'
import { puedeEditar } from './asignaturas.js'
import { misAsignaturas, veoAsignatura } from './clases.js'
import { cabe } from './evaluaciones.js'

export const tareasRouter = Router()
tareasRouter.use(['/tareas', '/entregas'], requireRol())

function error(res: Response, status: number, mensaje: string) {
  res.status(status).json({ error: mensaje })
}

const abierta = (t: { entregaHasta: Date }) => new Date() <= t.entregaHasta

/** La tarea, si es de una de tus clases. Si no, responde 404 y devuelve null. */
async function tareaVisible(req: Request, res: Response, id: unknown = req.params.id) {
  const t = await prisma.tarea.findUnique({ where: { id: idDe(id) }, include: { asignatura: true, archivos: true } })
  if (t && (await veoAsignatura(req.usuario!, t.asignatura))) return t
  error(res, 404, 'Esa tarea no existe')
  return null
}
async function tareaEditable(req: Request, res: Response, id?: unknown) {
  const t = await tareaVisible(req, res, id)
  if (!t || puedeEditar(req.usuario!, t.asignatura.profesorId)) return t
  error(res, 403, 'Solo el profesor de la asignatura puede hacer esto')
  return null
}

/** Valida el formulario completo de la tarea. Con `peso`, cuenta para nota. */
function datosTarea(body: any) {
  const titulo = texto(body?.titulo)
  const descripcionMd = texto(body?.descripcionMd)
  const entregaHasta = fecha(body?.entregaHasta)
  const maxMiembros = body?.maxMiembros ? Number(body.maxMiembros) : 1
  if (!titulo) return 'Pon un título'
  if (!entregaHasta) return 'Pon la fecha límite de entrega'
  if (!(Number.isInteger(maxMiembros) && maxMiembros >= 1 && maxMiembros <= 10)) return 'Los grupos son de 1 a 10 personas'
  let nota: { peso: number; tipo: TipoEvaluacion } | null = null
  if (body?.peso !== undefined && body.peso !== null && body.peso !== '') {
    const peso = Number(body.peso)
    if (!(peso > 0 && peso <= 100)) return 'Pon cuánto vale sobre la nota final: entre 1 y 100 %'
    const tipo = body?.tipo ?? 'practica'
    if (!Object.values(TipoEvaluacion).includes(tipo)) return 'Tipo no válido'
    nota = { peso, tipo }
  }
  return { titulo, descripcionMd, entregaHasta, maxMiembros, nota }
}

/** La evaluación del cuaderno que corresponde a la tarea: su título, su fecha límite y su %. */
const evaluacionDe = (d: Exclude<ReturnType<typeof datosTarea>, string>) =>
  d.nota && { titulo: d.titulo, tipo: d.nota.tipo, fecha: d.entregaHasta, peso: d.nota.peso }

/** Borra de Storage los archivos. Un fallo deja un archivo huérfano, nunca datos rotos. */
async function borrarArchivos(paths: (string | null)[]) {
  for (const p of paths) if (p) await borrarArchivo(p).catch((e) => console.error('No se pudo borrar', p, e))
}

// ── Tareas (el profesor de la asignatura) ──────────────────────────────────

/** Resumen de tareas: cuántas entregas tienen (para el profesor) y si ya has entregado (alumno). */
async function resumenes(where: Prisma.TareaWhereInput, yo: UsuarioSesion) {
  const tareas = await prisma.tarea.findMany({
    where,
    orderBy: { entregaHasta: 'asc' },
    select: {
      id: true, titulo: true, entregaHasta: true, maxMiembros: true,
      asignatura: { select: { id: true, nombre: true } },
      evaluacion: { select: { peso: true } },
      _count: { select: { entregas: { where: { entregadoEn: { not: null } } } } },
      entregas: { where: { miembros: { some: { alumnoId: yo.id } } }, select: { entregadoEn: true } },
    },
  })
  return tareas.map(({ evaluacion, _count, entregas, ...t }) => ({ ...t, peso: evaluacion?.peso ?? null, entregadas: _count.entregas, entregadoEn: entregas[0]?.entregadoEn ?? null }))
}

/** Las tareas de todas tus asignaturas (para Hoy y el calendario). */
tareasRouter.get('/tareas', async (req, res) => {
  res.json(await resumenes({ asignatura: await misAsignaturas(req.usuario!) }, req.usuario!))
})

/** Las tareas de una asignatura. */
tareasRouter.get('/asignaturas/:id/tareas', requireRol(), async (req, res) => {
  const a = await prisma.asignatura.findUnique({ where: { id: idDe(req.params.id) } })
  if (!a || !(await veoAsignatura(req.usuario!, a))) return error(res, 404, 'Esa asignatura no existe')
  res.json(await resumenes({ asignaturaId: a.id }, req.usuario!))
})

tareasRouter.post('/asignaturas/:id/tareas', requireRol(), async (req, res) => {
  const a = await prisma.asignatura.findUnique({ where: { id: idDe(req.params.id) } })
  if (!a) return error(res, 404, 'Esa asignatura no existe')
  if (!puedeEditar(req.usuario!, a.profesorId)) return error(res, 403, 'Solo el profesor de la asignatura puede hacer esto')
  const d = datosTarea(req.body)
  if (typeof d === 'string') return error(res, 400, d)
  const noCabe = await cabe(a.id, d.nota?.peso)
  if (noCabe) return error(res, 400, `${noCabe}. Si no tiene que contar, desmarca «Cuenta para nota»`)
  const { nota: _, ...data } = d
  const ev = evaluacionDe(d)
  res.status(201).json(await prisma.tarea.create({
    data: { ...data, asignatura: { connect: { id: a.id } }, evaluacion: ev ? { create: { ...ev, asignatura: { connect: { id: a.id } } } } : undefined },
  }))
})

/** Editar la tarea (el formulario entero). Su evaluación se crea, se actualiza o se borra según cuente o no para nota. */
tareasRouter.put('/tareas/:id', async (req, res) => {
  const t = await tareaEditable(req, res)
  if (!t) return
  const d = datosTarea(req.body)
  if (typeof d === 'string') return error(res, 400, d)
  const noCabe = await cabe(t.asignaturaId, d.nota?.peso, t.evaluacionId ?? undefined)
  if (noCabe) return error(res, 400, `${noCabe}. Si no tiene que contar, desmarca «Cuenta para nota»`)
  const { nota: _, ...data } = d
  const ev = evaluacionDe(d)
  const evaluacion = ev
    ? t.evaluacionId ? { update: ev } : { create: { ...ev, asignatura: { connect: { id: t.asignaturaId } } } }
    : t.evaluacionId ? { delete: true } : undefined // deja de contar: se va del cuaderno con sus notas
  res.json(await prisma.tarea.update({ where: { id: t.id }, data: { ...data, evaluacion } }))
})

tareasRouter.delete('/tareas/:id', async (req, res) => {
  const t = await tareaEditable(req, res)
  if (!t) return
  const entregas = await prisma.entrega.findMany({ where: { tareaId: t.id }, select: { archivoPath: true } })
  await prisma.tarea.delete({ where: { id: t.id } }) // archivos y entregas caen en cascada
  if (t.evaluacionId) await prisma.evaluacion.delete({ where: { id: t.evaluacionId } }) // y su columna del cuaderno
  await borrarArchivos([...t.archivos.map((a) => a.path), ...entregas.map((e) => e.archivoPath)])
  res.status(204).end()
})

/** La tarea con lo que cada uno puede ver: el alumno, su entrega (y su nota) y los grupos a los que unirse; el profesor, todas. */
tareasRouter.get('/tareas/:id', async (req, res) => {
  const t = await tareaVisible(req, res)
  if (!t) return
  const yo = req.usuario!
  const editable = puedeEditar(yo, t.asignatura.profesorId)
  const [evaluacion, entregas, notas] = await Promise.all([
    t.evaluacionId ? prisma.evaluacion.findUnique({ where: { id: t.evaluacionId }, select: { peso: true, tipo: true } }) : null,
    prisma.entrega.findMany({
      where: { tareaId: t.id },
      orderBy: { id: 'asc' },
      select: { id: true, url: true, archivoNombre: true, archivoBytes: true, entregadoEn: true, miembros: { orderBy: { alumno: { nombre: 'asc' } }, select: { alumno: { select: { id: true, nombre: true } } } } },
    }),
    t.evaluacionId ? prisma.nota.findMany({ where: { evaluacionId: t.evaluacionId }, select: { alumnoId: true, nota: true, comentario: true } }) : [],
  ])
  // La nota de una entrega es la de sus miembros (la misma para todos, salvo que el profesor cambie la de uno en el cuaderno)
  const conNota = ({ miembros, ...e }: (typeof entregas)[number]) => {
    const n = notas.find((x) => miembros.some((m) => m.alumno.id === x.alumnoId))
    return { ...e, miembros: miembros.map((m) => m.alumno), nota: n?.nota ?? null, comentario: n?.comentario ?? null }
  }
  const mia = entregas.find((e) => e.miembros.some((m) => m.alumno.id === yo.id))

  res.json({
    id: t.id, titulo: t.titulo, descripcionMd: t.descripcionMd, entregaHasta: t.entregaHasta, maxMiembros: t.maxMiembros, abierta: abierta(t),
    asignatura: { id: t.asignatura.id, nombre: t.asignatura.nombre }, evaluacion, editable,
    archivos: t.archivos.map(({ id, nombre, bytes }) => ({ id, nombre, bytes })),
    miEntrega: mia ? conNota(mia) : null,
    // Del resto de grupos, el alumno solo ve quién está (para unirse), nunca lo que han entregado
    grupos: t.maxMiembros > 1 ? entregas.filter((e) => e !== mia).map((e) => ({ id: e.id, miembros: e.miembros.map((m) => m.alumno), entregado: !!e.entregadoEn })) : [],
    ...(editable && {
      entregas: entregas.map(conNota),
      sinEntrega: await prisma.usuario.findMany({
        where: { rol: 'alumno', aceptado: true, claseId: t.asignatura.claseId, entregas: { none: { tareaId: t.id } } },
        orderBy: { nombre: 'asc' },
        select: { id: true, nombre: true },
      }),
    }),
  })
})

// ── Archivos del enunciado ─────────────────────────────────────────────────

/** El back valida y da una URL firmada; el navegador sube el archivo directamente a Supabase (no pasa por Vercel). */
tareasRouter.post('/tareas/:id/archivos', async (req, res) => {
  const t = await tareaEditable(req, res)
  if (!t) return
  const nombre = texto(req.body?.nombre).slice(-120)
  const bytes = Number(req.body?.bytes)
  const noValido = archivoNoValido(nombre, bytes)
  if (noValido) return error(res, 400, noValido)
  if (!hayStorage()) return error(res, 503, SIN_STORAGE)
  const path = rutaArchivo(`tareas/${t.id}`, nombre)
  const archivo = await prisma.tareaArchivo.create({ data: { tareaId: t.id, path, nombre, bytes }, select: { id: true, nombre: true, bytes: true } })
  res.status(201).json({ archivo, uploadUrl: await urlDeSubida(path) })
})

tareasRouter.get('/tareas/archivos/:id', async (req, res) => {
  const a = await prisma.tareaArchivo.findUnique({ where: { id: idDe(req.params.id) } })
  if (!a) return error(res, 404, 'Ese archivo no existe')
  if (!(await tareaVisible(req, res, a.tareaId))) return
  res.redirect(302, await urlDeDescarga(a.path, a.nombre))
})

tareasRouter.delete('/tareas/archivos/:id', async (req, res) => {
  const a = await prisma.tareaArchivo.findUnique({ where: { id: idDe(req.params.id) } })
  if (!a) return error(res, 404, 'Ese archivo no existe')
  if (!(await tareaEditable(req, res, a.tareaId))) return
  await prisma.tareaArchivo.delete({ where: { id: a.id } })
  await borrarArchivos([a.path])
  res.status(204).end()
})

// ── Entregas (alumnos) ─────────────────────────────────────────────────────

/** Formar grupo: una entrega vacía con el alumno dentro, para que se unan los demás. */
tareasRouter.post('/tareas/:id/grupo', requireRol('alumno'), async (req, res) => {
  const t = await tareaVisible(req, res)
  if (!t) return
  if (t.maxMiembros < 2) return error(res, 400, 'Esta tarea es individual')
  if (!abierta(t)) return error(res, 400, 'El plazo de entrega ya ha terminado')
  try {
    const e = await prisma.entrega.create({ data: { tareaId: t.id, miembros: { create: { alumnoId: req.usuario!.id } } } })
    res.status(201).json(e)
  } catch (err) {
    if (esDuplicado(err)) return error(res, 409, 'Ya tienes grupo en esta tarea') // UNIQUE(tareaId, alumnoId)
    throw err
  }
})

const entregaConTarea = (id: unknown) =>
  prisma.entrega.findUnique({ where: { id: idDe(id) }, include: { tarea: { include: { asignatura: true } }, miembros: true } })

tareasRouter.post('/entregas/:id/unirse', requireRol('alumno'), async (req, res) => {
  const e = await entregaConTarea(req.params.id)
  if (!e || e.tarea.asignatura.claseId !== req.usuario!.claseId) return error(res, 404, 'Ese grupo no existe')
  if (!abierta(e.tarea)) return error(res, 400, 'El plazo de entrega ya ha terminado')
  if (e.miembros.length >= e.tarea.maxMiembros) return error(res, 400, 'El grupo está completo')
  try {
    await prisma.entregaMiembro.create({ data: { entregaId: e.id, tareaId: e.tareaId, alumnoId: req.usuario!.id } })
  } catch (err) {
    if (esDuplicado(err)) return error(res, 409, 'Ya tienes grupo en esta tarea')
    throw err
  }
  res.status(204).end()
})

tareasRouter.post('/entregas/:id/salir', requireRol('alumno'), async (req, res) => {
  const e = await entregaConTarea(req.params.id)
  if (!e || !e.miembros.some((m) => m.alumnoId === req.usuario!.id)) return error(res, 404, 'No estás en ese grupo')
  if (!abierta(e.tarea)) return error(res, 400, 'El plazo de entrega ya ha terminado')
  await prisma.entregaMiembro.delete({ where: { entregaId_alumnoId: { entregaId: e.id, alumnoId: req.usuario!.id } } })
  // Un grupo sin nadie desaparece, con lo que hubiera entregado
  if (e.miembros.length === 1) {
    await prisma.entrega.delete({ where: { id: e.id } })
    await borrarArchivos([e.archivoPath])
  }
  res.status(204).end()
})

/** Entregar (o volver a entregar mientras haya plazo): un enlace, un archivo o los dos. En grupo, una sola entrega para todos. */
tareasRouter.put('/tareas/:id/entrega', requireRol('alumno'), async (req, res) => {
  const t = await tareaVisible(req, res)
  if (!t) return
  if (!abierta(t)) return error(res, 400, 'El plazo de entrega ya ha terminado')
  const url = texto(req.body?.url)
  const archivo = req.body?.archivo
  if (url && !esUrl(url)) return error(res, 400, 'El enlace tiene que empezar por http:// o https://')
  let archivoData = {}
  let path: string | null = null
  if (archivo) {
    const nombre = texto(archivo.nombre).slice(-120)
    const noValido = archivoNoValido(nombre, Number(archivo.bytes))
    if (noValido) return error(res, 400, noValido)
    if (!hayStorage()) return error(res, 503, SIN_STORAGE)
    path = rutaArchivo(`entregas/${t.id}`, nombre)
    archivoData = { archivoPath: path, archivoNombre: nombre, archivoBytes: Number(archivo.bytes) }
  }

  const yo = req.usuario!.id
  let e = await prisma.entrega.findFirst({ where: { tareaId: t.id, miembros: { some: { alumnoId: yo } } } })
  if (!url && !archivo && !e?.archivoPath) return error(res, 400, 'Pon el enlace o adjunta un archivo')
  try {
    // Sin grupo, la entrega es tuya sola (en una tarea en grupo, es como formar un grupo de uno)
    e ??= await prisma.entrega.create({ data: { tareaId: t.id, miembros: { create: { alumnoId: yo } } } })
  } catch (err) {
    if (esDuplicado(err)) return error(res, 409, 'Ya tienes grupo en esta tarea')
    throw err
  }
  const anterior = archivo ? e.archivoPath : null
  const entrega = await prisma.entrega.update({
    where: { id: e.id },
    data: { url: url || null, entregadoEn: new Date(), ...archivoData },
    select: { id: true, url: true, archivoNombre: true, archivoBytes: true, entregadoEn: true },
  })
  await borrarArchivos([anterior])
  res.json({ entrega, uploadUrl: path ? await urlDeSubida(path) : null })
})

/** Descarga del archivo de una entrega: sus miembros y el profesor de la asignatura. */
tareasRouter.get('/entregas/:id/archivo', async (req, res) => {
  const e = await entregaConTarea(req.params.id)
  const u = req.usuario!
  if (!e?.archivoPath || !(e.miembros.some((m) => m.alumnoId === u.id) || puedeEditar(u, e.tarea.asignatura.profesorId))) {
    return error(res, 404, 'Ese archivo no existe')
  }
  res.redirect(302, await urlDeDescarga(e.archivoPath, e.archivoNombre ?? 'entrega'))
})

// ── Calificar (el profesor) ────────────────────────────────────────────────

/** Pone (o quita, con nota vacía) la nota de una entrega: la misma para cada miembro del grupo, en el cuaderno. */
tareasRouter.put('/entregas/:id/nota', async (req, res) => {
  const e = await entregaConTarea(req.params.id)
  if (!e) return error(res, 404, 'Esa entrega no existe')
  if (!puedeEditar(req.usuario!, e.tarea.asignatura.profesorId)) return error(res, 403, 'Solo el profesor de la asignatura puede calificar')
  const evaluacionId = e.tarea.evaluacionId
  if (!evaluacionId) return error(res, 400, 'Esta tarea no cuenta para nota: márcala con su % para poder calificarla')
  const alumnos = e.miembros.map((m) => m.alumnoId)

  if (req.body?.nota === null || req.body?.nota === '') {
    await prisma.nota.deleteMany({ where: { evaluacionId, alumnoId: { in: alumnos } } })
    return void res.status(204).end()
  }
  const nota = Number(req.body?.nota)
  if (!(nota >= 0 && nota <= 10)) return error(res, 400, 'La nota va de 0 a 10')
  const comentario = req.body?.comentario === undefined ? undefined : texto(req.body.comentario) || null
  await prisma.$transaction(alumnos.map((alumnoId) => prisma.nota.upsert({
    where: { evaluacionId_alumnoId: { evaluacionId, alumnoId } },
    create: { evaluacionId, alumnoId, nota, comentario: comentario ?? null, calificadaEn: new Date() },
    update: { nota, comentario, calificadaEn: new Date() },
  })))
  res.json({ nota, comentario: comentario ?? null, alumnos })
})
