// Herramientas: webs y programas que el profesor recomienda en su asignatura (VS Code, AWS, Ollama, DBeaver…).
// Las ve la clase de la asignatura; solo su profesor (o un admin) las añade y las quita.
import { Router } from 'express'
import { requireRol } from '../auth.js'
import { prisma } from '../db.js'
import { esUrl, idDe, texto } from '../validar.js'
import { herramientaPublica, puedeEditar } from './asignaturas.js'
import { enClases, misClases } from './clases.js'

export const herramientasRouter = Router()

herramientasRouter.get('/herramientas', requireRol(), async (req, res) => {
  res.json(await prisma.herramienta.findMany({
    where: { asignatura: enClases(await misClases(req.usuario!)) },
    orderBy: [{ asignatura: { nombre: 'asc' } }, { nombre: 'asc' }],
    select: { ...herramientaPublica, asignatura: { select: { id: true, nombre: true, profesorId: true } } },
  }))
})

herramientasRouter.post('/asignaturas/:id/herramientas', requireRol('profesor', 'admin'), async (req, res) => {
  const a = await prisma.asignatura.findUnique({ where: { id: idDe(req.params.id) } })
  if (!a) return void res.status(404).json({ error: 'Esa asignatura no existe' })
  if (!puedeEditar(req.usuario!, a.profesorId)) return void res.status(403).json({ error: 'Solo el profesor de la asignatura puede añadir herramientas' })
  const nombre = texto(req.body?.nombre).slice(0, 60)
  const url = texto(req.body?.url)
  if (!nombre) return void res.status(400).json({ error: 'Pon el nombre de la herramienta' })
  if (!esUrl(url)) return void res.status(400).json({ error: 'Pon el enlace (https://…)' })
  res.status(201).json(await prisma.herramienta.create({
    data: { asignaturaId: a.id, nombre, url, descripcion: texto(req.body?.descripcion).slice(0, 200) || null, descarga: req.body?.descarga === true || req.body?.descarga === 'on' },
    select: herramientaPublica,
  }))
})

herramientasRouter.delete('/herramientas/:id', requireRol('profesor', 'admin'), async (req, res) => {
  const h = await prisma.herramienta.findUnique({ where: { id: idDe(req.params.id) }, include: { asignatura: true } })
  if (!h) return void res.status(404).json({ error: 'Esa herramienta no existe' })
  if (!puedeEditar(req.usuario!, h.asignatura.profesorId)) return void res.status(403).json({ error: 'Solo el profesor de la asignatura puede quitarla' })
  await prisma.herramienta.delete({ where: { id: h.id } })
  res.status(204).end()
})
