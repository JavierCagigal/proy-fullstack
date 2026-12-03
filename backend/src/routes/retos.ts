// Bloque C: retos / hackathons con equipos, entregas y votos (docs/PLAN.md §2).
// Reglas: un alumno, un equipo por reto y un voto por reto (las garantiza la BD); nunca a tu propio equipo (API).
import { Router, type Request, type Response } from 'express'
import { requireRol } from '../auth.js'
import { prisma } from '../db.js'
import { esDuplicado, esUrl, fecha, idDe, texto } from '../validar.js'
import { daClaseEn, enClases, misClases, veo } from './clases.js'

export const retosRouter = Router()
retosRouter.use(['/retos', '/equipos'], requireRol())

type Estado = 'proximo' | 'abierto' | 'cerrado'
const estado = (r: { inicio: Date; fin: Date }, ahora = new Date()): Estado =>
  ahora < r.inicio ? 'proximo' : ahora <= r.fin ? 'abierto' : 'cerrado'

const puedeGestionar = (req: Request, r: { creadoPorId: number }) => req.usuario!.rol === 'admin' || req.usuario!.id === r.creadoPorId

/** El equipo del usuario en ese reto, si tiene. */
const miEquipo = (retoId: number, usuarioId: number) =>
  prisma.equipoMiembro.findUnique({ where: { retoId_usuarioId: { retoId, usuarioId } } })

function error(res: Response, status: number, mensaje: string) {
  res.status(status).json({ error: mensaje })
}

/** Un alumno solo participa en los retos de su clase (para él, los demás no existen). */
const esDeOtraClase = (req: Request, r: { claseId: number }) => req.usuario!.claseId !== r.claseId

// ── Retos ──────────────────────────────────────────────────────────────────

retosRouter.get('/retos', async (req, res) => {
  const retos = await prisma.reto.findMany({
    where: enClases(await misClases(req.usuario!)),
    orderBy: { inicio: 'desc' },
    select: {
      id: true, titulo: true, inicio: true, fin: true, maxMiembros: true,
      clase: { select: { id: true, nombre: true } },
      asignatura: { select: { id: true, nombre: true } },
      _count: { select: { equipos: true } },
      equipos: { where: { miembros: { some: { usuarioId: req.usuario!.id } } }, select: { id: true, nombre: true } },
    },
  })
  res.json(retos.map(({ equipos, ...r }) => ({ ...r, estado: estado(r), miEquipo: equipos[0] ?? null })))
})

function datosReto(body: any) {
  const titulo = texto(body?.titulo)
  const descripcionMd = texto(body?.descripcionMd)
  const inicio = fecha(body?.inicio)
  const fin = fecha(body?.fin)
  const maxMiembros = body?.maxMiembros ? Number(body.maxMiembros) : 4
  if (!titulo || !descripcionMd) return 'Pon un título y una descripción'
  if (!inicio || !fin || fin <= inicio) return 'El reto tiene que acabar después de empezar'
  if (!(Number.isInteger(maxMiembros) && maxMiembros >= 1 && maxMiembros <= 10)) return 'Los equipos son de 1 a 10 personas'
  const asignaturaId = body?.asignaturaId ? idDe(body.asignaturaId) : null
  const claseId = body?.claseId ? idDe(body.claseId) : null
  return { titulo, descripcionMd, inicio, fin, maxMiembros, asignaturaId, claseId }
}

/** La clase del reto: la de su asignatura, si tiene, o la elegida. Devuelve el id o un mensaje de error. */
async function claseDelReto(d: { asignaturaId: number | null; claseId: number | null }) {
  if (d.asignaturaId) {
    const a = await prisma.asignatura.findUnique({ where: { id: d.asignaturaId } })
    if (!a) return 'Esa asignatura no existe'
    if (d.claseId && d.claseId !== a.claseId) return 'Esa asignatura es de otra clase'
    return a.claseId
  }
  if (!d.claseId || !(await prisma.clase.findUnique({ where: { id: d.claseId } }))) return 'Elige la clase'
  return d.claseId
}

retosRouter.post('/retos', requireRol('profesor', 'admin'), async (req, res) => {
  const data = datosReto(req.body)
  if (typeof data === 'string') return error(res, 400, data)
  const claseId = await claseDelReto(data)
  if (typeof claseId === 'string') return error(res, 400, claseId)
  if (!(await daClaseEn(req.usuario!, claseId))) return error(res, 403, 'Solo puedes crear retos en tus clases')
  res.status(201).json(await prisma.reto.create({ data: { ...data, claseId, creadoPorId: req.usuario!.id } }))
})

retosRouter.get('/retos/:id', async (req, res) => {
  const r = await prisma.reto.findUnique({
    where: { id: idDe(req.params.id) },
    include: {
      asignatura: { select: { id: true, nombre: true } },
      creadoPor: { select: { nombre: true } },
      equipos: {
        orderBy: { id: 'asc' },
        include: {
          miembros: { select: { usuario: { select: { id: true, nombre: true, githubUsername: true } } } },
          _count: { select: { votos: true } },
        },
      },
    },
  })
  if (!r || !veo(await misClases(req.usuario!), r.claseId)) return error(res, 404, 'Ese reto no existe')
  const yo = req.usuario!
  const est = estado(r)
  const gestiona = puedeGestionar(req, r)
  const voto = await prisma.voto.findUnique({ where: { retoId_usuarioId: { retoId: r.id, usuarioId: yo.id } } })
  // Los votos se ven al cerrar el reto (antes, solo quien lo gestiona), para no influir en la votación
  const verVotos = est === 'cerrado' || gestiona
  res.json({
    id: r.id, titulo: r.titulo, descripcionMd: r.descripcionMd, inicio: r.inicio, fin: r.fin, maxMiembros: r.maxMiembros,
    asignatura: r.asignatura, creadoPor: r.creadoPor, estado: est, puedeGestionar: gestiona,
    miEquipoId: r.equipos.find((e) => e.miembros.some((m) => m.usuario.id === yo.id))?.id ?? null,
    miVotoEquipoId: voto?.equipoId ?? null,
    equipos: r.equipos.map((e) => ({
      id: e.id, nombre: e.nombre, repoUrl: e.repoUrl, demoUrl: e.demoUrl, entregadoEn: e.entregadoEn,
      miembros: e.miembros.map((m) => m.usuario),
      votos: verVotos ? e._count.votos : null,
    })),
  })
})

retosRouter.patch('/retos/:id', async (req, res) => {
  const r = await prisma.reto.findUnique({ where: { id: idDe(req.params.id) } })
  if (!r) return error(res, 404, 'Ese reto no existe')
  if (!puedeGestionar(req, r)) return error(res, 403, 'Solo quien creó el reto puede cambiarlo')
  // Al cambiar la asignatura, la clase sale de ella (no se mezcla con la anterior)
  const data = datosReto({ ...r, ...req.body, ...(req.body?.asignaturaId !== undefined && req.body?.claseId === undefined ? { claseId: null } : {}) })
  if (typeof data === 'string') return error(res, 400, data)
  const claseId = await claseDelReto(data)
  if (typeof claseId === 'string') return error(res, 400, claseId)
  res.json(await prisma.reto.update({ where: { id: r.id }, data: { ...data, claseId } }))
})

retosRouter.delete('/retos/:id', async (req, res) => {
  const r = await prisma.reto.findUnique({ where: { id: idDe(req.params.id) } })
  if (!r) return error(res, 404, 'Ese reto no existe')
  if (!puedeGestionar(req, r)) return error(res, 403, 'Solo quien creó el reto puede borrarlo')
  await prisma.reto.delete({ where: { id: r.id } })
  res.status(204).end()
})

// ── Equipos (solo alumnos) ─────────────────────────────────────────────────

retosRouter.post('/retos/:id/equipos', requireRol('alumno'), async (req, res) => {
  const r = await prisma.reto.findUnique({ where: { id: idDe(req.params.id) } })
  if (!r || esDeOtraClase(req, r)) return error(res, 404, 'Ese reto no existe')
  if (estado(r) === 'cerrado') return error(res, 400, 'El reto ya ha terminado')
  const nombre = texto(req.body?.nombre).slice(0, 40)
  if (!nombre) return error(res, 400, 'Ponle nombre al equipo')
  if (await miEquipo(r.id, req.usuario!.id)) return error(res, 409, 'Ya tienes equipo en este reto')
  try {
    const equipo = await prisma.$transaction(async (tx) => {
      const nuevo = await tx.equipo.create({ data: { retoId: r.id, nombre } })
      await tx.equipoMiembro.create({ data: { equipoId: nuevo.id, retoId: r.id, usuarioId: req.usuario!.id } })
      return nuevo
    })
    res.status(201).json(equipo)
  } catch (e) {
    if (esDuplicado(e)) return error(res, 409, 'Ya hay un equipo con ese nombre')
    throw e
  }
})

/** Carga el equipo y su reto. */
const equipoConReto = (id: unknown) =>
  prisma.equipo.findUnique({ where: { id: idDe(id) }, include: { reto: true, _count: { select: { miembros: true } } } })

retosRouter.post('/equipos/:id/unirse', requireRol('alumno'), async (req, res) => {
  const e = await equipoConReto(req.params.id)
  if (!e || esDeOtraClase(req, e.reto)) return error(res, 404, 'Ese equipo no existe')
  if (estado(e.reto) === 'cerrado') return error(res, 400, 'El reto ya ha terminado')
  if (e._count.miembros >= e.reto.maxMiembros) return error(res, 400, 'El equipo está completo')
  try {
    await prisma.equipoMiembro.create({ data: { equipoId: e.id, retoId: e.retoId, usuarioId: req.usuario!.id } })
  } catch (err) {
    if (esDuplicado(err)) return error(res, 409, 'Ya tienes equipo en este reto') // UNIQUE(retoId, usuarioId)
    throw err
  }
  res.status(204).end()
})

retosRouter.post('/equipos/:id/salir', requireRol('alumno'), async (req, res) => {
  const e = await equipoConReto(req.params.id)
  if (!e || esDeOtraClase(req, e.reto)) return error(res, 404, 'Ese equipo no existe')
  if (estado(e.reto) === 'cerrado') return error(res, 400, 'El reto ya ha terminado')
  const { count } = await prisma.equipoMiembro.deleteMany({ where: { equipoId: e.id, usuarioId: req.usuario!.id } })
  if (!count) return error(res, 400, 'No estás en ese equipo')
  // Un equipo sin nadie desaparece
  if (e._count.miembros === 1) await prisma.equipo.delete({ where: { id: e.id } })
  res.status(204).end()
})

retosRouter.patch('/equipos/:id/entrega', requireRol('alumno'), async (req, res) => {
  const e = await equipoConReto(req.params.id)
  if (!e || esDeOtraClase(req, e.reto)) return error(res, 404, 'Ese equipo no existe')
  if (!(await prisma.equipoMiembro.findUnique({ where: { equipoId_usuarioId: { equipoId: e.id, usuarioId: req.usuario!.id } } }))) {
    return error(res, 403, 'Solo los miembros del equipo pueden entregar')
  }
  if (estado(e.reto) !== 'abierto') return error(res, 400, 'Solo se entrega mientras el reto está abierto')
  const repoUrl = texto(req.body?.repoUrl)
  const demoUrl = texto(req.body?.demoUrl)
  if (!esUrl(repoUrl)) return error(res, 400, 'Pon la URL del repositorio (https://…)')
  if (demoUrl && !esUrl(demoUrl)) return error(res, 400, 'La demo tiene que ser una URL (https://…)')
  res.json(await prisma.equipo.update({ where: { id: e.id }, data: { repoUrl, demoUrl: demoUrl || null, entregadoEn: new Date() } }))
})

// ── Votos (solo alumnos) ───────────────────────────────────────────────────

retosRouter.put('/retos/:id/voto', requireRol('alumno'), async (req, res) => {
  const r = await prisma.reto.findUnique({ where: { id: idDe(req.params.id) } })
  if (!r || esDeOtraClase(req, r)) return error(res, 404, 'Ese reto no existe')
  if (estado(r) === 'proximo') return error(res, 400, 'El reto aún no ha empezado')
  const equipo = await prisma.equipo.findUnique({ where: { id: idDe(req.body?.equipoId) } })
  if (!equipo || equipo.retoId !== r.id) return error(res, 400, 'Ese equipo no es de este reto')
  if (!equipo.entregadoEn) return error(res, 400, 'Solo se vota a equipos que han entregado')
  const mio = await miEquipo(r.id, req.usuario!.id)
  if (mio?.equipoId === equipo.id) return error(res, 400, 'No puedes votar a tu propio equipo')

  const clave = { retoId_usuarioId: { retoId: r.id, usuarioId: req.usuario!.id } }
  await prisma.voto.upsert({ where: clave, create: { retoId: r.id, equipoId: equipo.id, usuarioId: req.usuario!.id }, update: { equipoId: equipo.id } })
  res.status(204).end()
})

// ── Actividad en GitHub ────────────────────────────────────────────────────
// Para cada equipo con un repo público de GitHub: cuántos commits ha hecho durante el reto, el último y quién.

type Actividad = { equipoId: number; repo: string; commits?: number; masDe100?: boolean; ultimo?: { mensaje: string; fecha: string; autor: string }; autores?: string[]; error?: string }
const repoDe = (url: string | null) => url?.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/)
// ponytail: caché en memoria de cada instancia (10 min) para no gastar el límite de GitHub sin token (60 peticiones/hora por IP).
// Si se queda corto, pasar un GITHUB_TOKEN en la cabecera Authorization.
const cache = new Map<string, { hasta: number; datos: Omit<Actividad, 'equipoId'> }>()

async function actividad(owner: string, repo: string, desde: Date, hasta: Date): Promise<Omit<Actividad, 'equipoId'>> {
  const nombre = `${owner}/${repo}`
  const clave = `${nombre}|${desde.toISOString()}|${hasta.toISOString().slice(0, 15)}` // hasta "ahora" cambia: se redondea a 10 min
  const guardado = cache.get(clave)
  if (guardado && guardado.hasta > Date.now()) return guardado.datos
  const res = await fetch(`https://api.github.com/repos/${nombre}/commits?since=${desde.toISOString()}&until=${hasta.toISOString()}&per_page=100`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'commit-dawhub' },
  }).catch(() => null)
  let datos: Omit<Actividad, 'equipoId'>
  if (!res?.ok) {
    datos = { repo: nombre, error: res?.status === 404 ? 'El repo es privado o no existe' : 'GitHub no responde ahora mismo' }
  } else {
    const commits = (await res.json()) as { commit: { message: string; author: { name: string; date: string } }; author: { login: string } | null }[]
    const u = commits[0]
    datos = {
      repo: nombre, commits: commits.length, masDe100: commits.length === 100,
      ultimo: u && { mensaje: u.commit.message.split('\n')[0].slice(0, 100), fecha: u.commit.author.date, autor: u.author?.login ?? u.commit.author.name },
      autores: [...new Set(commits.map((c) => c.author?.login ?? c.commit.author.name))],
    }
  }
  cache.set(clave, { hasta: Date.now() + 10 * 60_000, datos })
  return datos
}

retosRouter.get('/retos/:id/actividad', async (req, res) => {
  const r = await prisma.reto.findUnique({ where: { id: idDe(req.params.id) }, include: { equipos: { select: { id: true, repoUrl: true } } } })
  if (!r || !veo(await misClases(req.usuario!), r.claseId)) return error(res, 404, 'Ese reto no existe')
  const hasta = new Date(Math.min(r.fin.getTime(), Date.now()))
  const conRepo = r.equipos.flatMap((e) => { const m = repoDe(e.repoUrl); return m ? [{ equipoId: e.id, owner: m[1], repo: m[2] }] : [] })
  if (Date.now() < r.inicio.getTime()) return void res.json([]) // aún no ha empezado
  res.json(await Promise.all(conRepo.map(async (e) => ({ equipoId: e.equipoId, ...(await actividad(e.owner, e.repo, r.inicio, hasta)) }))))
})
