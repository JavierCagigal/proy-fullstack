// Clases (grupos): cada una con su tutor y un código. El alumno entra con el código y el tutor lo acepta,
// o escanea el QR del tutor (invitación secreta) y entra directamente (docs/PLAN.md §11).
import { randomInt, randomUUID } from 'node:crypto'
import { Router, type Request, type Response } from 'express'
import { requireRol, requireSesion, usuarioPublico, type UsuarioSesion } from '../auth.js'
import { prisma } from '../db.js'
import { idDe, texto } from '../validar.js'

export const clasesRouter = Router()

/**
 * Las clases que ve cada uno: el alumno, la suya; el profesor, en las que es tutor, da alguna asignatura o ha creado un reto;
 * el admin, todas (null).
 */
export async function misClases(u: UsuarioSesion): Promise<number[] | null> {
  if (u.rol === 'admin') return null
  if (u.rol === 'alumno') return u.claseId && u.aceptado ? [u.claseId] : []
  const clases = await prisma.clase.findMany({
    where: { OR: [{ tutorId: u.id }, { asignaturas: { some: { profesorId: u.id } } }, { retos: { some: { creadoPorId: u.id } } }] },
    select: { id: true },
  })
  return clases.map((c) => c.id)
}
/** Filtro de Prisma: solo lo de esas clases. */
export const enClases = (ids: number[] | null) => (ids ? { claseId: { in: ids } } : {})
export const veo = (ids: number[] | null, claseId: number) => !ids || ids.includes(claseId)

// Sin 0/O ni 1/I, para que no haya dudas al dictarlo en clase
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
// ponytail: 32^6 ≈ 10^9 códigos; si alguna vez se repite, la restricción UNIQUE da un 500 y se vuelve a intentar.
const nuevoCodigo = () => Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join('')

/** Todas las clases, para elegir dónde crear una asignatura o un reto. */
clasesRouter.get('/clases', requireRol('profesor', 'admin'), async (_req, res) => {
  res.json(await prisma.clase.findMany({ orderBy: { nombre: 'asc' }, select: { id: true, nombre: true, codigo: true, tutor: { select: { id: true, nombre: true } } } }))
})

clasesRouter.post('/clases', requireRol('profesor', 'admin'), async (req, res) => {
  const nombre = texto(req.body?.nombre).slice(0, 60)
  if (!nombre) return void res.status(400).json({ error: 'Ponle nombre a la clase (por ejemplo, 2º DAW 2026/27)' })
  res.status(201).json(await prisma.clase.create({ data: { nombre, codigo: nuevoCodigo(), tutorId: req.usuario!.id }, select: { id: true, nombre: true, codigo: true } }))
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
