import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from './generated/prisma/client.js'

const url = process.env.DATABASE_URL

export const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: url,
    // La BD local (`prisma dev`) cierra conexiones si le llegan varias a la vez: en local, una sola y en fila.
    // ponytail: en Supabase se deja el pool por defecto.
    ...(url && /@(localhost|127\.0\.0\.1)[:/]/.test(url) ? { max: 1 } : {}),
  }),
})
