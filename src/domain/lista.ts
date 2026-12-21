import type { CategoriaRegla } from "./elegibilidad";
import type { RolInscripcion } from "./tipos";

export interface CategoriaLista extends Pick<CategoriaRegla, "codigo" | "nombre"> {
  minJugadores: number;
  maxJugadores: number;
}

export interface InscripcionLista {
  categoria: string;
  rol: RolInscripcion;
}

/**
 * Reglas de la lista de buena fe antes de enviarla al organizador:
 * cupos mínimo y máximo por categoría, y exactamente un capitán.
 */
export function validarLista(inscripciones: InscripcionLista[], categorias: CategoriaLista[]): string[] {
  const errores: string[] = [];
  for (const c of categorias) {
    const n = inscripciones.filter((i) => i.categoria === c.codigo).length;
    if (n < c.minJugadores) errores.push(`${c.nombre}: hay ${n} y se necesitan al menos ${c.minJugadores}.`);
    if (n > c.maxJugadores) errores.push(`${c.nombre}: hay ${n} y el máximo es ${c.maxJugadores}.`);
  }
  const capitanes = inscripciones.filter((i) => i.rol === "CAPITAN").length;
  if (capitanes !== 1) errores.push(capitanes === 0 ? "Falta indicar el capitán." : "Solo puede haber un capitán.");
  return errores;
}
