// Un test por regla pedida (docs/odd.md §5). Specs en odd/tasks/poc.md.
import { describe, expect, it } from "vitest";
import { validarScore } from "../src/domain/score";
import { estadoEfectivo, posiciones, puntosPartido, resultadoSerie, type PartidoPuntuable } from "../src/domain/puntuacion";
import { validarJugadoresPartido, type CategoriaRegla } from "../src/domain/elegibilidad";
import { validarLista } from "../src/domain/lista";
import type { ReglasFormato } from "../src/domain/tipos";

const ESTILO_UNCAS: ReglasFormato = {
  puntosVictoria: 10,
  puntosVictoriaBonus: 20,
  puntosDerrota: 0,
  cierreSeriePuntos: null,
  desempates: ["SERIES_GANADAS", "PUNTOS", "DIF_SETS"],
  maxSubidaCategorias: 1,
  setsParaGanar: 2,
  superTiebreakDecisivo: true,
  horasAutoconfirmacion: 24,
};
const AHORA = new Date("2027-03-10T12:00:00Z");
const confirmado = (ganador: "LOCAL" | "VISITANTE", sets: string, esBonus = false): PartidoPuntuable => ({
  estado: "CONFIRMADO", ganador, sets, esBonus, cargadoEn: AHORA,
});

describe("score", () => {
  it("acepta un partido a 3 sets con súper tie-break y devuelve el ganador", () => {
    expect(validarScore("6-3 4-6 10-8", ESTILO_UNCAS)).toMatchObject({ ok: true, ganador: "LOCAL" });
  });
  it("rechaza resultados imposibles y sets de más", () => {
    expect(validarScore("6-5 6-2", ESTILO_UNCAS).ok).toBe(false);
    expect(validarScore("6-3 6-2 6-1", ESTILO_UNCAS).ok).toBe(false);
    expect(validarScore("6-3 4-6 10-9", ESTILO_UNCAS).ok).toBe(false);
  });
});

describe("puntuación", () => {
  it("suma puntos solo de resultados confirmados, y el bonus vale lo que dice el formato", () => {
    expect(puntosPartido(confirmado("VISITANTE", "6-3 6-4", true), ESTILO_UNCAS, AHORA)).toEqual({ local: 0, visitante: 20 });
    const pendiente: PartidoPuntuable = { ...confirmado("LOCAL", "6-3 6-4"), estado: "PENDIENTE_CONFIRMACION", cargadoEn: AHORA };
    expect(puntosPartido(pendiente, ESTILO_UNCAS, AHORA)).toEqual({ local: 0, visitante: 0 });
  });
  it("un resultado sin objeción se confirma solo al pasar las horas del formato", () => {
    const cargado = new Date(AHORA.getTime() - 25 * 3_600_000);
    expect(estadoEfectivo({ estado: "PENDIENTE_CONFIRMACION", cargadoEn: cargado }, 24, AHORA)).toBe("CONFIRMADO");
    expect(estadoEfectivo({ estado: "OBJETADO", cargadoEn: cargado }, 24, AHORA)).toBe("OBJETADO");
  });
  it("la serie termina al llegar al puntaje de cierre cuando el formato lo define", () => {
    const partidos = [confirmado("LOCAL", "6-0 6-0"), confirmado("LOCAL", "6-0 6-0"), { ...confirmado("LOCAL", "6-0 6-0"), estado: "PROGRAMADO" as const }];
    expect(resultadoSerie(partidos, ESTILO_UNCAS, AHORA).terminada).toBe(false);
    expect(resultadoSerie(partidos, { ...ESTILO_UNCAS, cierreSeriePuntos: 20 }, AHORA)).toMatchObject({ terminada: true, ganador: "LOCAL" });
  });
});

describe("posiciones", () => {
  it("ordena por los desempates del formato, en su orden", () => {
    // A y B ganan una serie cada uno; A suma más puntos. C no gana ninguna.
    const series = [
      { equipoLocalId: "A", equipoVisitanteId: "C", partidos: [confirmado("LOCAL", "6-0 6-0", true)] },
      { equipoLocalId: "B", equipoVisitanteId: "C", partidos: [confirmado("LOCAL", "6-4 6-4")] },
    ];
    expect(posiciones(["C", "B", "A"], series, ESTILO_UNCAS, AHORA).map((f) => f.equipoId)).toEqual(["A", "B", "C"]);
    // Con la diferencia de sets primero, el orden puede cambiar: aquí B y A empatan en sets y decide el siguiente criterio.
    const soloSets = { ...ESTILO_UNCAS, desempates: ["DIF_SETS" as const, "PUNTOS" as const] };
    expect(posiciones(["C", "B", "A"], series, soloSets, AHORA)[0].equipoId).toBe("A");
  });
});

describe("elegibilidad", () => {
  const categorias = new Map<string, CategoriaRegla>([
    ["3RA", { codigo: "3RA", nombre: "3ra Caballeros", genero: "M", nivel: 3, maxPartidosSerie: 3 }],
    ["4TA", { codigo: "4TA", nombre: "4ta Caballeros", genero: "M", nivel: 4, maxPartidosSerie: 3 }],
    ["5TA", { codigo: "5TA", nombre: "5ta Caballeros", genero: "M", nivel: 5, maxPartidosSerie: 3 }],
    ["B", { codigo: "B", nombre: "Damas B", genero: "F", nivel: 2, maxPartidosSerie: 3 }],
  ]);
  const singles3ra = [{ genero: "M" as const, categorias: ["3RA"] }];
  const j = (id: string, categoria: string, genero: "M" | "F" = "M") => ({ inscripcionId: id, nombre: id, genero, categoria });

  it("un jugador puede subir hasta las categorías que permite el formato, no más", () => {
    expect(validarJugadoresPartido([j("a", "4TA")], singles3ra, categorias, 1, new Map())).toEqual([]);
    expect(validarJugadoresPartido([j("b", "5TA")], singles3ra, categorias, 1, new Map())).toHaveLength(1);
    expect(validarJugadoresPartido([j("c", "B", "F")], singles3ra, categorias, 1, new Map())).toHaveLength(1);
  });
  it("respeta el máximo de partidos por serie de la categoría", () => {
    const errores = validarJugadoresPartido([j("a", "3RA")], singles3ra, categorias, 1, new Map([["a", 3]]));
    expect(errores[0]).toContain("máximo 3");
  });
});

describe("lista de buena fe", () => {
  it("exige los cupos de cada categoría y un capitán", () => {
    const cats = [{ codigo: "A", nombre: "Damas A", minJugadores: 2, maxJugadores: 3 }];
    expect(validarLista([{ categoria: "A", rol: "CAPITAN" }, { categoria: "A", rol: "JUGADOR" }], cats)).toEqual([]);
    expect(validarLista([{ categoria: "A", rol: "JUGADOR" }], cats)).toHaveLength(2);
  });
});
