// Archivos de los recursos en Supabase Storage (bucket privado). La BD solo guarda la ruta (docs/PLAN.md §3).
// El archivo nunca pasa por nuestro backend (Vercel limita las peticiones a 4,5 MB): damos URLs firmadas.
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const BUCKET = 'recursos'

/** Si el servidor tiene Storage configurado (en producción, hasta que se ponen las 2 variables, no). */
export const hayStorage = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
export const SIN_STORAGE = 'Los archivos todavía no están activados en el servidor. Envía solo texto de momento.'

const MAX_BYTES = 20 * 1024 * 1024
// PDF, imágenes, ZIP y código. Sin SVG ni HTML ejecutable fuera de un ZIP.
const EXTENSIONES = /\.(pdf|png|jpe?g|gif|webp|zip|txt|md|json|ts|js|css|html|java|py|sql|php|c|cpp|cs|kt|xml|ya?ml)$/i

/** Comprueba nombre y tamaño. Devuelve un mensaje de error o null si vale. */
export function archivoNoValido(nombre: string, bytes: number) {
  if (!EXTENSIONES.test(nombre)) return 'Solo se aceptan PDF, imágenes, ZIP y archivos de código'
  if (!(bytes > 0 && bytes <= MAX_BYTES)) return 'El archivo tiene que pesar menos de 20 MB'
  return null
}

/** Ruta única en el bucket: carpeta/uuid-nombre, sin tildes ni caracteres raros. */
export const rutaArchivo = (carpeta: string, nombre: string) =>
  `${carpeta}/${randomUUID()}-${nombre.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w.-]/g, '_')}`

function bucket() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (ver backend/.env.example)')
  return createClient(url, key, { auth: { persistSession: false } }).storage.from(BUCKET)
}

/** URL para que el navegador suba el archivo directamente a Supabase (PUT). */
export async function urlDeSubida(path: string) {
  const { data, error } = await bucket().createSignedUploadUrl(path)
  if (error) throw error
  return data.signedUrl
}

/** URL de descarga que caduca en 5 minutos, con el nombre original del archivo. */
export async function urlDeDescarga(path: string, nombre: string) {
  const { data, error } = await bucket().createSignedUrl(path, 300, { download: nombre })
  if (error) throw error
  return data.signedUrl
}

export async function borrarArchivo(path: string) {
  const { error } = await bucket().remove([path])
  if (error) throw error
}
