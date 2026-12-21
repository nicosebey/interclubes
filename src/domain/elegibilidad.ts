import type { Genero } from "./tipos";

export interface CategoriaRegla {
  codigo: string;
  nombre: string;
  genero: Genero;
  nivel: number;
  maxPartidosSerie: number;
}

export interface LugarRegla {
  genero: Genero;
  categorias: string[];
}

export interface JugadorEnPartido {
  inscripcionId: string;
  nombre: string;
  genero: Genero;
  categoria: string;
}

/**
 * Un jugador puede ocupar un lugar si es del género del lugar y su categoría es una de las aceptadas,
 * o está hasta `maxSubida` niveles por debajo de alguna de ellas (juega "para arriba").
 */
export function puedeOcuparLugar(
  jugador: Pick<JugadorEnPartido, "genero" | "categoria">,
  lugar: LugarRegla,
  categorias: Map<string, CategoriaRegla>,
  maxSubida: number,
): boolean {
  if (jugador.genero !== lugar.genero) return false;
  if (lugar.categorias.includes(jugador.categoria)) return true;
  const propia = categorias.get(jugador.categoria);
  if (!propia) return false;
  return lugar.categorias.some((codigo) => {
    const aceptada = categorias.get(codigo);
    if (!aceptada || aceptada.genero !== propia.genero) return false;
    const salto = propia.nivel - aceptada.nivel;
    return salto > 0 && salto <= maxSubida;
  });
}

/**
 * Indica si hay alguna asignación de los jugadores a los lugares del tipo de partido (en cualquier orden).
 */
function asignar(jugadores: JugadorEnPartido[], lugares: LugarRegla[], categorias: Map<string, CategoriaRegla>, maxSubida: number): boolean {
  if (jugadores.length === 0) return lugares.length === 0;
  const [primero, ...resto] = jugadores;
  return lugares.some((lugar, i) => puedeOcuparLugar(primero, lugar, categorias, maxSubida)
    && asignar(resto, [...lugares.slice(0, i), ...lugares.slice(i + 1)], categorias, maxSubida));
}

/**
 * Valida los jugadores de un lado para un partido: cantidad, que no se repitan, que sean elegibles
 * para los lugares del tipo de partido, y que no superen el máximo de partidos por serie de su categoría.
 * `usosEnSerie` cuenta los partidos que cada inscripción ya juega en la serie, sin contar este.
 */
export function validarJugadoresPartido(
  jugadores: JugadorEnPartido[],
  lugares: LugarRegla[],
  categorias: Map<string, CategoriaRegla>,
  maxSubida: number,
  usosEnSerie: Map<string, number>,
): string[] {
  const errores: string[] = [];
  if (jugadores.length !== lugares.length) {
    errores.push(lugares.length === 1 ? "Elegí un jugador." : `Elegí ${lugares.length} jugadores.`);
    return errores;
  }
  if (new Set(jugadores.map((j) => j.inscripcionId)).size !== jugadores.length) {
    errores.push("Un jugador no puede ocupar dos lugares del mismo partido.");
    return errores;
  }
  if (!asignar(jugadores, lugares, categorias, maxSubida)) {
    const pedido = lugares.map((l) => `${l.genero === "F" ? "dama" : "caballero"} ${l.categorias.join(" o ")}`).join(" + ");
    errores.push(`Los jugadores no corresponden a este partido (${pedido}; se puede subir ${maxSubida} categoría).`);
  }
  for (const j of jugadores) {
    const cat = categorias.get(j.categoria);
    if (!cat) continue;
    const usos = usosEnSerie.get(j.inscripcionId) ?? 0;
    if (usos + 1 > cat.maxPartidosSerie) {
      errores.push(`${j.nombre} ya juega ${usos} partidos en esta serie (máximo ${cat.maxPartidosSerie} en ${cat.nombre}).`);
    }
  }
  return errores;
}
