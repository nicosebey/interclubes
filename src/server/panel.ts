import "server-only";
import { db } from "./db";

// Lecturas de los paneles privados. Cada una filtra por el equipo del capitán
// o por el organizador de la sesión: nunca por un id que venga solo del navegador (S7, S8).

export async function panelCapitan(equipoId: string) {
  return db.equipo.findUnique({
    where: { id: equipoId },
    include: {
      torneo: { include: { organizador: true, formato: { include: { categorias: { orderBy: [{ genero: "asc" }, { nivel: "asc" }] } } } } },
      inscripciones: { include: { jugador: true, categoria: true }, orderBy: [{ categoria: { genero: "asc" } }, { categoria: { nivel: "asc" } }, { jugador: { apellido: "asc" } }] },
      seriesLocal: { include: { equipoLocal: true, equipoVisitante: true, partidos: { include: { tipoPartido: true, cargadoPor: true }, orderBy: { orden: "asc" } } }, orderBy: { numeroFecha: "asc" } },
      seriesVisitante: { include: { equipoLocal: true, equipoVisitante: true, partidos: { include: { tipoPartido: true, cargadoPor: true }, orderBy: { orden: "asc" } } }, orderBy: { numeroFecha: "asc" } },
    },
  });
}

/** Partido de una serie del equipo del capitán, con todo lo necesario para cargar el resultado. */
export async function partidoParaCapitan(partidoId: string, equipoId: string) {
  return db.partido.findFirst({
    where: { id: partidoId, serie: { OR: [{ equipoLocalId: equipoId }, { equipoVisitanteId: equipoId }] } },
    include: {
      tipoPartido: { include: { lugares: { orderBy: { posicion: "asc" } } } },
      serie: {
        include: {
          torneo: { include: { formato: true } },
          equipoLocal: { include: { inscripciones: { include: { jugador: true, categoria: true }, orderBy: [{ categoria: { nivel: "asc" } }, { jugador: { apellido: "asc" } }] } } },
          equipoVisitante: { include: { inscripciones: { include: { jugador: true, categoria: true }, orderBy: [{ categoria: { nivel: "asc" } }, { jugador: { apellido: "asc" } }] } } },
        },
      },
    },
  });
}

export async function panelOrganizador(organizadorId: string) {
  const [organizador, torneos, listas, objetados] = await Promise.all([
    db.organizador.findUnique({ where: { id: organizadorId } }),
    db.torneo.findMany({
      where: { organizadorId },
      include: { formato: true, equipos: { orderBy: { nombre: "asc" } } },
      orderBy: { nombre: "asc" },
    }),
    db.equipo.findMany({ where: { torneo: { organizadorId }, estadoLista: "ENVIADA" }, include: { torneo: true, _count: { select: { inscripciones: true } } } }),
    db.partido.findMany({
      where: { estado: "OBJETADO", serie: { torneo: { organizadorId } } },
      include: { tipoPartido: true, serie: { include: { torneo: true, equipoLocal: true, equipoVisitante: true } } },
    }),
  ]);
  return { organizador, torneos, listas, objetados };
}

export async function equipoParaOrganizador(equipoId: string, organizadorId: string) {
  return db.equipo.findFirst({
    where: { id: equipoId, torneo: { organizadorId } },
    include: {
      torneo: { include: { formato: { include: { categorias: { orderBy: [{ genero: "asc" }, { nivel: "asc" }] } } } } },
      inscripciones: { include: { jugador: true, categoria: true }, orderBy: [{ categoria: { genero: "asc" } }, { categoria: { nivel: "asc" } }, { jugador: { apellido: "asc" } }] },
    },
  });
}

export async function partidoParaOrganizador(partidoId: string, organizadorId: string) {
  return db.partido.findFirst({
    where: { id: partidoId, serie: { torneo: { organizadorId } } },
    include: {
      tipoPartido: true,
      cargadoPor: true,
      jugadores: { include: { inscripcion: { include: { jugador: true, categoria: true } } } },
      serie: { include: { torneo: true, equipoLocal: true, equipoVisitante: true } },
    },
  });
}

export async function formatosDelOrganizador(organizadorId: string) {
  return db.formato.findMany({
    where: { organizadorId },
    include: { torneos: true, _count: { select: { categorias: true, plantilla: true } } },
    orderBy: { nombre: "asc" },
  });
}

export async function formatoParaEditar(formatoId: string, organizadorId: string) {
  return db.formato.findFirst({
    where: { id: formatoId, organizadorId },
    include: {
      torneos: true,
      categorias: { orderBy: [{ genero: "asc" }, { nivel: "asc" }] },
      tiposPartido: { include: { lugares: { orderBy: { posicion: "asc" } } }, orderBy: { nombre: "asc" } },
      plantilla: { include: { tipoPartido: true }, orderBy: { orden: "asc" } },
    },
  });
}

export async function torneoParaOrganizar(torneoId: string, organizadorId: string) {
  return db.torneo.findFirst({
    where: { id: torneoId, organizadorId },
    include: {
      formato: { include: { categorias: { orderBy: [{ genero: "asc" }, { nivel: "asc" }] } } },
      equipos: { include: { usuarios: true, _count: { select: { inscripciones: true } } }, orderBy: { nombre: "asc" } },
      _count: { select: { series: true } },
    },
  });
}
