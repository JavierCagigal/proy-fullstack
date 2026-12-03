// Plan B (docs/despliegue.md §9): vuelca los datos de la BD local (recién sembrada) a SQL para pegarlo
// en el SQL Editor de Supabase cuando tu ordenador no consigue conectar. Uso: npm run db:seed:sql
import { writeFileSync } from 'node:fs'
import { prisma } from '../src/db.js'

// Orden por claves foráneas (Usuario ↔ Clase es un ciclo: claseId se pone al final con UPDATE)
const TABLAS = ['Usuario', 'Clase', 'Asignatura', 'Tema', 'Recurso', 'Evaluacion', 'Nota', 'Reto', 'Equipo', 'EquipoMiembro', 'Voto', 'Propuesta', 'PropuestaInteres', 'Oferta', 'Herramienta']
const CON_ID = TABLAS.filter((t) => !['Nota', 'EquipoMiembro', 'Voto', 'PropuestaInteres'].includes(t))

const lit = (v: unknown): string => {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'number' || typeof v === 'bigint') return String(v)
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (v instanceof Date) return `'${v.toISOString().replace('T', ' ').replace('Z', '')}'`
  if (Array.isArray(v)) return `ARRAY[${v.map(lit).join(', ')}]::text[]`
  const t = String(v)
  // Una sentencia por línea: los saltos de línea van escapados (E'…\\n…')
  return /[\n\\]/.test(t) ? `E'${t.replace(/\\/g, '\\\\').replace(/'/g, "''").replace(/\n/g, '\\n')}'` : `'${t.replace(/'/g, "''")}'`
}

const out: string[] = [
  '-- Plan B: datos de demo de Commit (seed) para pegar en el SQL Editor de Supabase.',
  '-- BORRA los datos actuales y carga los de demo. Antes de pulsar Run, cambia TU-CONTRASEÑA-DE-DEMO (al final).',
  'BEGIN;',
  `TRUNCATE ${TABLAS.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE;`,
]
const claseDe: [number, number][] = []
for (const t of TABLAS) {
  const filas = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(`SELECT * FROM "${t}" ORDER BY 1`)
  if (!filas.length) continue
  const cols = Object.keys(filas[0])
  out.push(`\n-- ${t} (${filas.length})`)
  for (const f of filas) {
    if (t === 'Usuario') {
      if (f.claseId) claseDe.push([f.id as number, f.claseId as number])
      f.claseId = null // se pone después de crear las clases
      if (f.passwordHash) f.passwordHash = 'PENDIENTE'
    }
    out.push(`INSERT INTO "${t}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${cols.map((c) => lit(f[c])).join(', ')});`)
  }
}
out.push('\n-- La clase de cada alumno')
for (const [id, claseId] of claseDe) out.push(`UPDATE "Usuario" SET "claseId" = ${claseId} WHERE "id" = ${id};`)
out.push('\n-- Los ids siguen después de los del seed')
for (const t of CON_ID) out.push(`SELECT setval(pg_get_serial_sequence('"${t}"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "${t}"));`)
out.push(
  '\n-- Contraseña de todos los usuarios de demo (bcrypt, la misma que entiende el backend). CÁMBIALA:',
  `UPDATE "Usuario" SET "passwordHash" = extensions.crypt('TU-CONTRASEÑA-DE-DEMO', extensions.gen_salt('bf', 10)) WHERE "passwordHash" = 'PENDIENTE';`,
  'COMMIT;',
)
writeFileSync(process.argv[2] ?? 'seed-supabase.sql', out.join('\n') + '\n')
console.log('líneas', out.length)
await prisma.$disconnect()
