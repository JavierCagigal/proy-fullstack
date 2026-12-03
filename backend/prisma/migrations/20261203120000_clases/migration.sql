-- Varias clases: cada una con su tutor y su código para unirse (docs/PLAN.md §11).
-- Lo que ya existía pasa a una primera clase, así la migración no rompe una BD con datos.

-- CreateTable
CREATE TABLE "Clase" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "tutorId" INTEGER NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Clase_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Clase_codigo_key" ON "Clase"("codigo");

ALTER TABLE "Usuario" ADD COLUMN "aceptado" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "claseId" INTEGER;
ALTER TABLE "Asignatura" ADD COLUMN "claseId" INTEGER;
ALTER TABLE "Reto" ADD COLUMN "claseId" INTEGER;

-- Datos que ya había: una clase con el primer profesor (o admin) de tutor
INSERT INTO "Clase" ("nombre", "codigo", "tutorId")
SELECT 'Mi clase', 'CLASE1', "id" FROM "Usuario" WHERE "rol" IN ('profesor', 'admin') ORDER BY "rol" DESC, "id" LIMIT 1;
UPDATE "Asignatura" SET "claseId" = (SELECT MIN("id") FROM "Clase");
UPDATE "Reto" SET "claseId" = (SELECT MIN("id") FROM "Clase");
UPDATE "Usuario" SET "claseId" = (SELECT MIN("id") FROM "Clase"), "aceptado" = true WHERE "rol" = 'alumno';

ALTER TABLE "Asignatura" ALTER COLUMN "claseId" SET NOT NULL;
ALTER TABLE "Reto" ALTER COLUMN "claseId" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_claseId_fkey" FOREIGN KEY ("claseId") REFERENCES "Clase"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Clase" ADD CONSTRAINT "Clase_tutorId_fkey" FOREIGN KEY ("tutorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Asignatura" ADD CONSTRAINT "Asignatura_claseId_fkey" FOREIGN KEY ("claseId") REFERENCES "Clase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Reto" ADD CONSTRAINT "Reto_claseId_fkey" FOREIGN KEY ("claseId") REFERENCES "Clase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
