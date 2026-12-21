import "server-only";
import { db } from "./db";
import { estadoEfectivo, posiciones, resultadoSerie, type PartidoPuntuable } from "@/domain/puntuacion";
import { parseDesempates, type EstadoPartido, type Lado, type ReglasFormato } from "@/domain/tipos";
import type { Formato } from "@/generated/prisma/client";

// Lecturas del sitio público. Todo lo que se muestra de un torneo sale de ese torneo:
// un jugador que juega para otro organizador no muestra nada de ese otro torneo (S8).

export function reglasDe(f: Formato): ReglasFormato {
  return {
    puntosVictoria: f.puntosVictoria,
    puntosVictoriaBonus: f.puntosVictoriaBonus,
    puntosDerrota: f.puntosDerrota,
    cierreSeriePuntos: f.cierreSeriePuntos,
    desempates: parseDesempates(f.desempates),
    maxSubidaCategorias: f.maxSubidaCategorias,
    setsParaGanar: f.setsParaGanar,
    superTiebreakDecisivo: f.superTiebreakDecisivo,
    horasAutoconfirmacion: f.horasAutoconfirmacion,
  };
}

export function puntuable(p: { estado: string; ganador: string | null; sets: string | null; esBonus: boolean; cargadoEn: Date | null }): PartidoPuntuable {
  return {
    estado: p.estado as EstadoPartido,
    ganador: (p.ganador as Lado | null) ?? null,
    sets: p.sets,
    esBonus: p.esBonus,
    cargadoEn: p.cargadoEn,
  };
}

export async function listarTorneos() {
  return db.torneo.findMany({
    include: { organizador: true, formato: true, _count: { select: { equipos: true } } },
    orderBy: [{ organizador: { nombre: "asc" } }, { estado: "asc" }, { nombre: "asc" }],
  });
}

export async function torneoPorSlug(slug: string) {
  return db.torneo.findUnique({ where: { slug }, include: { organizador: true, formato: true } });
}

export async function tablaPosiciones(torneoId: string, formato: Formato) {
  const [equipos, series] = await Promise.all([
    db.equipo.findMany({ where: { torneoId, estadoLista: "APROBADA" } }),
    db.serie.findMany({ where: { torneoId }, include: { partidos: true } }),
  ]);
  const ahora = new Date();
  const filas = posiciones(
    equipos.map((e) => e.id),
    series.map((s) => ({ equipoLocalId: s.equipoLocalId, equipoVisitanteId: s.equipoVisitanteId, partidos: s.partidos.map(puntuable) })),
    reglasDe(formato),
    ahora,
  );
  const porId = new Map(equipos.map((e) => [e.id, e]));
  return filas.map((f) => ({ ...f, equipo: porId.get(f.equipoId) }));
}

export async function fixture(torneoId: string, formato: Formato, filtro: { fecha?: number; equipoId?: string }) {
  const series = await db.serie.findMany({
    where: {
      torneoId,
      ...(filtro.fecha ? { numeroFecha: filtro.fecha } : {}),
      ...(filtro.equipoId ? { OR: [{ equipoLocalId: filtro.equipoId }, { equipoVisitanteId: filtro.equipoId }] } : {}),
    },
    include: { equipoLocal: true, equipoVisitante: true, partidos: true },
    orderBy: [{ numeroFecha: "asc" }, { id: "asc" }],
  });
  const reglas = reglasDe(formato);
  const ahora = new Date();
  return series.map((s) => ({ ...s, resultado: resultadoSerie(s.partidos.map(puntuable), reglas, ahora) }));
}

export async function serieDetalle(torneoId: string, serieId: string) {
  return db.serie.findFirst({
    where: { id: serieId, torneoId },
    include: {
      equipoLocal: true,
      equipoVisitante: true,
      torneo: { include: { formato: true } },
      partidos: {
        orderBy: { orden: "asc" },
        include: { tipoPartido: true, jugadores: { include: { inscripcion: { include: { jugador: true } } } } },
      },
    },
  });
}

export async function equipoDetalle(torneoId: string, equipoId: string) {
  return db.equipo.findFirst({
    where: { id: equipoId, torneoId },
    include: { inscripciones: { include: { jugador: true, categoria: true }, orderBy: [{ categoria: { genero: "asc" } }, { categoria: { nivel: "asc" } }] } },
  });
}

export interface EstadisticaJugador {
  inscripcionId: string;
  nombre: string;
  equipo: string;
  equipoId: string;
  categoria: string;
  jugados: number;
  ganados: number;
}

/** Partidos jugados y ganados por jugador, solo con resultados confirmados del torneo. */
export async function estadisticasJugadores(torneoId: string, formato: Formato): Promise<EstadisticaJugador[]> {
  const inscripciones = await db.inscripcion.findMany({
    where: { torneoId },
    include: {
      jugador: true,
      equipo: true,
      categoria: true,
      partidos: { include: { partido: true } },
    },
  });
  const ahora = new Date();
  return inscripciones.map((i) => {
    let jugados = 0;
    let ganados = 0;
    for (const pj of i.partidos) {
      if (estadoEfectivo(puntuable(pj.partido), formato.horasAutoconfirmacion, ahora) !== "CONFIRMADO") continue;
      jugados += 1;
      if (pj.partido.ganador === pj.lado) ganados += 1;
    }
    return {
      inscripcionId: i.id,
      nombre: `${i.jugador.nombre} ${i.jugador.apellido}`,
      equipo: i.equipo.nombre,
      equipoId: i.equipoId,
      categoria: i.categoria.nombre,
      jugados,
      ganados,
    };
  });
}

export async function jugadorDetalle(torneoId: string, inscripcionId: string) {
  return db.inscripcion.findFirst({
    where: { id: inscripcionId, torneoId },
    include: {
      jugador: true,
      equipo: true,
      categoria: true,
      partidos: {
        include: {
          partido: {
            include: {
              tipoPartido: true,
              serie: { include: { equipoLocal: true, equipoVisitante: true } },
              jugadores: { include: { inscripcion: { include: { jugador: true } } } },
            },
          },
        },
      },
    },
  });
}

export async function formatoDetalle(formatoId: string) {
  return db.formato.findUnique({
    where: { id: formatoId },
    include: {
      categorias: { orderBy: [{ genero: "asc" }, { nivel: "asc" }] },
      tiposPartido: { include: { lugares: { orderBy: { posicion: "asc" } } }, orderBy: { nombre: "asc" } },
      plantilla: { include: { tipoPartido: true }, orderBy: { orden: "asc" } },
    },
  });
}
