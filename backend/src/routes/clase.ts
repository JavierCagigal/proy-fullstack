// La clase: perfiles de alumnos y profesores de cada grupo, con su GitHub y sus proyectos (docs/PLAN.md §1 y §7).
import { Router } from 'express'
import { requireRol, usuarioPublico } from '../auth.js'
import { prisma } from '../db.js'
import { idDe, texto } from '../validar.js'
import { misClases, veo } from './clases.js'

export const claseRouter = Router()
claseRouter.use('/clase', requireRol())

// Lo que se enseña de cada persona (nunca el email ni el hash)
const perfil = { id: true, nombre: true, rol: true, githubUsername: true, avatarUrl: true, bio: true } as const

/**
 * Una clase: sus alumnos aceptados y sus profesores (el tutor y los que dan alguna asignatura).
 * ?id= elige entre las clases que ve el usuario; el tutor (y el admin) ve además el código y las solicitudes pendientes.
 */
claseRouter.get('/clase', async (req, res) => {
  const u = req.usuario!
  const ids = await misClases(u)
  const clases = await prisma.clase.findMany({
    where: ids ? { id: { in: ids } } : {},
    orderBy: { nombre: 'asc' },
    select: { id: true, nombre: true, codigo: true, invitacion: true, tutorId: true, tutor: { select: { id: true, nombre: true } } },
  })
  // La pedida; si no, la suya como tutor; si no, la primera
  const c = clases.find((x) => x.id === Number(req.query.id)) ?? clases.find((x) => x.tutorId === u.id) ?? clases[0]
  if (!c) return void res.json({ clases: [], clase: null, personas: [], solicitudes: [] })

  const gestiona = u.rol === 'admin' || c.tutorId === u.id
  const [personas, solicitudes] = await Promise.all([
    prisma.usuario.findMany({
      where: {
        OR: [
          { rol: 'alumno', claseId: c.id, aceptado: true },
          { rol: 'profesor', OR: [{ profesorEn: { some: { claseId: c.id } } }, { asignaturas: { some: { claseId: c.id } } }] },
        ],
      },
      orderBy: [{ rol: 'desc' }, { nombre: 'asc' }], // profesor antes que alumno
      select: {
        ...perfil,
        miembroDe: { where: { equipo: { reto: { claseId: c.id } } }, select: { equipo: { select: { reto: { select: { titulo: true } } } } } },
        propuestas: { select: { tecnologias: true } },
        asignaturas: { where: { claseId: c.id }, orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } }, // las que imparte aquí un profesor
      },
    }),
    gestiona
      ? prisma.usuario.findMany({ where: { rol: 'alumno', claseId: c.id, aceptado: false }, orderBy: { creadoEn: 'asc' }, select: { id: true, nombre: true, email: true, creadoEn: true } })
      : [],
  ])
  // Las pegatinas de "su portátil": los retos en los que ha participado y las tecnologías de sus propuestas
  res.json({
    clases: clases.map(({ id, nombre }) => ({ id, nombre })),
    // El código solo lo ven los profesores: lo reparte el tutor
    clase: { id: c.id, nombre: c.nombre, tutor: c.tutor, gestiona, codigo: u.rol === 'alumno' ? null : c.codigo, invitacion: gestiona ? c.invitacion : null }, // el QR, solo su tutor
    personas: personas.map(({ miembroDe, propuestas, ...p }) => ({
      ...p,
      retos: miembroDe.map((m) => m.equipo.reto.titulo),
      tecnologias: [...new Set(propuestas.flatMap((x) => x.tecnologias))],
    })),
    solicitudes,
  })
})

claseRouter.get('/clase/:id', async (req, res) => {
  const u = await prisma.usuario.findUnique({
    where: { id: idDe(req.params.id) },
    select: {
      ...perfil, claseId: true, aceptado: true,
      miembroDe: {
        select: {
          equipo: {
            select: {
              nombre: true, repoUrl: true, demoUrl: true, entregadoEn: true,
              reto: { select: { id: true, titulo: true, fin: true } },
            },
          },
        },
      },
      propuestas: { orderBy: { creadoEn: 'desc' }, select: { id: true, titulo: true, tecnologias: true, estado: true } },
      asignaturas: { orderBy: { nombre: 'asc' }, select: { id: true, nombre: true } },
    },
  })
  // Los profesores son de todo el centro; un alumno, solo de su clase (y aceptado)
  const visible = u && (u.rol === 'profesor' || u.id === req.usuario!.id || (u.rol === 'alumno' && u.aceptado && u.claseId && veo(await misClases(req.usuario!), u.claseId)))
  if (!visible) return void res.status(404).json({ error: 'No existe' })
  const { miembroDe, claseId: _c, aceptado: _a, ...resto } = u
  res.json({ ...resto, equipos: miembroDe.map((m) => m.equipo) })
})

/** Cada uno edita su propio perfil: nombre, usuario de GitHub y bio. */
claseRouter.patch('/me', requireRol(), async (req, res) => {
  const nombre = texto(req.body?.nombre)
  const githubUsername = texto(req.body?.githubUsername).replace(/^@/, '')
  const bio = texto(req.body?.bio)
  if (!nombre) return void res.status(400).json({ error: 'Pon tu nombre' })
  // Formato de GitHub: letras, números y guiones, hasta 39 caracteres
  if (githubUsername && !/^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(githubUsername)) {
    return void res.status(400).json({ error: 'Ese usuario de GitHub no es válido' })
  }
  if (bio.length > 280) return void res.status(400).json({ error: 'La bio tiene un máximo de 280 caracteres' })
  res.json(await prisma.usuario.update({
    where: { id: req.usuario!.id },
    data: { nombre, githubUsername: githubUsername || null, bio: bio || null },
    select: usuarioPublico,
  }))
})
