-- Enlace privado de suscripción al calendario (iCal) de cada usuario.
-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "calendarioToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_calendarioToken_key" ON "Usuario"("calendarioToken");

