-- Horario (sesiones de cada asignatura) y profesores de cada clase, que asigna el admin.
-- CreateTable
CREATE TABLE "ClaseProfesor" (
    "claseId" INTEGER NOT NULL,
    "profesorId" INTEGER NOT NULL,

    CONSTRAINT "ClaseProfesor_pkey" PRIMARY KEY ("claseId","profesorId")
);

-- CreateTable
CREATE TABLE "Sesion" (
    "id" SERIAL NOT NULL,
    "asignaturaId" INTEGER NOT NULL,
    "dia" INTEGER NOT NULL,
    "inicio" TEXT NOT NULL,
    "fin" TEXT NOT NULL,
    "aula" TEXT,

    CONSTRAINT "Sesion_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ClaseProfesor" ADD CONSTRAINT "ClaseProfesor_claseId_fkey" FOREIGN KEY ("claseId") REFERENCES "Clase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClaseProfesor" ADD CONSTRAINT "ClaseProfesor_profesorId_fkey" FOREIGN KEY ("profesorId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sesion" ADD CONSTRAINT "Sesion_asignaturaId_fkey" FOREIGN KEY ("asignaturaId") REFERENCES "Asignatura"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Lo que ya había: cada clase tiene como profesores a su tutor y a quien da alguna asignatura en ella
INSERT INTO "ClaseProfesor" ("claseId", "profesorId")
SELECT "id", "tutorId" FROM "Clase"
UNION
SELECT "claseId", "profesorId" FROM "Asignatura";
