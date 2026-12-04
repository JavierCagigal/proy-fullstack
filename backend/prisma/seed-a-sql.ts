// Plan B (docs/despliegue.md §9): vuelca los datos de la BD local (recién sembrada) a SQL para pegarlo
// en el SQL Editor de Supabase cuando tu ordenador no consigue conectar. Uso: npm run db:seed:sql
import { writeFileSync } from 'node:fs'
import { prisma } from '../src/db.js'

// Orden por claves foráneas (Usuario ↔ Clase es un ciclo: claseId se pone al final con UPDATE)
const TABLAS = ['Usuario', 'Clase', 'ClaseProfesor', 'Asignatura', 'Sesion', 'Falta', 'Tema', 'Recurso', 'Evaluacion', 'Nota', 'Tarea', 'TareaArchivo', 'Entrega', 'EntregaMiembro', 'Reto', 'Equipo', 'EquipoMiembro', 'Voto', 'Propuesta', 'PropuestaInteres', 'Oferta', 'Herramienta', 'Aviso']
const CON_ID = TABLAS.filter((t) => !['ClaseProfesor', 'Falta', 'Nota', 'EntregaMiembro', 'EquipoMiembro', 'Voto', 'PropuestaInteres'].includes(t))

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
  '-- BORRA el contenido y los usuarios de demo (@dawhub.dev) y carga los de demo. Las cuentas reales se conservan.',
  '-- Los usuarios de demo conservan la contraseña que ya tenían (no hay que escribir ninguna).',
  'BEGIN;',
  '-- Cuentas reales: en qué clase estaban, para devolverlas a la clase nueva que se llame igual',
  '-- Contraseñas actuales de los usuarios de demo, para dejárselas igual',
  `CREATE TEMP TABLE claves_demo ON COMMIT DROP AS SELECT "email", "passwordHash" FROM "Usuario" WHERE "email" LIKE '%@dawhub.dev';`,
  `CREATE TEMP TABLE clase_de_reales ON COMMIT DROP AS SELECT u."id", c."nombre", u."aceptado" FROM "Usuario" u JOIN "Clase" c ON c."id" = u."claseId" WHERE u."email" NOT LIKE '%@dawhub.dev';`,
  `CREATE TEMP TABLE profesores_reales ON COMMIT DROP AS SELECT cp."profesorId", c."nombre" FROM "ClaseProfesor" cp JOIN "Clase" c ON c."id" = cp."claseId" JOIN "Usuario" u ON u."id" = cp."profesorId" WHERE u."email" NOT LIKE '%@dawhub.dev';`,
  // DELETE y no TRUNCATE: TRUNCATE … CASCADE vaciaría también "Usuario" (apunta a "Clase")
  ...['Oferta', 'Propuesta', 'Reto', 'Asignatura', 'Recurso', 'Clase'].map((t) => `DELETE FROM "${t}";`),
  `DELETE FROM "Usuario" WHERE "email" LIKE '%@dawhub.dev';`,
]
const claseDe: [number, number][] = []
for (const t of TABLAS) {
  // Solo los usuarios de demo: las cuentas reales del destino no se tocan
  const soloDemo = t === 'Usuario' ? ` WHERE "email" LIKE '%@dawhub.dev'` : t === 'ClaseProfesor' ? ` WHERE "profesorId" IN (SELECT "id" FROM "Usuario" WHERE "email" LIKE '%@dawhub.dev')` : ''
  const filas = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(`SELECT * FROM "${t}"${soloDemo} ORDER BY 1`)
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
out.push(
  '\n-- Las cuentas reales vuelven a su clase (alumnos) y a las clases donde daban clase (profesores)',
  `UPDATE "Usuario" u SET "claseId" = c."id", "aceptado" = t."aceptado" FROM clase_de_reales t JOIN "Clase" c ON c."nombre" = t."nombre" WHERE u."id" = t."id";`,
  `INSERT INTO "ClaseProfesor" ("claseId", "profesorId") SELECT c."id", t."profesorId" FROM profesores_reales t JOIN "Clase" c ON c."nombre" = t."nombre" ON CONFLICT DO NOTHING;`,
)
out.push('\n-- Los ids siguen después de los del seed')
for (const t of CON_ID) out.push(`SELECT setval(pg_get_serial_sequence('"${t}"', 'id'), (SELECT COALESCE(MAX("id"), 1) FROM "${t}"));`)
out.push(
  '\n-- Cada usuario de demo recupera su contraseña; uno nuevo se queda sin contraseña (se le pone después con SEED_PASSWORD o el admin)',
  `UPDATE "Usuario" u SET "passwordHash" = c."passwordHash" FROM claves_demo c WHERE u."email" = c."email" AND u."passwordHash" = 'PENDIENTE';`,
  `UPDATE "Usuario" SET "passwordHash" = NULL WHERE "passwordHash" = 'PENDIENTE';`,
  'COMMIT;',
)
writeFileSync(process.argv[2] ?? 'seed-supabase.sql', out.join('\n') + '\n')
console.log('líneas', out.length)
await prisma.$disconnect()
