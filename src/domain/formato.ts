import { parseLista, type Genero } from "./tipos";

// Un formato tiene que poder jugarse: estas reglas lo verifican antes de usarlo en un torneo.

export interface FormatoAValidar {
  puntosVictoria: number;
  puntosVictoriaBonus: number;
  puntosDerrota: number;
  bonusPorSerie: number;
  cierreSeriePuntos: number | null;
  categorias: { codigo: string; nombre: string; genero: Genero; minJugadores: number; maxJugadores: number; maxPartidosSerie: number }[];
  tipos: { codigo: string; nombre: string; lugares: { genero: Genero; categorias: string }[] }[];
  plantilla: { orden: number; tipoCodigo: string }[];
}

export function validarFormato(f: FormatoAValidar): string[] {
  const errores: string[] = [];
  if (f.puntosVictoria <= f.puntosDerrota) errores.push("Ganar tiene que dar más puntos que perder.");
  if (f.puntosVictoriaBonus < f.puntosVictoria) errores.push("Un partido bonus no puede valer menos que uno común.");
  if (f.cierreSeriePuntos !== null && f.cierreSeriePuntos <= 0) errores.push("El cierre de la serie tiene que ser un puntaje positivo.");
  if (f.categorias.length === 0) errores.push("Falta al menos una categoría.");
  for (const c of f.categorias) {
    if (c.minJugadores > c.maxJugadores) errores.push(`${c.nombre}: el mínimo de jugadores supera al máximo.`);
    if (c.maxPartidosSerie < 1) errores.push(`${c.nombre}: cada jugador tiene que poder jugar al menos un partido por serie.`);
  }
  const porCodigo = new Map(f.categorias.map((c) => [c.codigo, c]));
  for (const t of f.tipos) {
    if (t.lugares.length < 1 || t.lugares.length > 2) errores.push(`${t.nombre}: un partido es de 1 o 2 jugadores por lado.`);
    for (const l of t.lugares) {
      const codigos = parseLista(l.categorias);
      if (codigos.length === 0) errores.push(`${t.nombre}: cada lugar necesita al menos una categoría.`);
      for (const codigo of codigos) {
        const c = porCodigo.get(codigo);
        if (!c) errores.push(`${t.nombre}: la categoría ${codigo} no existe.`);
        else if (c.genero !== l.genero) errores.push(`${t.nombre}: ${c.nombre} no corresponde al género del lugar.`);
      }
    }
  }
  if (f.plantilla.length === 0) errores.push("La serie no tiene partidos.");
  const tipos = new Set(f.tipos.map((t) => t.codigo));
  for (const p of f.plantilla) if (!tipos.has(p.tipoCodigo)) errores.push(`El partido ${p.orden} de la serie usa un tipo que no existe.`);
  if (f.bonusPorSerie > f.plantilla.length) errores.push("Hay más partidos bonus que partidos en la serie.");
  return errores;
}
