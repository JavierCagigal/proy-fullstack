// Derechos sobre tus datos (RGPD): descargarlos (acceso y portabilidad) y borrar tu cuenta (supresión).
// Los puede ejercer cualquiera con sesión, también un alumno aún sin clase.
import { Router } from 'express'
import { cerrarSesion, requireSesion } from '../auth.js'
import { prisma } from '../db.js'
import { borrarArchivo } from '../storage.js'

export const privacidadRouter = Router()

/** Todo lo tuyo en un JSON que se descarga. */
privacidadRouter.get('/me/datos', requireSesion, async (req, res) => {
  const id = req.usuario!.id
  const [perfil, notas, mensajes, equipos, votos, propuestas, intereses, ofertas, skills, avisos, entregas] = await Promise.all([
    prisma.usuario.findUnique({
      where: { id },
      select: { nombre: true, email: true, rol: true, githubUsername: true, avatarUrl: true, bio: true, creadoEn: true, aceptado: true, clase: { select: { nombre: true } } },
    }),
    prisma.nota.findMany({
      where: { alumnoId: id },
      select: { nota: true, comentario: true, evaluacion: { select: { titulo: true, tipo: true, fecha: true, peso: true, asignatura: { select: { nombre: true } } } } },
    }),
    prisma.mensaje.findMany({
      where: { OR: [{ deId: id }, { paraId: id }] },
      orderBy: { creadoEn: 'asc' },
      select: { creadoEn: true, texto: true, archivoNombre: true, leidoEn: true, de: { select: { nombre: true } }, para: { select: { nombre: true } } },
    }),
    prisma.equipoMiembro.findMany({ where: { usuarioId: id }, select: { equipo: { select: { nombre: true, repoUrl: true, demoUrl: true, entregadoEn: true, reto: { select: { titulo: true } } } } } }),
    prisma.voto.findMany({ where: { usuarioId: id }, select: { equipo: { select: { nombre: true, reto: { select: { titulo: true } } } } } }),
    prisma.propuesta.findMany({ where: { autorId: id }, select: { titulo: true, descripcionMd: true, tecnologias: true, estado: true, creadoEn: true } }),
    prisma.propuestaInteres.findMany({ where: { usuarioId: id }, select: { propuesta: { select: { titulo: true } } } }),
    prisma.oferta.findMany({ where: { autorId: id }, select: { titulo: true, empresa: true, url: true, tipo: true, aprobada: true } }),
    prisma.recurso.findMany({ where: { autorId: id, tipo: 'skill' }, select: { titulo: true, url: true, categoria: true, creadoEn: true } }),
    prisma.aviso.findMany({ where: { autorId: id }, select: { texto: true, creadoEn: true, asignatura: { select: { nombre: true } } } }),
    prisma.entregaMiembro.findMany({ where: { alumnoId: id }, select: { entrega: { select: { url: true, archivoNombre: true, entregadoEn: true, tarea: { select: { titulo: true, asignatura: { select: { nombre: true } } } } } } } }),
  ])
  res.attachment('commit-mis-datos.json').json({
    generado: new Date(),
    perfil,
    notas: notas.map(({ evaluacion: e, ...n }) => ({ asignatura: e.asignatura.nombre, evaluacion: e.titulo, tipo: e.tipo, fecha: e.fecha, vale: `${e.peso} %`, ...n })),
    mensajes: mensajes.map((m) => ({ fecha: m.creadoEn, de: m.de.nombre, para: m.para.nombre, texto: m.texto, archivo: m.archivoNombre, leido: m.leidoEn })),
    retos: equipos.map(({ equipo: e }) => ({ reto: e.reto.titulo, equipo: e.nombre, repo: e.repoUrl, demo: e.demoUrl, entregado: e.entregadoEn })),
    votos: votos.map(({ equipo: e }) => ({ reto: e.reto.titulo, equipo: e.nombre })),
    propuestas,
    teInteresan: intereses.map((i) => i.propuesta.titulo),
    ofertas,
    skills,
    avisos: avisos.map((a) => ({ asignatura: a.asignatura.nombre, fecha: a.creadoEn, texto: a.texto })),
    tareas: entregas.map(({ entrega: e }) => ({ asignatura: e.tarea.asignatura.nombre, tarea: e.tarea.titulo, enlace: e.url, archivo: e.archivoNombre, entregado: e.entregadoEn })),
  })
})

/**
 * Borrar tu cuenta y lo tuyo. Si tienes cosas que usan otros (eres tutor, das asignaturas o creaste retos),
 * antes hay que pasárselas a otro profesor: el admin lo hace desde Clases y Asignaturas.
 */
privacidadRouter.delete('/me', requireSesion, async (req, res) => {
  const u = req.usuario!
  const [tutorDe, asignaturas, retos] = await Promise.all([
    prisma.clase.count({ where: { tutorId: u.id } }),
    prisma.asignatura.count({ where: { profesorId: u.id } }),
    prisma.reto.count({ where: { creadoPorId: u.id } }),
  ])
  if (tutorDe || asignaturas || retos) {
    return void res.status(409).json({ error: 'Tienes clases, asignaturas o retos a tu nombre: pide al admin que los pase a otro profesor y vuelve a intentarlo' })
  }
  if (u.rol === 'admin' && (await prisma.usuario.count({ where: { rol: 'admin' } })) === 1) {
    return void res.status(409).json({ error: 'Eres el único admin: nombra antes a otro admin' })
  }
  // Los archivos de tus conversaciones desaparecen con ellas
  const archivos = await prisma.mensaje.findMany({ where: { OR: [{ deId: u.id }, { paraId: u.id }], archivoPath: { not: null } }, select: { archivoPath: true } })
  await prisma.$transaction([
    prisma.recurso.deleteMany({ where: { autorId: u.id, temaId: null } }), // tus skills (no tienen cascada)
    prisma.usuario.delete({ where: { id: u.id } }), // notas, mensajes, equipos, votos, propuestas, ofertas y avisos caen en cascada
  ])
  for (const { archivoPath } of archivos) await borrarArchivo(archivoPath!).catch((e) => console.error('No se pudo borrar', archivoPath, e))
  cerrarSesion(res)
  res.status(204).end()
})
