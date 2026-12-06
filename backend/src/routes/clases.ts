// Clases (grupos): cada una con su tutor y un código. El alumno entra con el código y el tutor lo acepta,
// o escanea el QR del tutor (invitación secreta) y entra directamente (docs/PLAN.md §11).
import { randomInt, randomUUID } from 'node:crypto'
import { Router, type Request, type Response } from 'express'
import { requireRol, requireSesion, usuarioPublico, type UsuarioSesion } from '../auth.js'
import { prisma } from '../db.js'
import type { Prisma } from '../generated/prisma/client.js'
import { idDe, texto } from '../validar.js'

export const clasesRouter = Router()

/**
 * Las clases que ve cada uno: el alumno, la suya; el profesor, las que le ha asignado el admin (y en las que es tutor,
 * da alguna asignatura o ha creado un reto); el admin, todas (null).
 */
export async function misClases(u: UsuarioSesion): Promise<number[] | null> {
  if (u.rol === 'admin') return null
  if (u.rol === 'alumno') return u.claseId && u.aceptado ? [u.claseId] : []
  const clases = await prisma.clase.findMany({
    where: { OR: [{ tutorId: u.id }, { profesores: { some: { profesorId: u.id } } }, { asignaturas: { some: { profesorId: u.id } } }, { retos: { some: { creadoPorId: u.id } } }] },
    select: { id: true },
  })
  return clases.map((c) => c.id)
}

/** Si puede crear asignaturas y retos en esa clase: el admin, en cualquiera; un profesor, en las que le ha asignado el admin. */
export async function daClaseEn(u: UsuarioSesion, claseId: number) {
  if (u.rol === 'admin') return true
  return !!(await prisma.claseProfesor.findUnique({ where: { claseId_profesorId: { claseId, profesorId: u.id } } }))
}

/** Mete a un profesor en una clase (si ya estaba, no pasa nada). */
export const asignarProfesor = (claseId: number, profesorId: number) =>
  prisma.claseProfesor.upsert({ where: { claseId_profesorId: { claseId, profesorId } }, create: { claseId, profesorId }, update: {} })
/** Filtro de Prisma: solo lo de esas clases. */
export const enClases = (ids: number[] | null) => (ids ? { claseId: { in: ids } } : {})
export const veo = (ids: number[] | null, claseId: number) => !ids || ids.includes(claseId)

/**
 * Filtro de Prisma: las asignaturas que ve cada uno. El alumno, las de su clase; el profesor, solo las que da él
 * (no las de sus compañeros, aunque sean de su misma clase); el admin, todas.
 */
export async function misAsignaturas(u: UsuarioSesion): Promise<Prisma.AsignaturaWhereInput> {
  return u.rol === 'profesor' ? { profesorId: u.id } : enClases(await misClases(u))
}
/** Si ve esa asignatura (el mismo criterio que misAsignaturas). */
export async function veoAsignatura(u: UsuarioSesion, a: { claseId: number; profesorId: number }) {
  return u.rol === 'profesor' ? a.profesorId === u.id : veo(await misClases(u), a.claseId)
}

// Sin 0/O ni 1/I, para que no haya dudas al dictarlo en clase
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
// ponytail: 32^6 ≈ 10^9 códigos; si alguna vez se repite, la restricción UNIQUE da un 500 y se vuelve a intentar.
const nuevoCodigo = () => Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join('')

/** Las clases donde puede crear asignaturas y retos: el profesor, las suyas; el admin, todas (con sus profesores, para gestionarlas). */
clasesRouter.get('/clases', requireRol('profesor', 'admin'), async (req, res) => {
  const u = req.usuario!
  res.json(await prisma.clase.findMany({
    where: u.rol === 'admin' ? {} : { profesores: { some: { profesorId: u.id } } },
    orderBy: { nombre: 'asc' },
    select: {
      id: true, nombre: true, codigo: true, tutor: { select: { id: true, nombre: true } },
      profesores: { orderBy: { profesor: { nombre: 'asc' } }, select: { profesor: { select: { id: true, nombre: true } } } },
      _count: { select: { alumnos: { where: { aceptado: true } }, asignaturas: true } },
    },
  }))
})

// ── Gestión de clases: solo el admin ───────────────────────────────────────

/** Un profesor por su id (para tutor o profesor de una clase), o null. */
const profesor = async (id: unknown) => {
  const p = await prisma.usuario.findUnique({ where: { id: idDe(id) } })
  return p?.rol === 'profesor' ? p : null
}

clasesRouter.post('/clases', requireRol('admin'), async (req, res) => {
  const nombre = texto(req.body?.nombre).slice(0, 60)
  if (!nombre) return void res.status(400).json({ error: 'Ponle nombre a la clase (por ejemplo, 2º DAW 2026/27)' })
  const tutor = await profesor(req.body?.tutorId)
  if (!tutor) return void res.status(400).json({ error: 'Elige un profesor como tutor' })
  res.status(201).json(await prisma.clase.create({
    data: { nombre, codigo: nuevoCodigo(), tutorId: tutor.id, profesores: { create: { profesorId: tutor.id } } },
    select: { id: true, nombre: true, codigo: true },
  }))
})

clasesRouter.patch('/clases/:id', requireRol('admin'), async (req, res) => {
  const c = await prisma.clase.findUnique({ where: { id: idDe(req.params.id) } })
  if (!c) return void res.status(404).json({ error: 'Esa clase no existe' })
  const nombre = req.body?.nombre === undefined ? c.nombre : texto(req.body.nombre).slice(0, 60)
  if (!nombre) return void res.status(400).json({ error: 'Ponle nombre a la clase' })
  const tutor = req.body?.tutorId === undefined ? { id: c.tutorId } : await profesor(req.body.tutorId)
  if (!tutor) return void res.status(400).json({ error: 'El tutor tiene que ser un profesor' })
  await asignarProfesor(c.id, tutor.id) // el tutor da clase en su grupo
  res.json(await prisma.clase.update({ where: { id: c.id }, data: { nombre, tutorId: tutor.id }, select: { id: true, nombre: true, tutorId: true } }))
})

clasesRouter.delete('/clases/:id', requireRol('admin'), async (req, res) => {
  const { count } = await prisma.clase.deleteMany({ where: { id: idDe(req.params.id) } }) // arrastra sus asignaturas y retos; los alumnos quedan sin clase
  res.status(count ? 204 : 404).end()
})

clasesRouter.put('/clases/:id/profesores/:profesorId', requireRol('admin'), async (req, res) => {
  const c = await prisma.clase.findUnique({ where: { id: idDe(req.params.id) } })
  const p = await profesor(req.params.profesorId)
  if (!c || !p) return void res.status(404).json({ error: 'Esa clase o ese profesor no existen' })
  await asignarProfesor(c.id, p.id)
  res.status(204).end()
})

clasesRouter.delete('/clases/:id/profesores/:profesorId', requireRol('admin'), async (req, res) => {
  const c = await prisma.clase.findUnique({ where: { id: idDe(req.params.id) } })
  if (!c) return void res.status(404).json({ error: 'Esa clase no existe' })
  if (c.tutorId === idDe(req.params.profesorId)) return void res.status(400).json({ error: 'Es el tutor: cambia antes el tutor de la clase' })
  await prisma.claseProfesor.deleteMany({ where: { claseId: c.id, profesorId: idDe(req.params.profesorId) } })
  res.status(204).end()
})

/**
 * La clase de un código (queda pendiente de que el tutor acepte) o de una invitación del QR (entra directamente).
 * Devuelve la clase y si entra ya aceptado, o un mensaje de error.
 */
export async function claseParaEntrar(body: any) {
  const invitacion = texto(body?.invitacion)
  if (invitacion) {
    const clase = await prisma.clase.findUnique({ where: { invitacion } })
    return clase ? { clase, aceptado: true } : 'Ese QR ya no vale: pídele a tu tutor que te enseñe el nuevo'
  }
  const clase = await prisma.clase.findUnique({ where: { codigo: texto(body?.codigo).toUpperCase() } })
  return clase ? { clase, aceptado: false } : 'Ese código no es de ninguna clase. Pídeselo a tu tutor'
}

/** El alumno sin clase mete el código (queda pendiente) o escanea el QR (entra). */
clasesRouter.post('/clases/unirse', requireSesion, async (req, res) => {
  const u = req.usuario!
  if (u.rol !== 'alumno') return void res.status(400).json({ error: 'Solo los alumnos se unen con código' })
  if (u.claseId && u.aceptado) return void res.status(409).json({ error: 'Ya estás en una clase' })
  const entrada = await claseParaEntrar(req.body)
  if (typeof entrada === 'string') return void res.status(404).json({ error: entrada })
  res.json(await prisma.usuario.update({ where: { id: u.id }, data: { claseId: entrada.clase.id, aceptado: entrada.aceptado }, select: usuarioPublico }))
})

/** La clase de la URL, si quien la pide es su tutor o un admin (si no, responde 404/403 y devuelve undefined). */
async function claseQueGestiono(req: Request, res: Response) {
  const clase = await prisma.clase.findUnique({ where: { id: idDe(req.params.id) } })
  if (!clase) return void res.status(404).json({ error: 'Esa clase no existe' })
  if (req.usuario!.rol !== 'admin' && clase.tutorId !== req.usuario!.id) return void res.status(403).json({ error: 'Solo el tutor de la clase puede hacer esto' })
  return clase
}

/** QR nuevo: el anterior deja de valer (por si se ha compartido fuera de clase). */
clasesRouter.post('/clases/:id/invitacion', requireRol('profesor', 'admin'), async (req, res) => {
  const clase = await claseQueGestiono(req, res)
  if (!clase) return
  res.json(await prisma.clase.update({ where: { id: clase.id }, data: { invitacion: randomUUID() }, select: { invitacion: true } }))
})

/** El alumno pendiente (o ya aceptado) de esa clase, si quien lo pide es su tutor o un admin. */
async function alumnoDeMiClase(req: Request, res: Response) {
  const clase = await claseQueGestiono(req, res)
  if (!clase) return
  const alumno = await prisma.usuario.findUnique({ where: { id: idDe(req.params.alumnoId) } })
  if (alumno?.rol !== 'alumno' || alumno.claseId !== clase.id) return void res.status(404).json({ error: 'Ese alumno no está en esta clase' })
  return alumno
}

clasesRouter.post('/clases/:id/alumnos/:alumnoId/aceptar', requireRol('profesor', 'admin'), async (req, res) => {
  const a = await alumnoDeMiClase(req, res)
  if (!a) return
  await prisma.usuario.update({ where: { id: a.id }, data: { aceptado: true } })
  res.status(204).end()
})

/** Rechazar una solicitud o sacar a alguien de la clase: vuelve a necesitar un código. */
clasesRouter.delete('/clases/:id/alumnos/:alumnoId', requireRol('profesor', 'admin'), async (req, res) => {
  const a = await alumnoDeMiClase(req, res)
  if (!a) return
  await prisma.usuario.update({ where: { id: a.id }, data: { claseId: null, aceptado: false } })
  res.status(204).end()
})
