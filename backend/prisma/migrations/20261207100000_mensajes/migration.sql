-- Mensajes privados entre personas que comparten clase (texto y archivos).
-- CreateTable
CREATE TABLE "Mensaje" (
    "id" SERIAL NOT NULL,
    "deId" INTEGER NOT NULL,
    "paraId" INTEGER NOT NULL,
    "texto" TEXT,
    "archivoPath" TEXT,
    "archivoNombre" TEXT,
    "archivoBytes" INTEGER,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leidoEn" TIMESTAMP(3),

    CONSTRAINT "Mensaje_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Mensaje_deId_paraId_idx" ON "Mensaje"("deId", "paraId");

-- CreateIndex
CREATE INDEX "Mensaje_paraId_leidoEn_idx" ON "Mensaje"("paraId", "leidoEn");

-- AddForeignKey
ALTER TABLE "Mensaje" ADD CONSTRAINT "Mensaje_deId_fkey" FOREIGN KEY ("deId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mensaje" ADD CONSTRAINT "Mensaje_paraId_fkey" FOREIGN KEY ("paraId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

