import type { Lado, ReglasFormato } from "./tipos";

export interface Set {
  local: number;
  visitante: number;
}

export type ResultadoScore =
  | { ok: true; sets: Set[]; ganador: Lado }
  | { ok: false; error: string };

type ReglasScore = Pick<ReglasFormato, "setsParaGanar" | "superTiebreakDecisivo">;

/** "6-3 4-6 10-8" → sets. Acepta espacios, comas o barras entre sets. */
export function parseSets(texto: string): Set[] | null {
  const partes = texto.trim().split(/[\s,;]+/).filter((p) => p.length > 0);
  if (partes.length === 0) return null;
  const sets: Set[] = [];
  for (const parte of partes) {
    const m = /^(\d{1,2})[-/](\d{1,2})$/.exec(parte);
    if (!m) return null;
    sets.push({ local: Number(m[1]), visitante: Number(m[2]) });
  }
  return sets;
}

export function formatearSets(sets: Set[]): string {
  return sets.map((s) => `${s.local}-${s.visitante}`).join(" ");
}

function setNormalValido(a: number, b: number): boolean {
  const alto = Math.max(a, b);
  const bajo = Math.min(a, b);
  if (alto === 6) return bajo <= 4;
  if (alto === 7) return bajo === 5 || bajo === 6; // 7-6 es el tie-break
  return false;
}

function superTiebreakValido(a: number, b: number): boolean {
  const alto = Math.max(a, b);
  const bajo = Math.min(a, b);
  if (alto < 10) return false;
  if (alto === 10) return bajo <= 8;
  return alto - bajo === 2;
}

/**
 * Valida un score según el formato del partido y devuelve el ganador.
 * El set decisivo es un súper tie-break a 10 (diferencia de 2) cuando el formato lo indica.
 * No acepta sets de más después de que un lado ganó el partido.
 */
export function validarScore(texto: string, reglas: ReglasScore): ResultadoScore {
  const sets = parseSets(texto);
  if (!sets) return { ok: false, error: "Escribí los sets como 6-3 4-6 10-8 (primero el equipo local)." };

  const objetivo = reglas.setsParaGanar;
  let local = 0;
  let visitante = 0;
  for (const [i, set] of sets.entries()) {
    if (local === objetivo || visitante === objetivo) {
      return { ok: false, error: `El partido ya estaba definido antes del set ${i + 1}.` };
    }
    const decisivo = local === objetivo - 1 && visitante === objetivo - 1;
    const valido = decisivo && reglas.superTiebreakDecisivo
      ? superTiebreakValido(set.local, set.visitante)
      : setNormalValido(set.local, set.visitante);
    if (!valido) {
      const tipo = decisivo && reglas.superTiebreakDecisivo ? "súper tie-break" : "set";
      return { ok: false, error: `El ${tipo} ${i + 1} (${set.local}-${set.visitante}) no es un resultado posible.` };
    }
    if (set.local > set.visitante) local += 1;
    else visitante += 1;
  }
  if (local < objetivo && visitante < objetivo) {
    return { ok: false, error: "Faltan sets: ningún lado ganó el partido." };
  }
  return { ok: true, sets, ganador: local > visitante ? "LOCAL" : "VISITANTE" };
}

/** Sets y games ganados por cada lado, para los desempates. Un súper tie-break cuenta como un game (1-0). */
export function contarSetsYGames(sets: Set[]): { setsLocal: number; setsVisitante: number; gamesLocal: number; gamesVisitante: number } {
  let setsLocal = 0;
  let setsVisitante = 0;
  let gamesLocal = 0;
  let gamesVisitante = 0;
  for (const s of sets) {
    if (s.local > s.visitante) setsLocal += 1;
    else setsVisitante += 1;
    if (Math.max(s.local, s.visitante) >= 10) {
      if (s.local > s.visitante) gamesLocal += 1;
      else gamesVisitante += 1;
    } else {
      gamesLocal += s.local;
      gamesVisitante += s.visitante;
    }
  }
  return { setsLocal, setsVisitante, gamesLocal, gamesVisitante };
}
