-- Pasar lista: faltas, retrasos y justificadas de cada alumno en cada hora de clase.
-- CreateEnum
CREATE TYPE "TipoFalta" AS ENUM ('falta', 'retraso', 'justificada');

-- CreateTable
CREATE TABLE "Falta" (
    "sesionId" INTEGER NOT NULL,
    "alumnoId" INTEGER NOT NULL,
    "fecha" TEXT NOT NULL,
    "tipo" "TipoFalta" NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Falta_pkey" PRIMARY KEY ("sesionId","alumnoId","fecha")
);

-- AddForeignKey
ALTER TABLE "Falta" ADD CONSTRAINT "Falta_sesionId_fkey" FOREIGN KEY ("sesionId") REFERENCES "Sesion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Falta" ADD CONSTRAINT "Falta_alumnoId_fkey" FOREIGN KEY ("alumnoId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

