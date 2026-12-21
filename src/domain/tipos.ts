// Tipos del dominio. La base guarda estos valores como texto; estas uniones son la única fuente de verdad.

export type Genero = "M" | "F";
export type Rol = "ORGANIZADOR" | "CAPITAN";
export type RolInscripcion = "JUGADOR" | "CAPITAN" | "SUBCAPITAN";
export type Lado = "LOCAL" | "VISITANTE";
export type Dia = "SABADO" | "DOMINGO";
export type EstadoLista = "BORRADOR" | "ENVIADA" | "APROBADA" | "OBSERVADA";
export type EstadoPartido = "PROGRAMADO" | "PENDIENTE_CONFIRMACION" | "CONFIRMADO" | "OBJETADO";
export type EstadoTorneo = "INSCRIPCION" | "EN_JUEGO" | "TERMINADO";
export type CriterioDesempate = "SERIES_GANADAS" | "PUNTOS" | "DIF_SETS" | "DIF_GAMES";

export const CRITERIOS_DESEMPATE: readonly CriterioDesempate[] = ["SERIES_GANADAS", "PUNTOS", "DIF_SETS", "DIF_GAMES"];

export const ETIQUETA_CRITERIO: Record<CriterioDesempate, string> = {
  SERIES_GANADAS: "Series ganadas",
  PUNTOS: "Puntos",
  DIF_SETS: "Diferencia de sets",
  DIF_GAMES: "Diferencia de games",
};

export const ETIQUETA_ESTADO_LISTA: Record<EstadoLista, string> = {
  BORRADOR: "Borrador",
  ENVIADA: "Enviada, a validar",
  APROBADA: "Aprobada",
  OBSERVADA: "Observada",
};

export const ETIQUETA_ESTADO_PARTIDO: Record<EstadoPartido, string> = {
  PROGRAMADO: "Programado",
  PENDIENTE_CONFIRMACION: "A confirmar",
  CONFIRMADO: "Confirmado",
  OBJETADO: "Objetado",
};

/** Las reglas del formato que usa el dominio (subconjunto de la tabla Formato). */
export interface ReglasFormato {
  puntosVictoria: number;
  puntosVictoriaBonus: number;
  puntosDerrota: number;
  cierreSeriePuntos: number | null;
  desempates: CriterioDesempate[];
  maxSubidaCategorias: number;
  setsParaGanar: number;
  superTiebreakDecisivo: boolean;
  horasAutoconfirmacion: number;
}

export function parseDesempates(texto: string): CriterioDesempate[] {
  return texto
    .split(",")
    .map((c) => c.trim())
    .filter((c): c is CriterioDesempate => (CRITERIOS_DESEMPATE as readonly string[]).includes(c));
}

export function parseLista(texto: string): string[] {
  return texto.split(",").map((c) => c.trim()).filter((c) => c.length > 0);
}
