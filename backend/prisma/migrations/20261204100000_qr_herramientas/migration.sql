-- QR para unirse a una clase sin esperar al tutor, y herramientas (enlaces y descargas) de cada asignatura.

-- Cada clase que ya exista recibe su invitación secreta (luego las crea Prisma)
ALTER TABLE "Clase" ADD COLUMN "invitacion" TEXT;
UPDATE "Clase" SET "invitacion" = gen_random_uuid()::text;
ALTER TABLE "Clase" ALTER COLUMN "invitacion" SET NOT NULL;
CREATE UNIQUE INDEX "Clase_invitacion_key" ON "Clase"("invitacion");

-- CreateTable
CREATE TABLE "Herramienta" (
    "id" SERIAL NOT NULL,
    "asignaturaId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "descripcion" TEXT,
    "descarga" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Herramienta_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Herramienta" ADD CONSTRAINT "Herramienta_asignaturaId_fkey" FOREIGN KEY ("asignaturaId") REFERENCES "Asignatura"("id") ON DELETE CASCADE ON UPDATE CASCADE;
