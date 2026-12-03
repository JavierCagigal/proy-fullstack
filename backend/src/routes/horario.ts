// Horario: las horas de clase de cada asignatura en la semana. El alumno ve el de su clase; el profesor, el suyo.
// Lo editan el profesor de la asignatura y el admin.
import { Router } from 'express'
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
