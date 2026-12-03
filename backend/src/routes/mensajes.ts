// Mensajes privados entre personas que comparten clase (alumno con alumno o con sus profesores): texto y archivos.
// Sin tiempo real: la conversación abierta se refresca cada pocos segundos desde el navegador.
import { Router } from 'express'
import { requireRol, type UsuarioSesion } from '../auth.js'
import { prisma } from '../db.js'
import type { Prisma } from '../generated/prisma/client.js'
import { archivoNoValido, hayStorage, rutaArchivo, SIN_STORAGE, urlDeDescarga, urlDeSubida } from '../storage.js'
import { idDe, texto } from '../validar.js'
import { misClases } from './clases.js'

export const mensajesRouter = Router()
mensajesRouter.use('/mensajes', requireRol())

const persona = { id: true, nombre: true, rol: true, avatarUrl: true } as const
const mensajePublico = { id: true, deId: true, texto: true, archivoNombre: true, archivoBytes: true, creadoEn: true, leidoEn: true } as const

/** A quién puede escribir: los alumnos aceptados y los profesores de sus clases (el admin, a cualquiera). */
async function contactosWhere(u: UsuarioSesion): Promise<Prisma.UsuarioWhereInput> {
  const ids = await misClases(u)
  if (ids === null) return { id: { not: u.id }, rol: { not: 'admin' } }
  return {
    id: { not: u.id },
    OR: [
      { rol: 'alumno', aceptado: true, claseId: { in: ids } },
      { rol: 'profesor', OR: [{ profesorEn: { some: { claseId: { in: ids } } } }, { tutorDe: { some: { id: { in: ids } } } }] },
    ],
  }
}
const contacto = async (u: UsuarioSesion, otroId: number) =>
  prisma.usuario.findFirst({ where: { AND: [await contactosWhere(u), { id: otroId }] }, select: persona })

const entre = (a: number, b: number) => ({ OR: [{ deId: a, paraId: b }, { deId: b, paraId: a }] })

/** Tus conversaciones (la última primero, con lo que no has leído) y a quién puedes escribir. */
mensajesRouter.get('/mensajes', async (req, res) => {
  const u = req.usuario!
  const [mensajes, contactos] = await Promise.all([
    // ponytail: agrupa en memoria los 500 últimos; si una clase llegara a tanto, pasar a un GROUP BY.
    prisma.mensaje.findMany({
      where: { OR: [{ deId: u.id }, { paraId: u.id }] },
      orderBy: { creadoEn: 'desc' },
      take: 500,
      select: { ...mensajePublico, paraId: true, de: { select: persona }, para: { select: persona } },
    }),
    prisma.usuario.findMany({ where: await contactosWhere(u), orderBy: [{ rol: 'desc' }, { nombre: 'asc' }], select: persona }),
  ])
  const porPersona = new Map<number, { con: (typeof mensajes)[number]['de']; ultimo: (typeof mensajes)[number]; noLeidos: number }>()
  for (const m of mensajes) {
    const con = m.deId === u.id ? m.para : m.de
    const c = porPersona.get(con.id) ?? porPersona.set(con.id, { con, ultimo: m, noLeidos: 0 }).get(con.id)!
    if (m.paraId === u.id && !m.leidoEn) c.noLeidos++
  }
  const conversaciones = [...porPersona.values()].map(({ con, ultimo, noLeidos }) => ({
    con, noLeidos, ultimo: { texto: ultimo.texto, archivoNombre: ultimo.archivoNombre, creadoEn: ultimo.creadoEn, mio: ultimo.deId === u.id },
  }))
  res.json({ conversaciones, contactos })
})

/** Descarga de un archivo: solo quien lo envió o quien lo recibió (a los demás, como si no existiera). */
mensajesRouter.get('/mensajes/archivo/:id', async (req, res) => {
  const m = await prisma.mensaje.findUnique({ where: { id: idDe(req.params.id) } })
  const u = req.usuario!
  if (!m?.archivoPath || (m.deId !== u.id && m.paraId !== u.id)) return void res.status(404).json({ error: 'Ese archivo no existe' })
  res.redirect(302, await urlDeDescarga(m.archivoPath, m.archivoNombre ?? 'archivo'))
})

/** La conversación con alguien (los 200 últimos mensajes). Al abrirla, lo que te ha enviado pasa a leído. */
mensajesRouter.get('/mensajes/:otroId', async (req, res) => {
  const u = req.usuario!
  const otroId = idDe(req.params.otroId)
  // Con quien ya no comparte clase se puede seguir leyendo lo que hubo, pero no escribirle
  const con = (await contacto(u, otroId)) ?? (await prisma.mensaje.findFirst({ where: entre(u.id, otroId) }) && (await prisma.usuario.findUnique({ where: { id: otroId }, select: persona })))
  if (!con) return void res.status(404).json({ error: 'No puedes escribir a esa persona' })
  await prisma.mensaje.updateMany({ where: { deId: otroId, paraId: u.id, leidoEn: null }, data: { leidoEn: new Date() } })
  const mensajes = await prisma.mensaje.findMany({ where: entre(u.id, otroId), orderBy: { creadoEn: 'desc' }, take: 200, select: mensajePublico })
  res.json({ con, puedeEscribir: !!(await contacto(u, otroId)), mensajes: mensajes.reverse() })
})

/** Enviar texto, un archivo o las dos cosas. Con archivo, devuelve la URL firmada para que el navegador lo suba. */
mensajesRouter.post('/mensajes/:otroId', async (req, res) => {
  const u = req.usuario!
  const otro = await contacto(u, idDe(req.params.otroId))
  if (!otro) return void res.status(403).json({ error: 'Solo puedes escribir a gente de tus clases' })
  const t = texto(req.body?.texto)
  const archivo = req.body?.archivo
  if (!t && !archivo) return void res.status(400).json({ error: 'Escribe algo o adjunta un archivo' })
  if (t.length > 2000) return void res.status(400).json({ error: 'El mensaje tiene un máximo de 2000 caracteres' })
  let archivoData = {}
  let path: string | null = null
  if (archivo) {
    const nombre = texto(archivo.nombre).slice(-120)
    const noValido = archivoNoValido(nombre, Number(archivo.bytes))
    if (noValido) return void res.status(400).json({ error: noValido })
    if (!hayStorage()) return void res.status(503).json({ error: SIN_STORAGE })
    path = rutaArchivo(`mensajes/${u.id}`, nombre)
    archivoData = { archivoPath: path, archivoNombre: nombre, archivoBytes: Number(archivo.bytes) }
  }
  const mensaje = await prisma.mensaje.create({ data: { deId: u.id, paraId: otro.id, texto: t || null, ...archivoData }, select: mensajePublico })
  res.status(201).json({ mensaje, uploadUrl: path ? await urlDeSubida(path) : null })
})
