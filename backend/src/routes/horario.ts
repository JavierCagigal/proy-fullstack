// Horario: las horas de clase de cada asignatura en la semana. El alumno ve el de su clase; el profesor, el suyo.
// Lo editan el profesor de la asignatura y el admin.
import { Router, type Request, type Response } from 'express'
import { requireRol } from '../auth.js'
import { prisma } from '../db.js'
import { idDe, texto } from '../validar.js'
import { puedeEditar } from './asignaturas.js'

export const horarioRouter = Router()

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/ // "08:30"

const sesionPublica = {
  id: true, dia: true, inicio: true, fin: true, aula: true,
  asignatura: { select: { id: true, nombre: true, profesorId: true, profesor: { select: { nombre: true } }, clase: { select: { id: true, nombre: true } } } },
} as const

horarioRouter.get('/horario', requireRol(), async (req, res) => {
  const u = req.usuario!
  // Alumno: su clase. Profesor: sus asignaturas, en todas sus clases. Admin: todo.
  const where = u.rol === 'alumno' ? { asignatura: { claseId: u.claseId! } } : u.rol === 'profesor' ? { asignatura: { profesorId: u.id } } : {}
  res.json(await prisma.sesion.findMany({ where, orderBy: [{ dia: 'asc' }, { inicio: 'asc' }], select: sesionPublica }))
})

horarioRouter.post('/asignaturas/:id/sesiones', requireRol('profesor', 'admin'), async (req, res) => {
  const a = await prisma.asignatura.findUnique({ where: { id: idDe(req.params.id) } })
  if (!a) return void res.status(404).json({ error: 'Esa asignatura no existe' })
  if (!puedeEditar(req.usuario!, a.profesorId)) return void res.status(403).json({ error: 'Solo el profesor de la asignatura puede cambiar su horario' })
  const dia = Number(req.body?.dia)
  const inicio = texto(req.body?.inicio)
  const fin = texto(req.body?.fin)
  if (!(Number.isInteger(dia) && dia >= 1 && dia <= 5)) return void res.status(400).json({ error: 'Elige un día de lunes a viernes' })
  if (!HORA.test(inicio) || !HORA.test(fin) || fin <= inicio) return void res.status(400).json({ error: 'La clase tiene que acabar después de empezar (horas como 08:30)' })
  // Sin choques: la clase no puede tener dos cosas a la vez, ni el profesor estar en dos sitios
  const choque = await prisma.sesion.findFirst({
    where: { dia, inicio: { lt: fin }, fin: { gt: inicio }, asignatura: { OR: [{ claseId: a.claseId }, { profesorId: a.profesorId }] } },
    select: { inicio: true, fin: true, asignatura: { select: { nombre: true, claseId: true } } },
  })
  if (choque) {
    const quien = choque.asignatura.claseId === a.claseId ? 'La clase ya tiene' : 'El profesor ya da'
    return void res.status(409).json({ error: `${quien} ${choque.asignatura.nombre} de ${choque.inicio} a ${choque.fin} ese día` })
  }
  res.status(201).json(await prisma.sesion.create({ data: { asignaturaId: a.id, dia, inicio, fin, aula: texto(req.body?.aula).slice(0, 40) || null }, select: sesionPublica }))
})

horarioRouter.delete('/sesiones/:id', requireRol('profesor', 'admin'), async (req, res) => {
  const s = await prisma.sesion.findUnique({ where: { id: idDe(req.params.id) }, include: { asignatura: true } })
  if (!s) return void res.status(404).json({ error: 'Esa hora de clase no existe' })
  if (!puedeEditar(req.usuario!, s.asignatura.profesorId)) return void res.status(403).json({ error: 'Solo el profesor de la asignatura puede cambiar su horario' })
  await prisma.sesion.delete({ where: { id: s.id } })
  res.status(204).end()
})

// ── Pasar lista ────────────────────────────────────────────────────────────
// El profesor marca falta, retraso o justificada en una hora de clase de un día concreto; si no hay nada, el alumno estuvo.

const TIPOS_FALTA = ['falta', 'retraso', 'justificada'] as const
/** "2026-12-07" válido y que cae el día de la semana de esa clase (1 = lunes). */
const fechaDeLaClase = (fecha: unknown, dia: number) =>
  typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha) && new Date(`${fecha}T12:00:00Z`).getUTCDay() === dia ? fecha : null

/** La hora de clase de la URL, si quien la pide es el profesor de la asignatura o un admin. */
async function sesionDeMiAsignatura(req: Request, res: Response) {
  const s = await prisma.sesion.findUnique({ where: { id: idDe(req.params.id) }, select: { ...sesionPublica, asignatura: { select: { ...sesionPublica.asignatura.select, claseId: true } } } })
  if (!s) return void res.status(404).json({ error: 'Esa hora de clase no existe' })
  if (!puedeEditar(req.usuario!, s.asignatura.profesorId)) return void res.status(403).json({ error: 'Solo el profesor de la asignatura pasa lista' })
  return s
}

horarioRouter.get('/sesiones/:id/lista', requireRol('profesor', 'admin'), async (req, res) => {
  const s = await sesionDeMiAsignatura(req, res)
  if (!s) return
  const fecha = fechaDeLaClase(req.query.fecha, s.dia)
  if (!fecha) return void res.status(400).json({ error: 'Esa clase no es ese día' })
  const [alumnos, faltas] = await Promise.all([
    prisma.usuario.findMany({ where: { rol: 'alumno', claseId: s.asignatura.claseId, aceptado: true }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true, avatarUrl: true } }),
    prisma.falta.findMany({ where: { sesionId: s.id, fecha }, select: { alumnoId: true, tipo: true } }),
  ])
  res.json({ sesion: s, fecha, alumnos: alumnos.map((a) => ({ ...a, tipo: faltas.find((f) => f.alumnoId === a.id)?.tipo ?? null })) })
})

/** Marcar (o quitar, con tipo null) la falta de un alumno ese día. */
horarioRouter.put('/sesiones/:id/lista/:alumnoId', requireRol('profesor', 'admin'), async (req, res) => {
  const s = await sesionDeMiAsignatura(req, res)
  if (!s) return
  const fecha = fechaDeLaClase(req.body?.fecha, s.dia)
  if (!fecha) return void res.status(400).json({ error: 'Esa clase no es ese día' })
  const alumno = await prisma.usuario.findUnique({ where: { id: idDe(req.params.alumnoId) } })
  if (alumno?.rol !== 'alumno' || alumno.claseId !== s.asignatura.claseId) return void res.status(404).json({ error: 'Ese alumno no está en esta clase' })
  const tipo = req.body?.tipo
  const clave = { sesionId_alumnoId_fecha: { sesionId: s.id, alumnoId: alumno.id, fecha } }
  if (tipo === null || tipo === '') {
    await prisma.falta.deleteMany({ where: { sesionId: s.id, alumnoId: alumno.id, fecha } })
  } else {
    if (!TIPOS_FALTA.includes(tipo)) return void res.status(400).json({ error: 'Tipo no válido' })
    await prisma.falta.upsert({ where: clave, create: { sesionId: s.id, alumnoId: alumno.id, fecha, tipo }, update: { tipo } })
  }
  res.status(204).end()
})

/** Tu asistencia (alumno): por asignatura, cuántas faltas, retrasos y justificadas, y cuáles. */
horarioRouter.get('/asistencia', requireRol('alumno'), async (req, res) => {
  const faltas = await prisma.falta.findMany({
    where: { alumnoId: req.usuario!.id },
    orderBy: [{ fecha: 'desc' }],
    select: { fecha: true, tipo: true, sesion: { select: { inicio: true, asignatura: { select: { id: true, nombre: true } } } } },
  })
  const porAsignatura = new Map<number, { asignatura: { id: number; nombre: string }; falta: number; retraso: number; justificada: number; dias: { fecha: string; inicio: string; tipo: string }[] }>()
  for (const f of faltas) {
    const a = f.sesion.asignatura
    const g = porAsignatura.get(a.id) ?? porAsignatura.set(a.id, { asignatura: a, falta: 0, retraso: 0, justificada: 0, dias: [] }).get(a.id)!
    g[f.tipo]++
    g.dias.push({ fecha: f.fecha, inicio: f.sesion.inicio, tipo: f.tipo })
  }
  res.json([...porAsignatura.values()])
})
