// Avisos de cada asignatura (solo escribe su profesor) y notificaciones: lo nuevo que han añadido otros en tus clases.
// Las notificaciones no se guardan en una tabla: se calculan de lo que ya existe (avisos, apuntes, evaluaciones, tareas, notas, retos y herramientas).
import { Router } from 'express'
import { requireRol } from '../auth.js'
import { prisma } from '../db.js'
import { idDe, texto } from '../validar.js'
import { publicados, puedeEditar } from './asignaturas.js'
import { enClases, misAsignaturas, misClases } from './clases.js'

export const avisosRouter = Router()

// ── Avisos ─────────────────────────────────────────────────────────────────

export const avisoPublico = { id: true, texto: true, creadoEn: true, autor: { select: { id: true, nombre: true } } } as const

avisosRouter.post('/asignaturas/:id/avisos', requireRol('profesor', 'admin'), async (req, res) => {
  const a = await prisma.asignatura.findUnique({ where: { id: idDe(req.params.id) } })
  if (!a) return void res.status(404).json({ error: 'Esa asignatura no existe' })
  if (!puedeEditar(req.usuario!, a.profesorId)) return void res.status(403).json({ error: 'Solo el profesor de la asignatura puede publicar avisos' })
  const t = texto(req.body?.texto)
  if (!t) return void res.status(400).json({ error: 'Escribe el aviso' })
  if (t.length > 1000) return void res.status(400).json({ error: 'El aviso tiene un máximo de 1000 caracteres' })
  res.status(201).json(await prisma.aviso.create({ data: { asignaturaId: a.id, autorId: req.usuario!.id, texto: t }, select: avisoPublico }))
})

avisosRouter.delete('/avisos/:id', requireRol('profesor', 'admin'), async (req, res) => {
  const av = await prisma.aviso.findUnique({ where: { id: idDe(req.params.id) }, include: { asignatura: true } })
  if (!av) return void res.status(404).json({ error: 'Ese aviso no existe' })
  if (!puedeEditar(req.usuario!, av.asignatura.profesorId)) return void res.status(403).json({ error: 'Solo el profesor de la asignatura puede borrarlo' })
  await prisma.aviso.delete({ where: { id: av.id } })
  res.status(204).end()
})

// ── Notificaciones ─────────────────────────────────────────────────────────

type Notificacion = { tipo: 'aviso' | 'recurso' | 'evaluacion' | 'tarea' | 'nota' | 'reto' | 'herramienta'; titulo: string; texto: string; fecha: Date; href: string; cuando?: Date }
const TIPO_RECURSO: Record<string, string> = { apunte: 'Apunte nuevo', video: 'Vídeo nuevo', enlace: 'Enlace nuevo', proyecto: 'Proyecto nuevo' }
const TIPO_EVALUACION = { examen: 'Examen', practica: 'Práctica', proyecto: 'Proyecto' }

/** Lo último (30 días) que han añadido otros en tus clases, y cuántas cosas no has visto aún. */
avisosRouter.get('/notificaciones', requireRol(), async (req, res) => {
  const u = req.usuario!
  const ids = await misClases(u)
  const desde = new Date(Date.now() - 30 * 86_400_000)
  const deMisClases = enClases(ids) // retos: son de toda la clase
  const misAsig = await misAsignaturas(u)
  const deOtros = { AND: [misAsig, { profesorId: { not: u.id } }] }
  const [avisos, recursos, evaluaciones, tareas, notas, retos, herramientas, yo] = await Promise.all([
    prisma.aviso.findMany({
      where: { asignatura: misAsig, autorId: { not: u.id }, creadoEn: { gte: desde } },
      select: { texto: true, creadoEn: true, autor: { select: { nombre: true } }, asignatura: { select: { id: true, nombre: true } } },
    }),
    // Un apunte programado cuenta desde que se publica
    prisma.recurso.findMany({
      where: { tema: { asignatura: misAsig }, autorId: { not: u.id }, AND: [publicados(), { OR: [{ creadoEn: { gte: desde } }, { visibleDesde: { gte: desde } }] }] },
      select: { id: true, tipo: true, titulo: true, creadoEn: true, visibleDesde: true, tema: { select: { asignatura: { select: { id: true, nombre: true } } } } },
    }),
    // Las de una tarea avisan como tarea (no dos veces)
    prisma.evaluacion.findMany({
      where: { asignatura: deOtros, creadoEn: { gte: desde }, tarea: { is: null } },
      select: { titulo: true, tipo: true, fecha: true, creadoEn: true, asignatura: { select: { id: true, nombre: true } } },
    }),
    prisma.tarea.findMany({
      where: { asignatura: deOtros, creadoEn: { gte: desde } },
      select: { id: true, titulo: true, entregaHasta: true, creadoEn: true, evaluacion: { select: { peso: true } }, asignatura: { select: { id: true, nombre: true } } },
    }),
    // Tus notas nuevas o cambiadas (solo tiene el alumno)
    prisma.nota.findMany({
      where: { alumnoId: u.id, calificadaEn: { gte: desde } },
      select: { nota: true, calificadaEn: true, evaluacion: { select: { titulo: true, tarea: { select: { id: true } }, asignatura: { select: { id: true, nombre: true } } } } },
    }),
    prisma.reto.findMany({ where: { ...deMisClases, creadoPorId: { not: u.id }, creadoEn: { gte: desde } }, select: { id: true, titulo: true, inicio: true, creadoEn: true } }),
    prisma.herramienta.findMany({
      where: { asignatura: deOtros, creadoEn: { gte: desde } },
      select: { nombre: true, descarga: true, creadoEn: true, asignatura: { select: { nombre: true } } },
    }),
    prisma.usuario.findUnique({ where: { id: u.id }, select: { notificacionesVistasEn: true } }),
  ])
  // Los mensajes privados sin leer van aparte (los marca la pestaña Mensajes, no la campana)
  const mensajesSinLeer = await prisma.mensaje.count({ where: { paraId: u.id, leidoEn: null } })

  const items: Notificacion[] = [
    ...avisos.map((a) => ({ tipo: 'aviso' as const, titulo: `${a.autor.nombre} en ${a.asignatura.nombre}`, texto: a.texto, fecha: a.creadoEn, href: `/asignaturas/${a.asignatura.id}#avisos` })),
    ...recursos.map((r) => ({
      tipo: 'recurso' as const, titulo: r.titulo, texto: `${TIPO_RECURSO[r.tipo] ?? 'Recurso nuevo'} en ${r.tema!.asignatura.nombre}`,
      fecha: r.visibleDesde && r.visibleDesde > r.creadoEn ? r.visibleDesde : r.creadoEn, href: `/asignaturas/${r.tema!.asignatura.id}#recurso-${r.id}`,
    })),
    ...evaluaciones.map((e) => ({ tipo: 'evaluacion' as const, titulo: e.titulo, texto: `${TIPO_EVALUACION[e.tipo]} de ${e.asignatura.nombre}`, fecha: e.creadoEn, cuando: e.fecha, href: '/calendario' })),
    ...tareas.map((t) => ({
      tipo: 'tarea' as const, titulo: t.titulo, texto: `Tarea nueva en ${t.asignatura.nombre}${t.evaluacion ? ` · ${t.evaluacion.peso} %` : ''}`,
      fecha: t.creadoEn, cuando: t.entregaHasta, href: `/asignaturas/${t.asignatura.id}/tareas/${t.id}`,
    })),
    ...notas.map(({ nota, calificadaEn, evaluacion: e }) => ({
      tipo: 'nota' as const, titulo: e.titulo, texto: `Tienes un ${nota.toLocaleString('es-ES')} en ${e.asignatura.nombre}`, fecha: calificadaEn!,
      href: e.tarea ? `/asignaturas/${e.asignatura.id}/tareas/${e.tarea.id}` : '/notas',
    })),
    ...retos.map((r) => ({ tipo: 'reto' as const, titulo: r.titulo, texto: 'Reto nuevo', fecha: r.creadoEn, cuando: r.inicio, href: `/retos/${r.id}` })),
    ...herramientas.map((h) => ({ tipo: 'herramienta' as const, titulo: h.nombre, texto: `${h.descarga ? 'Programa' : 'Web'} para ${h.asignatura.nombre}`, fecha: h.creadoEn, href: '/herramientas' })),
  ].sort((a, b) => b.fecha.getTime() - a.fecha.getTime()).slice(0, 20)

  const vistas = yo?.notificacionesVistasEn ?? new Date(0)
  res.json({ noLeidas: items.filter((i) => i.fecha > vistas).length, vistasEn: yo?.notificacionesVistasEn ?? null, items, mensajesSinLeer })
})

/** Al abrir la campana: todo lo de hasta ahora pasa a visto. */
avisosRouter.post('/notificaciones/vistas', requireRol(), async (req, res) => {
  await prisma.usuario.update({ where: { id: req.usuario!.id }, data: { notificacionesVistasEn: new Date() } })
  res.status(204).end()
})
