// Reglas para organizar un torneo nuevo: formato jugable, fixture todos contra todos y sorteo de bonus.
import { describe, expect, it } from "vitest";
import { sortearBonus, todosContraTodos } from "../src/domain/fixture";
import { validarFormato, type FormatoAValidar } from "../src/domain/formato";

const parejas = (fechas: [string, string][][]) => fechas.flat().map(([a, b]) => [a, b].sort().join("-"));

describe("fixture todos contra todos", () => {
  it("con equipos pares, cada par se cruza una vez y nadie juega dos veces en una fecha", () => {
    const fechas = todosContraTodos(["A", "B", "C", "D", "E", "F"]);
    expect(fechas).toHaveLength(5);
    expect(new Set(parejas(fechas)).size).toBe(15);
    for (const f of fechas) expect(new Set(f.flat()).size).toBe(f.length * 2);
  });
  it("con equipos impares, uno queda libre en cada fecha", () => {
    const fechas = todosContraTodos(["A", "B", "C", "D", "E"]);
    expect(fechas).toHaveLength(5);
    expect(new Set(parejas(fechas)).size).toBe(10);
    for (const f of fechas) expect(f).toHaveLength(2);
  });
  it("ida y vuelta repite los cruces con la localía invertida", () => {
    const fechas = todosContraTodos(["A", "B", "C", "D"], true);
    expect(fechas).toHaveLength(6);
    expect(fechas[3]).toEqual(fechas[0].map(([a, b]) => [b, a]));
  });
});

describe("sorteo de bonus", () => {
  const plantilla = [
    { orden: 1, dia: "SABADO" }, { orden: 2, dia: "SABADO" }, { orden: 3, dia: "DOMINGO" }, { orden: 4, dia: "DOMINGO" },
  ];
  it("sortea la cantidad del formato, uno por día primero", () => {
    const bonus = sortearBonus(plantilla, 2, () => 0);
    expect([...bonus].sort()).toEqual([1, 3]);
  });
  it("sin bonus en el formato no sortea ninguno", () => {
    expect(sortearBonus(plantilla, 0).size).toBe(0);
  });
});

describe("formato jugable", () => {
  const base: FormatoAValidar = {
    puntosVictoria: 10, puntosVictoriaBonus: 20, puntosDerrota: 0, bonusPorSerie: 1, cierreSeriePuntos: null,
    categorias: [
      { codigo: "C1", nombre: "1ra", genero: "M", minJugadores: 2, maxJugadores: 4, maxPartidosSerie: 2 },
      { codigo: "DA", nombre: "Damas A", genero: "F", minJugadores: 2, maxJugadores: 4, maxPartidosSerie: 2 },
    ],
    tipos: [{ codigo: "MX", nombre: "Mixto", lugares: [{ genero: "M", categorias: "C1" }, { genero: "F", categorias: "DA" }] }],
    plantilla: [{ orden: 1, tipoCodigo: "MX" }],
  };
  it("acepta un formato completo", () => {
    expect(validarFormato(base)).toEqual([]);
  });
  it("rechaza lugares con categorías de otro género o inexistentes", () => {
    const malo = { ...base, tipos: [{ codigo: "MX", nombre: "Mixto", lugares: [{ genero: "M" as const, categorias: "DA" }, { genero: "F" as const, categorias: "X" }] }] };
    expect(validarFormato(malo)).toEqual(["Mixto: Damas A no corresponde al género del lugar.", "Mixto: la categoría X no existe."]);
  });
  it("rechaza una serie vacía o con más bonus que partidos", () => {
    expect(validarFormato({ ...base, plantilla: [], bonusPorSerie: 1 })).toEqual(["La serie no tiene partidos.", "Hay más partidos bonus que partidos en la serie."]);
  });
  it("rechaza cupos invertidos", () => {
    const categorias = [{ ...base.categorias[0], minJugadores: 5 }, base.categorias[1]];
    expect(validarFormato({ ...base, categorias })).toEqual(["1ra: el mínimo de jugadores supera al máximo."]);
  });
});
