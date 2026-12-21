// Armado del fixture de una fase todos contra todos y sorteo de los partidos bonus de cada serie.

export const LIBRE = null;

/**
 * Todos contra todos por el método del círculo. Con una cantidad impar de equipos,
 * en cada fecha uno queda libre (no aparece). Con ida y vuelta, la segunda rueda invierte las localías.
 */
export function todosContraTodos<T>(equipos: T[], idaYVuelta = false): [T, T][][] {
  const lista: (T | null)[] = [...equipos];
  if (lista.length % 2 === 1) lista.push(LIBRE);
  const ida: [T, T][][] = [];
  for (let f = 0; f < lista.length - 1; f++) {
    const fecha: [T, T][] = [];
    for (let i = 0; i < lista.length / 2; i++) {
      const a = lista[i];
      const b = lista[lista.length - 1 - i];
      if (a === LIBRE || b === LIBRE) continue;
      fecha.push(f % 2 === 0 ? [a, b] : [b, a]);
    }
    ida.push(fecha);
    lista.splice(1, 0, lista.pop() ?? null);
  }
  if (!idaYVuelta) return ida;
  return [...ida, ...ida.map((fecha) => fecha.map(([a, b]): [T, T] => [b, a]))];
}

/**
 * Elige `cantidad` partidos bonus de la plantilla de la serie (por su orden), repartidos entre los días:
 * primero uno por día, después al azar entre los que quedan.
 */
export function sortearBonus(plantilla: { orden: number; dia: string }[], cantidad: number, azar: () => number = Math.random): Set<number> {
  const elegidos = new Set<number>();
  const elegir = (opciones: { orden: number }[]) => {
    const libres = opciones.filter((p) => !elegidos.has(p.orden));
    if (libres.length === 0) return;
    elegidos.add(libres[Math.floor(azar() * libres.length)].orden);
  };
  const dias = [...new Set(plantilla.map((p) => p.dia))];
  for (const dia of dias) {
    if (elegidos.size >= cantidad) break;
    elegir(plantilla.filter((p) => p.dia === dia));
  }
  while (elegidos.size < Math.min(cantidad, plantilla.length)) elegir(plantilla);
  return elegidos;
}
