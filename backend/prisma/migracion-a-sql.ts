// Plan B (docs/despliegue.md §9): la última migración (o la que pases) como SQL para pegarla en el SQL Editor
// de Supabase, con su registro en _prisma_migrations para que Prisma la dé por aplicada.
// Uso: npm run db:migracion:sql  ·  npm run db:migracion:sql -- 20261204100000_qr_herramientas
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const nombre = process.argv[2] ?? readdirSync('prisma/migrations').filter((d) => /^\d/.test(d)).sort().at(-1)!
const sql = readFileSync(`prisma/migrations/${nombre}/migration.sql`, 'utf8')
const checksum = createHash('sha256').update(sql).digest('hex') // el mismo que guarda Prisma
writeFileSync('migracion-supabase.sql', `BEGIN;
${sql}
-- Para que Prisma la dé por aplicada
INSERT INTO "_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "started_at", "applied_steps_count")
VALUES (gen_random_uuid()::text, '${checksum}', now(), '${nombre}', now(), 1);
COMMIT;
`)
console.log(`migracion-supabase.sql generado con ${nombre}`)
