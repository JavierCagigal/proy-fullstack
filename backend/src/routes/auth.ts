import { compare, hash } from 'bcryptjs'
import { Router } from 'express'
import { cerrarSesion, iniciarSesion, requireSesion, usuarioPublico } from '../auth.js'
import { prisma } from '../db.js'
import { claseParaEntrar } from './clases.js'

export const authRouter = Router()

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Cualquiera puede registrarse: entra como alumno (el rol no se acepta del cliente) con el código de su clase,
// y no ve nada hasta que su tutor lo acepte. Con la invitación del QR, entra ya aceptado.
authRouter.post('/auth/registro', async (req, res) => {
  const nombre = String(req.body?.nombre ?? '').trim()
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  const password = String(req.body?.password ?? '')
  // bcrypt solo usa los primeros 72 bytes
  // Longitud antes que formato: con textos enormes la regex tarda segundos (ReDoS); un email tiene como mucho 254
  if (!nombre || email.length > 254 || !EMAIL.test(email) || password.length < 8 || password.length > 72) {
    return void res.status(400).json({ error: 'Pon tu nombre, un email válido y una contraseña de 8 a 72 caracteres' })
  }
  const entrada = await claseParaEntrar(req.body)
  if (typeof entrada === 'string') return void res.status(400).json({ error: entrada })
  if (await prisma.usuario.findUnique({ where: { email } })) {
    return void res.status(409).json({ error: 'Ese email ya tiene cuenta: entra con ella (con tu contraseña o con GitHub)' })
  }
  const usuario = await prisma.usuario.create({
    data: { nombre, email, passwordHash: await hash(password, 10), claseId: entrada.clase.id, aceptado: entrada.aceptado },
    select: usuarioPublico,
  })
  iniciarSesion(res, usuario.id)
  res.status(201).json(usuario)
})

// Contra fuerza bruta: con 5 fallos seguidos para un email en 15 minutos, se bloquea hasta que pasen.
// ponytail: limita por email (protege cada cuenta); probar una contraseña en muchas cuentas no lo frena: para eso, limitar también por IP.
const MAX_FALLOS = 5
const VENTANA = 15 * 60_000

authRouter.post('/auth/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  const fallos = await prisma.intentoLogin.count({ where: { email, creadoEn: { gte: new Date(Date.now() - VENTANA) } } })
  if (fallos >= MAX_FALLOS) {
    return void res.status(429).json({ error: 'Demasiados intentos fallidos. Espera 15 minutos y vuelve a probar.' })
  }
  const u = await prisma.usuario.findUnique({ where: { email }, select: { ...usuarioPublico, passwordHash: true } })
  // Mismo mensaje si no existe o si la contraseña falla, para no revelar qué emails hay
  if (!u?.passwordHash || !(await compare(String(req.body?.password ?? ''), u.passwordHash))) {
    await prisma.intentoLogin.create({ data: { email } })
    await prisma.intentoLogin.deleteMany({ where: { creadoEn: { lt: new Date(Date.now() - 86_400_000) } } }) // limpieza de los de hace más de un día
    return void res.status(401).json({ error: 'Email o contraseña incorrectos' })
  }
  await prisma.intentoLogin.deleteMany({ where: { email } }) // al entrar bien, el contador vuelve a cero
  const { passwordHash: _, ...usuario } = u
  iniciarSesion(res, usuario.id)
  res.json(usuario)
})

authRouter.post('/auth/logout', (_req, res) => {
  cerrarSesion(res)
  res.status(204).end()
})

// Sin requireRol: un alumno pendiente también necesita saber en qué estado está
authRouter.get('/me', requireSesion, (req, res) => {
  res.json(req.usuario)
})
