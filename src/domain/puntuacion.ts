import { contarSetsYGames, parseSets } from "./score";
import type { CriterioDesempate, EstadoPartido, Lado, ReglasFormato } from "./tipos";

/** Lo mínimo de un partido que necesita la puntuación. */
export interface PartidoPuntuable {
  estado: EstadoPartido;
  ganador: Lado | null;
  sets: string | null;
  esBonus: boolean;
  cargadoEn: Date | null;
}

/**
 * Un resultado pendiente de confirmación queda confirmado solo cuando pasan las horas del formato sin objeción.
 * Se calcula al leer, así no hace falta un proceso en segundo plano.
 */
export function estadoEfectivo(p: Pick<PartidoPuntuable, "estado" | "cargadoEn">, horas: number, ahora: Date): EstadoPartido {
  if (p.estado === "PENDIENTE_CONFIRMACION" && p.cargadoEn) {
    const vence = p.cargadoEn.getTime() + horas * 3_600_000;
    if (ahora.getTime() >= vence) return "CONFIRMADO";
  }
  return p.estado;
}

/** Solo un resultado confirmado suma puntos. */
export function puntosPartido(p: PartidoPuntuable, reglas: ReglasFormato, ahora: Date): { local: number; visitante: number } {
  if (estadoEfectivo(p, reglas.horasAutoconfirmacion, ahora) !== "CONFIRMADO" || !p.ganador) return { local: 0, visitante: 0 };
  const victoria = p.esBonus ? reglas.puntosVictoriaBonus : reglas.puntosVictoria;
  return p.ganador === "LOCAL"
    ? { local: victoria, visitante: reglas.puntosDerrota }
    : { local: reglas.puntosDerrota, visitante: victoria };
}

export interface ResultadoSerie {
  puntosLocal: number;
  puntosVisitante: number;
  confirmados: number;
  total: number;
  terminada: boolean;
  ganador: Lado | null;
  setsLocal: number;
  setsVisitante: number;
  gamesLocal: number;
  gamesVisitante: number;
}

/**
 * Una serie termina cuando todos sus partidos están confirmados o, si el formato lo indica,
 * cuando un equipo llega al puntaje de cierre. Gana el que suma más puntos; con igualdad no hay ganador.
 */
export function resultadoSerie(partidos: PartidoPuntuable[], reglas: ReglasFormato, ahora: Date): ResultadoSerie {
  const r: ResultadoSerie = {
    puntosLocal: 0, puntosVisitante: 0, confirmados: 0, total: partidos.length, terminada: false, ganador: null,
    setsLocal: 0, setsVisitante: 0, gamesLocal: 0, gamesVisitante: 0,
  };
  for (const p of partidos) {
    if (estadoEfectivo(p, reglas.horasAutoconfirmacion, ahora) !== "CONFIRMADO") continue;
    r.confirmados += 1;
    const pts = puntosPartido(p, reglas, ahora);
    r.puntosLocal += pts.local;
    r.puntosVisitante += pts.visitante;
    const sets = p.sets ? parseSets(p.sets) : null;
    if (sets) {
      const c = contarSetsYGames(sets);
      r.setsLocal += c.setsLocal;
      r.setsVisitante += c.setsVisitante;
      r.gamesLocal += c.gamesLocal;
      r.gamesVisitante += c.gamesVisitante;
    }
  }
  const llegoAlCierre = reglas.cierreSeriePuntos !== null
    && (r.puntosLocal >= reglas.cierreSeriePuntos || r.puntosVisitante >= reglas.cierreSeriePuntos);
  r.terminada = r.total > 0 && (r.confirmados === r.total || llegoAlCierre);
  if (r.terminada && r.puntosLocal !== r.puntosVisitante) r.ganador = r.puntosLocal > r.puntosVisitante ? "LOCAL" : "VISITANTE";
  return r;
}

export interface SerieParaTabla {
  equipoLocalId: string;
  equipoVisitanteId: string;
  partidos: PartidoPuntuable[];
}

export interface FilaPosiciones {
  equipoId: string;
  seriesJugadas: number;
  seriesGanadas: number;
  seriesEmpatadas: number;
  seriesPerdidas: number;
  puntos: number;
  setsFavor: number;
  setsContra: number;
  gamesFavor: number;
  gamesContra: number;
}

function valor(f: FilaPosiciones, c: CriterioDesempate): number {
  switch (c) {
    case "SERIES_GANADAS": return f.seriesGanadas;
    case "PUNTOS": return f.puntos;
    case "DIF_SETS": return f.setsFavor - f.setsContra;
    case "DIF_GAMES": return f.gamesFavor - f.gamesContra;
  }
}

/**
 * Tabla de posiciones. Los puntos suman todos los partidos confirmados; las series ganadas, empatadas
 * y perdidas cuentan solo series terminadas. El orden sigue los criterios de desempate del formato.
 */
export function posiciones(equipoIds: string[], series: SerieParaTabla[], reglas: ReglasFormato, ahora: Date): FilaPosiciones[] {
  const filas = new Map<string, FilaPosiciones>(equipoIds.map((id) => [id, {
    equipoId: id, seriesJugadas: 0, seriesGanadas: 0, seriesEmpatadas: 0, seriesPerdidas: 0,
    puntos: 0, setsFavor: 0, setsContra: 0, gamesFavor: 0, gamesContra: 0,
  }]));
  for (const s of series) {
    const local = filas.get(s.equipoLocalId);
    const visitante = filas.get(s.equipoVisitanteId);
    if (!local || !visitante) continue;
    const r = resultadoSerie(s.partidos, reglas, ahora);
    local.puntos += r.puntosLocal;
    visitante.puntos += r.puntosVisitante;
    local.setsFavor += r.setsLocal;
    local.setsContra += r.setsVisitante;
    visitante.setsFavor += r.setsVisitante;
    visitante.setsContra += r.setsLocal;
    local.gamesFavor += r.gamesLocal;
    local.gamesContra += r.gamesVisitante;
    visitante.gamesFavor += r.gamesVisitante;
    visitante.gamesContra += r.gamesLocal;
    if (!r.terminada) continue;
    local.seriesJugadas += 1;
    visitante.seriesJugadas += 1;
    if (r.ganador === "LOCAL") { local.seriesGanadas += 1; visitante.seriesPerdidas += 1; }
    else if (r.ganador === "VISITANTE") { visitante.seriesGanadas += 1; local.seriesPerdidas += 1; }
    else { local.seriesEmpatadas += 1; visitante.seriesEmpatadas += 1; }
  }
  const criterios = reglas.desempates.length > 0 ? reglas.desempates : ["PUNTOS" as const];
  return [...filas.values()].sort((a, b) => {
    for (const c of criterios) {
      const d = valor(b, c) - valor(a, c);
      if (d !== 0) return d;
    }
    return 0;
  });
}
