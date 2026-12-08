// Suscribirse al calendario desde Google Calendar, el iPhone u Outlook: un enlace privado (iCal) con los exámenes y entregas,
// los retos y el horario semanal. Las apps de calendario no mandan cookies, así que el enlace lleva un secreto propio.
import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { pendiente, requireRol, usuarioPublico, type UsuarioSesion } from '../auth.js'
import { prisma } from '../db.js'
import { ical, type Evento } from '../ical.js'
import { enClases, misAsignaturas, misClases } from './clases.js'

export const calendarioRouter = Router()

const TIPO = { examen: 'Examen', practica: 'Práctica', proyecto: 'Proyecto' }
/** Hasta cuándo se repite el horario: el final del curso (30 de junio). */
const finDeCurso = (hoy = new Date()) => new Date(Date.UTC(hoy.getUTCMonth() >= 6 ? hoy.getUTCFullYear() + 1 : hoy.getUTCFullYear(), 5, 30, 23, 59, 59))

/** Tu secreto del calendario (se crea la primera vez). */
calendarioRouter.get('/me/calendario', requireRol(), async (req, res) => {
  const u = await prisma.usuario.findUniqueOrThrow({ where: { id: req.usuario!.id }, select: { calendarioToken: true } })
  const token = u.calendarioToken ?? (await prisma.usuario.update({ where: { id: req.usuario!.id }, data: { calendarioToken: randomUUID() }, select: { calendarioToken: true } })).calendarioToken
  res.json({ token })
})

/** Enlace nuevo: el anterior deja de funcionar (por si lo has compartido sin querer). */
calendarioRouter.post('/me/calendario', requireRol(), async (req, res) => {
  res.json(await prisma.usuario.update({ where: { id: req.usuario!.id }, data: { calendarioToken: randomUUID() }, select: { calendarioToken: true } }).then((u) => ({ token: u.calendarioToken })))
})

calendarioRouter.get('/calendario/:token', async (req, res) => {
  const token = req.params.token.replace(/\.ics$/, '')
  const u = (await prisma.usuario.findUnique({ where: { calendarioToken: token }, select: usuarioPublico })) as UsuarioSesion | null
  if (!u || pendiente(u)) return void res.status(404).send('Calendario no encontrado')
  const deMisClases = enClases(await misClases(u))
  const misAsig = await misAsignaturas(u)
  const [evaluaciones, tareas, retos, sesiones] = await Promise.all([
    prisma.evaluacion.findMany({ where: { asignatura: misAsig }, select: { id: true, titulo: true, tipo: true, fecha: true, peso: true, asignatura: { select: { nombre: true } } } }),
    // Las tareas que cuentan para nota ya salen como evaluación
    prisma.tarea.findMany({ where: { asignatura: misAsig, evaluacionId: null }, select: { id: true, titulo: true, entregaHasta: true, asignatura: { select: { nombre: true } } } }),
    prisma.reto.findMany({ where: deMisClases, select: { id: true, titulo: true, inicio: true, fin: true } }),
    // Como en el Horario: el alumno, el de su clase; el profesor, sus asignaturas; el admin, todo
    prisma.sesion.findMany({
      where: u.rol === 'alumno' ? { asignatura: { claseId: u.claseId! } } : u.rol === 'profesor' ? { asignatura: { profesorId: u.id } } : {},
      select: { id: true, dia: true, inicio: true, fin: true, aula: true, asignatura: { select: { nombre: true, clase: { select: { nombre: true } } } } },
    }),
  ])
  const hoy = new Date()
  const eventos: Evento[] = [
    ...evaluaciones.map((e) => ({
      uid: `evaluacion-${e.id}`, resumen: `${TIPO[e.tipo]}: ${e.titulo} · ${e.asignatura.nombre}`, descripcion: `Vale el ${e.peso} % de la nota.`,
      inicio: e.fecha, fin: new Date(e.fecha.getTime() + 3_600_000),
    })),
    ...tareas.map((t) => ({
      uid: `tarea-${t.id}`, resumen: `Entrega: ${t.titulo} · ${t.asignatura.nombre}`, descripcion: 'No cuenta para nota.',
      inicio: new Date(t.entregaHasta.getTime() - 3_600_000), fin: t.entregaHasta, // la hora antes del límite
    })),
    ...retos.map((r) => ({ uid: `reto-${r.id}`, resumen: `Reto: ${r.titulo}`, inicio: r.inicio, fin: r.fin })),
    ...sesiones.map((s) => ({
      uid: `clase-${s.id}`, resumen: u.rol === 'alumno' ? s.asignatura.nombre : `${s.asignatura.nombre} · ${s.asignatura.clase.nombre}`, lugar: s.aula ?? undefined,
      semanal: { dia: s.dia, inicio: s.inicio, fin: s.fin, desde: hoy, hasta: finDeCurso(hoy) },
    })),
  ]
  res.set('Cache-Control', 'no-store').type('text/calendar; charset=utf-8').send(ical(`Commit · ${u.nombre}`, eventos))
})
