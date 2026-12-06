-- CreateTable
CREATE TABLE "Tarea" (
    "id" SERIAL NOT NULL,
    "asignaturaId" INTEGER NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcionMd" TEXT NOT NULL,
    "entregaHasta" TIMESTAMP(3) NOT NULL,
    "maxMiembros" INTEGER NOT NULL DEFAULT 1,
    "evaluacionId" INTEGER,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tarea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TareaArchivo" (
    "id" SERIAL NOT NULL,
    "tareaId" INTEGER NOT NULL,
    "path" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,

    CONSTRAINT "TareaArchivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Entrega" (
    "id" SERIAL NOT NULL,
    "tareaId" INTEGER NOT NULL,
    "url" TEXT,
    "archivoPath" TEXT,
    "archivoNombre" TEXT,
    "archivoBytes" INTEGER,
    "entregadoEn" TIMESTAMP(3),

    CONSTRAINT "Entrega_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntregaMiembro" (
    "entregaId" INTEGER NOT NULL,
    "tareaId" INTEGER NOT NULL,
    "alumnoId" INTEGER NOT NULL,

    CONSTRAINT "EntregaMiembro_pkey" PRIMARY KEY ("entregaId","alumnoId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Tarea_evaluacionId_key" ON "Tarea"("evaluacionId");

-- CreateIndex
CREATE UNIQUE INDEX "Entrega_id_tareaId_key" ON "Entrega"("id", "tareaId");

-- CreateIndex
CREATE UNIQUE INDEX "EntregaMiembro_tareaId_alumnoId_key" ON "EntregaMiembro"("tareaId", "alumnoId");

-- AddForeignKey
ALTER TABLE "Tarea" ADD CONSTRAINT "Tarea_asignaturaId_fkey" FOREIGN KEY ("asignaturaId") REFERENCES "Asignatura"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tarea" ADD CONSTRAINT "Tarea_evaluacionId_fkey" FOREIGN KEY ("evaluacionId") REFERENCES "Evaluacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TareaArchivo" ADD CONSTRAINT "TareaArchivo_tareaId_fkey" FOREIGN KEY ("tareaId") REFERENCES "Tarea"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entrega" ADD CONSTRAINT "Entrega_tareaId_fkey" FOREIGN KEY ("tareaId") REFERENCES "Tarea"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntregaMiembro" ADD CONSTRAINT "EntregaMiembro_entregaId_tareaId_fkey" FOREIGN KEY ("entregaId", "tareaId") REFERENCES "Entrega"("id", "tareaId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntregaMiembro" ADD CONSTRAINT "EntregaMiembro_alumnoId_fkey" FOREIGN KEY ("alumnoId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

