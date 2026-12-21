-- CreateTable
CREATE TABLE "Organizador" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nombre" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "ciudad" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nombre" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "rol" TEXT NOT NULL,
    "organizadorId" TEXT NOT NULL,
    "equipoId" TEXT,
    CONSTRAINT "Usuario_organizadorId_fkey" FOREIGN KEY ("organizadorId") REFERENCES "Organizador" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Usuario_equipoId_fkey" FOREIGN KEY ("equipoId") REFERENCES "Equipo" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Formato" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizadorId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "puntosVictoria" INTEGER NOT NULL,
    "puntosVictoriaBonus" INTEGER NOT NULL,
    "puntosDerrota" INTEGER NOT NULL,
    "bonusPorSerie" INTEGER NOT NULL,
    "cierreSeriePuntos" INTEGER,
    "desempates" TEXT NOT NULL,
    "maxSubidaCategorias" INTEGER NOT NULL,
    "setsParaGanar" INTEGER NOT NULL,
    "superTiebreakDecisivo" BOOLEAN NOT NULL,
    "horasAutoconfirmacion" INTEGER NOT NULL,
    CONSTRAINT "Formato_organizadorId_fkey" FOREIGN KEY ("organizadorId") REFERENCES "Organizador" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Categoria" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "formatoId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "genero" TEXT NOT NULL,
    "nivel" INTEGER NOT NULL,
    "minJugadores" INTEGER NOT NULL,
    "maxJugadores" INTEGER NOT NULL,
    "maxPartidosSerie" INTEGER NOT NULL,
    CONSTRAINT "Categoria_formatoId_fkey" FOREIGN KEY ("formatoId") REFERENCES "Formato" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TipoPartido" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "formatoId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    CONSTRAINT "TipoPartido_formatoId_fkey" FOREIGN KEY ("formatoId") REFERENCES "Formato" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LugarTipoPartido" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tipoPartidoId" TEXT NOT NULL,
    "posicion" INTEGER NOT NULL,
    "genero" TEXT NOT NULL,
    "categorias" TEXT NOT NULL,
    CONSTRAINT "LugarTipoPartido_tipoPartidoId_fkey" FOREIGN KEY ("tipoPartidoId") REFERENCES "TipoPartido" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PlantillaPartido" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "formatoId" TEXT NOT NULL,
    "orden" INTEGER NOT NULL,
    "dia" TEXT NOT NULL,
    "hora" TEXT NOT NULL,
    "tipoPartidoId" TEXT NOT NULL,
    CONSTRAINT "PlantillaPartido_formatoId_fkey" FOREIGN KEY ("formatoId") REFERENCES "Formato" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PlantillaPartido_tipoPartidoId_fkey" FOREIGN KEY ("tipoPartidoId") REFERENCES "TipoPartido" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Torneo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizadorId" TEXT NOT NULL,
    "formatoId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "temporada" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    CONSTRAINT "Torneo_organizadorId_fkey" FOREIGN KEY ("organizadorId") REFERENCES "Organizador" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Torneo_formatoId_fkey" FOREIGN KEY ("formatoId") REFERENCES "Formato" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Equipo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "torneoId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "sigla" TEXT NOT NULL,
    "club" TEXT NOT NULL,
    "zona" TEXT NOT NULL,
    "estadoLista" TEXT NOT NULL,
    "observacion" TEXT,
    CONSTRAINT "Equipo_torneoId_fkey" FOREIGN KEY ("torneoId") REFERENCES "Torneo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Jugador" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nombre" TEXT NOT NULL,
    "apellido" TEXT NOT NULL,
    "genero" TEXT NOT NULL,
    "dni" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Inscripcion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "torneoId" TEXT NOT NULL,
    "equipoId" TEXT NOT NULL,
    "jugadorId" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "rol" TEXT NOT NULL,
    CONSTRAINT "Inscripcion_torneoId_fkey" FOREIGN KEY ("torneoId") REFERENCES "Torneo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Inscripcion_equipoId_fkey" FOREIGN KEY ("equipoId") REFERENCES "Equipo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Inscripcion_jugadorId_fkey" FOREIGN KEY ("jugadorId") REFERENCES "Jugador" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Inscripcion_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "Categoria" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Serie" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "torneoId" TEXT NOT NULL,
    "numeroFecha" INTEGER NOT NULL,
    "fechaInicio" DATETIME NOT NULL,
    "equipoLocalId" TEXT NOT NULL,
    "equipoVisitanteId" TEXT NOT NULL,
    CONSTRAINT "Serie_torneoId_fkey" FOREIGN KEY ("torneoId") REFERENCES "Torneo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Serie_equipoLocalId_fkey" FOREIGN KEY ("equipoLocalId") REFERENCES "Equipo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Serie_equipoVisitanteId_fkey" FOREIGN KEY ("equipoVisitanteId") REFERENCES "Equipo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Partido" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "serieId" TEXT NOT NULL,
    "orden" INTEGER NOT NULL,
    "dia" TEXT NOT NULL,
    "hora" TEXT NOT NULL,
    "tipoPartidoId" TEXT NOT NULL,
    "esBonus" BOOLEAN NOT NULL,
    "estado" TEXT NOT NULL,
    "ganador" TEXT,
    "sets" TEXT,
    "esWO" BOOLEAN NOT NULL DEFAULT false,
    "motivoObjecion" TEXT,
    "cargadoPorId" TEXT,
    "cargadoEn" DATETIME,
    "confirmadoPorId" TEXT,
    "confirmadoEn" DATETIME,
    CONSTRAINT "Partido_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Partido_tipoPartidoId_fkey" FOREIGN KEY ("tipoPartidoId") REFERENCES "TipoPartido" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Partido_cargadoPorId_fkey" FOREIGN KEY ("cargadoPorId") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Partido_confirmadoPorId_fkey" FOREIGN KEY ("confirmadoPorId") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PartidoJugador" (
    "partidoId" TEXT NOT NULL,
    "inscripcionId" TEXT NOT NULL,
    "lado" TEXT NOT NULL,

    PRIMARY KEY ("partidoId", "inscripcionId"),
    CONSTRAINT "PartidoJugador_partidoId_fkey" FOREIGN KEY ("partidoId") REFERENCES "Partido" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PartidoJugador_inscripcionId_fkey" FOREIGN KEY ("inscripcionId") REFERENCES "Inscripcion" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Organizador_slug_key" ON "Organizador"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Categoria_formatoId_codigo_key" ON "Categoria"("formatoId", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "TipoPartido_formatoId_codigo_key" ON "TipoPartido"("formatoId", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "PlantillaPartido_formatoId_orden_key" ON "PlantillaPartido"("formatoId", "orden");

-- CreateIndex
CREATE UNIQUE INDEX "Torneo_slug_key" ON "Torneo"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Jugador_dni_key" ON "Jugador"("dni");

-- CreateIndex
CREATE UNIQUE INDEX "Inscripcion_torneoId_jugadorId_key" ON "Inscripcion"("torneoId", "jugadorId");

-- CreateIndex
CREATE UNIQUE INDEX "Partido_serieId_orden_key" ON "Partido"("serieId", "orden");
