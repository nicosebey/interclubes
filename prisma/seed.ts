// Datos de demo de la POC. Determinístico: siempre genera lo mismo.
// Dos organizadores, para mostrar que ninguno ve los datos del otro (odd/tasks/poc.md, S7 y S8).
// Organizador 1: formato "Estilo Uncas" (S10), un torneo en juego y otro en inscripción.
// Organizador 2: un formato corto, para mostrar que el formato es configurable (S3).
import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { validarScore } from "../src/domain/score";
import { puedeOcuparLugar, type CategoriaRegla } from "../src/domain/elegibilidad";
import type { Dia, Genero, Lado } from "../src/domain/tipos";

const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./prisma/dev.db" }) });

// ---------- utilidades ----------

let semilla = 20270101;
function azar(): number {
  semilla = (semilla * 1103515245 + 12345) % 2147483648;
  return semilla / 2147483648;
}
const elegir = <T,>(xs: readonly T[]): T => xs[Math.floor(azar() * xs.length)];

const NOMBRES_M = ["Martín", "Diego", "Pablo", "Lucas", "Santiago", "Federico", "Matías", "Nicolás", "Juan", "Tomás", "Gonzalo", "Facundo", "Agustín", "Hernán", "Ignacio", "Leandro", "Mariano", "Sebastián", "Ezequiel", "Andrés"];
const NOMBRES_F = ["Lucía", "Carolina", "Florencia", "Valeria", "Sofía", "Agustina", "Paula", "Julieta", "Camila", "Mariana", "Victoria", "Natalia", "Laura", "Romina", "Belén", "Cecilia", "Josefina", "Micaela"];
const APELLIDOS = ["García", "Fernández", "López", "Martínez", "González", "Rodríguez", "Pérez", "Sánchez", "Romero", "Díaz", "Álvarez", "Torres", "Ruiz", "Ramírez", "Flores", "Acosta", "Benítez", "Medina", "Herrera", "Suárez", "Aguirre", "Giménez", "Molina", "Castro", "Ortiz", "Silva", "Núñez", "Rojas", "Luna", "Ríos", "Sosa", "Vega", "Ferreyra", "Cabrera", "Ibarra", "Godoy", "Quiroga", "Ledesma", "Paz", "Bravo"];

let dni = 30_000_000;
async function crearJugador(genero: Genero): Promise<string> {
  dni += 7_919;
  const j = await db.jugador.create({
    data: { nombre: elegir(genero === "M" ? NOMBRES_M : NOMBRES_F), apellido: elegir(APELLIDOS), genero, dni: String(dni) },
  });
  return j.id;
}

function scoreAlAzar(ganador: Lado): string {
  const sets = ["6-0", "6-1", "6-2", "6-3", "6-4", "7-5", "7-6"];
  const aFavor = (s: string, lado: Lado) => (lado === "LOCAL" ? s : s.split("-").reverse().join("-"));
  const perdedor: Lado = ganador === "LOCAL" ? "VISITANTE" : "LOCAL";
  if (azar() < 0.3) {
    return [aFavor(elegir(sets), ganador), aFavor(elegir(sets), perdedor), aFavor(`10-${Math.floor(azar() * 9)}`, ganador)].join(" ");
  }
  return [aFavor(elegir(sets), ganador), aFavor(elegir(sets), ganador)].join(" ");
}

// ---------- formatos ----------

interface DefCategoria { codigo: string; nombre: string; genero: Genero; nivel: number; min: number; max: number; maxPartidos: number; cantidadDemo: number }
interface DefTipo { codigo: string; nombre: string; lugares: { genero: Genero; categorias: string[] }[] }
interface DefFormato {
  nombre: string; descripcion: string;
  puntosVictoria: number; puntosVictoriaBonus: number; bonusPorSerie: number; cierreSeriePuntos: number | null;
  desempates: string; maxSubida: number;
  categorias: DefCategoria[]; tipos: DefTipo[]; plantilla: { dia: Dia; hora: string; tipo: string }[];
}

const M = (...c: string[]) => ({ genero: "M" as const, categorias: c });
const F = (...c: string[]) => ({ genero: "F" as const, categorias: c });

const ESTILO_UNCAS: DefFormato = {
  nombre: "Estilo Uncas",
  descripcion: "7 categorías, series de 25 partidos (13 el sábado y 12 el domingo), 10 puntos por partido y 2 bonus de 20.",
  puntosVictoria: 10, puntosVictoriaBonus: 20, bonusPorSerie: 2, cierreSeriePuntos: null,
  desempates: "SERIES_GANADAS,PUNTOS,DIF_SETS", maxSubida: 1,
  categorias: [
    { codigo: "DA", nombre: "Damas A", genero: "F", nivel: 1, min: 2, max: 3, maxPartidos: 3, cantidadDemo: 2 },
    { codigo: "DB", nombre: "Damas B", genero: "F", nivel: 2, min: 2, max: 3, maxPartidos: 3, cantidadDemo: 3 },
    { codigo: "DC", nombre: "Damas C", genero: "F", nivel: 3, min: 2, max: 4, maxPartidos: 3, cantidadDemo: 3 },
    { codigo: "C2", nombre: "2da Caballeros", genero: "M", nivel: 2, min: 3, max: 4, maxPartidos: 3, cantidadDemo: 3 },
    { codigo: "C3", nombre: "3ra Caballeros", genero: "M", nivel: 3, min: 3, max: 4, maxPartidos: 3, cantidadDemo: 4 },
    { codigo: "C4", nombre: "4ta Caballeros", genero: "M", nivel: 4, min: 3, max: 4, maxPartidos: 3, cantidadDemo: 4 },
    { codigo: "C5", nombre: "5ta Caballeros", genero: "M", nivel: 5, min: 3, max: 5, maxPartidos: 3, cantidadDemo: 4 },
  ],
  tipos: [
    { codigo: "S2", nombre: "Singles 2da", lugares: [M("C2")] },
    { codigo: "S3", nombre: "Singles 3ra", lugares: [M("C3")] },
    { codigo: "S4", nombre: "Singles 4ta", lugares: [M("C4")] },
    { codigo: "S5", nombre: "Singles 5ta", lugares: [M("C5")] },
    { codigo: "D2", nombre: "Dobles 2da", lugares: [M("C2"), M("C2")] },
    { codigo: "D3", nombre: "Dobles 3ra", lugares: [M("C3"), M("C3")] },
    { codigo: "D4", nombre: "Dobles 4ta", lugares: [M("C4"), M("C4")] },
    { codigo: "D5", nombre: "Dobles 5ta", lugares: [M("C5"), M("C5")] },
    { codigo: "D23", nombre: "Dobles 2da/3ra", lugares: [M("C2", "C3"), M("C2", "C3")] },
    { codigo: "D34", nombre: "Dobles 3ra/4ta", lugares: [M("C3", "C4"), M("C3", "C4")] },
    { codigo: "D45", nombre: "Dobles 4ta/5ta", lugares: [M("C4", "C5"), M("C4", "C5")] },
    { codigo: "DDA", nombre: "Damas A", lugares: [F("DA"), F("DA")] },
    { codigo: "DDB", nombre: "Damas B", lugares: [F("DB"), F("DB")] },
    { codigo: "DDC", nombre: "Damas C", lugares: [F("DC"), F("DC")] },
    { codigo: "DAB", nombre: "Damas A/B", lugares: [F("DA", "DB"), F("DA", "DB")] },
    { codigo: "DBC", nombre: "Damas B/C", lugares: [F("DB", "DC"), F("DB", "DC")] },
    { codigo: "MA", nombre: "Mixto A", lugares: [M("C3", "C4"), F("DA", "DB")] },
    { codigo: "MB", nombre: "Mixto B", lugares: [M("C4", "C5"), F("DB", "DC")] },
    { codigo: "MC", nombre: "Mixto C", lugares: [M("C5"), F("DC")] },
    { codigo: "MD", nombre: "Mixto D", lugares: [M("C2", "C3"), F("DA", "DB")] },
  ],
  plantilla: [
    { dia: "SABADO", hora: "09:00", tipo: "D5" }, { dia: "SABADO", hora: "09:00", tipo: "MA" },
    { dia: "SABADO", hora: "10:30", tipo: "D2" }, { dia: "SABADO", hora: "10:30", tipo: "DDB" },
    { dia: "SABADO", hora: "12:00", tipo: "D45" }, { dia: "SABADO", hora: "12:00", tipo: "D3" },
    { dia: "SABADO", hora: "13:30", tipo: "MB" }, { dia: "SABADO", hora: "13:30", tipo: "S2" },
    { dia: "SABADO", hora: "15:00", tipo: "DDA" }, { dia: "SABADO", hora: "15:00", tipo: "DDC" },
    { dia: "SABADO", hora: "16:30", tipo: "D4" }, { dia: "SABADO", hora: "16:30", tipo: "S5" },
    { dia: "SABADO", hora: "17:45", tipo: "D23" },
    { dia: "DOMINGO", hora: "09:00", tipo: "DDC" }, { dia: "DOMINGO", hora: "09:00", tipo: "D34" },
    { dia: "DOMINGO", hora: "10:30", tipo: "D5" }, { dia: "DOMINGO", hora: "10:30", tipo: "MD" },
    { dia: "DOMINGO", hora: "12:00", tipo: "D3" }, { dia: "DOMINGO", hora: "12:00", tipo: "S4" },
    { dia: "DOMINGO", hora: "13:30", tipo: "D2" }, { dia: "DOMINGO", hora: "13:30", tipo: "MC" },
    { dia: "DOMINGO", hora: "15:00", tipo: "DAB" }, { dia: "DOMINGO", hora: "15:00", tipo: "S3" },
    { dia: "DOMINGO", hora: "16:30", tipo: "DBC" }, { dia: "DOMINGO", hora: "16:30", tipo: "D4" },
  ],
};

const FORMATO_CORTO: DefFormato = {
  nombre: "Formato corto",
  descripcion: "3 categorías, series de 9 partidos en un solo día, sin bonus; la serie se corta al llegar a 50 puntos.",
  puntosVictoria: 10, puntosVictoriaBonus: 10, bonusPorSerie: 0, cierreSeriePuntos: 50,
  desempates: "PUNTOS,SERIES_GANADAS,DIF_GAMES", maxSubida: 1,
  categorias: [
    { codigo: "DAM", nombre: "Damas", genero: "F", nivel: 1, min: 2, max: 4, maxPartidos: 2, cantidadDemo: 3 },
    { codigo: "CA", nombre: "Caballeros A", genero: "M", nivel: 1, min: 2, max: 4, maxPartidos: 2, cantidadDemo: 3 },
    { codigo: "CB", nombre: "Caballeros B", genero: "M", nivel: 2, min: 2, max: 4, maxPartidos: 2, cantidadDemo: 3 },
  ],
  tipos: [
    { codigo: "SA", nombre: "Singles A", lugares: [M("CA")] },
    { codigo: "SB", nombre: "Singles B", lugares: [M("CB")] },
    { codigo: "SD", nombre: "Singles Damas", lugares: [F("DAM")] },
    { codigo: "DA", nombre: "Dobles A", lugares: [M("CA"), M("CA")] },
    { codigo: "DB", nombre: "Dobles B", lugares: [M("CB"), M("CB")] },
    { codigo: "DD", nombre: "Dobles Damas", lugares: [F("DAM"), F("DAM")] },
    { codigo: "MX", nombre: "Mixto", lugares: [M("CA", "CB"), F("DAM")] },
  ],
  plantilla: [
    { dia: "SABADO", hora: "09:00", tipo: "SA" }, { dia: "SABADO", hora: "09:00", tipo: "SB" }, { dia: "SABADO", hora: "09:00", tipo: "SD" },
    { dia: "SABADO", hora: "11:00", tipo: "DA" }, { dia: "SABADO", hora: "11:00", tipo: "DB" }, { dia: "SABADO", hora: "11:00", tipo: "DD" },
    { dia: "SABADO", hora: "13:00", tipo: "MX" }, { dia: "SABADO", hora: "13:00", tipo: "SB" }, { dia: "SABADO", hora: "13:00", tipo: "SD" },
  ],
};

async function crearFormato(organizadorId: string, def: DefFormato) {
  const formato = await db.formato.create({
    data: {
      organizadorId, nombre: def.nombre, descripcion: def.descripcion,
      puntosVictoria: def.puntosVictoria, puntosVictoriaBonus: def.puntosVictoriaBonus, puntosDerrota: 0,
      bonusPorSerie: def.bonusPorSerie, cierreSeriePuntos: def.cierreSeriePuntos, desempates: def.desempates,
      maxSubidaCategorias: def.maxSubida, setsParaGanar: 2, superTiebreakDecisivo: true, horasAutoconfirmacion: 24,
    },
  });
  const categorias = new Map<string, { id: string; def: DefCategoria }>();
  for (const c of def.categorias) {
    const creada = await db.categoria.create({
      data: { formatoId: formato.id, codigo: c.codigo, nombre: c.nombre, genero: c.genero, nivel: c.nivel, minJugadores: c.min, maxJugadores: c.max, maxPartidosSerie: c.maxPartidos },
    });
    categorias.set(c.codigo, { id: creada.id, def: c });
  }
  const tipos = new Map<string, string>();
  for (const t of def.tipos) {
    const creado = await db.tipoPartido.create({
      data: {
        formatoId: formato.id, codigo: t.codigo, nombre: t.nombre,
        lugares: { create: t.lugares.map((l, i) => ({ posicion: i + 1, genero: l.genero, categorias: l.categorias.join(",") })) },
      },
    });
    tipos.set(t.codigo, creado.id);
  }
  for (const [i, p] of def.plantilla.entries()) {
    const tipoPartidoId = tipos.get(p.tipo);
    if (!tipoPartidoId) throw new Error(`Tipo de partido desconocido: ${p.tipo}`);
    await db.plantillaPartido.create({ data: { formatoId: formato.id, orden: i + 1, dia: p.dia, hora: p.hora, tipoPartidoId } });
  }
  return { formato, categorias, tipos };
}

// ---------- equipos y listas ----------

interface Plantel { equipoId: string; jugadores: { inscripcionId: string; genero: Genero; categoria: string; nombre: string }[] }

async function crearEquipo(
  torneoId: string, def: { nombre: string; sigla: string; club: string }, estadoLista: string,
  categorias: Map<string, { id: string; def: DefCategoria }>, completo: boolean, jugadorCompartido?: string,
): Promise<Plantel> {
  const equipo = await db.equipo.create({ data: { torneoId, nombre: def.nombre, sigla: def.sigla, club: def.club, zona: "A", estadoLista } });
  const plantel: Plantel = { equipoId: equipo.id, jugadores: [] };
  let primero = true;
  for (const { id: categoriaId, def: c } of categorias.values()) {
    const cantidad = completo ? c.cantidadDemo : Math.max(1, c.min - 1);
    for (let k = 0; k < cantidad; k++) {
      const jugadorId = jugadorCompartido && c.genero === "M" && primero ? jugadorCompartido : await crearJugador(c.genero);
      const rol = primero ? "CAPITAN" : k === 0 && c.genero === "F" && plantel.jugadores.every((j) => j.genero === "M") ? "SUBCAPITAN" : "JUGADOR";
      const ins = await db.inscripcion.create({ data: { torneoId, equipoId: equipo.id, jugadorId, categoriaId, rol }, include: { jugador: true } });
      plantel.jugadores.push({ inscripcionId: ins.id, genero: c.genero, categoria: c.codigo, nombre: `${ins.jugador.nombre} ${ins.jugador.apellido}` });
      primero = false;
    }
  }
  return plantel;
}

/** Elige jugadores válidos para un lado de un partido, priorizando a los que menos juegan en la serie. */
function elegirJugadores(
  plantel: Plantel, lugares: { genero: Genero; categorias: string[] }[], usos: Map<string, number>,
  reglas: Map<string, CategoriaRegla>, maxSubida: number,
): string[] {
  const elegidos: string[] = [];
  for (const lugar of lugares) {
    const candidatos = plantel.jugadores
      .filter((j) => !elegidos.includes(j.inscripcionId))
      .filter((j) => puedeOcuparLugar(j, lugar, reglas, maxSubida))
      .filter((j) => (usos.get(j.inscripcionId) ?? 0) < (reglas.get(j.categoria)?.maxPartidosSerie ?? 0))
      .sort((a, b) => {
        const directo = Number(!lugar.categorias.includes(a.categoria)) - Number(!lugar.categorias.includes(b.categoria));
        return directo !== 0 ? directo : (usos.get(a.inscripcionId) ?? 0) - (usos.get(b.inscripcionId) ?? 0);
      });
    const elegido = candidatos[0];
    if (!elegido) throw new Error(`Sin jugadores para un lugar ${lugar.genero} ${lugar.categorias.join("/")}`);
    elegidos.push(elegido.inscripcionId);
  }
  for (const id of elegidos) usos.set(id, (usos.get(id) ?? 0) + 1);
  return elegidos;
}

/** Todos contra todos (método del círculo). */
function roundRobin<T>(equipos: T[]): [T, T][][] {
  const lista = [...equipos];
  const fechas: [T, T][][] = [];
  for (let f = 0; f < lista.length - 1; f++) {
    const fecha: [T, T][] = [];
    for (let i = 0; i < lista.length / 2; i++) {
      const a = lista[i];
      const b = lista[lista.length - 1 - i];
      fecha.push(f % 2 === 0 ? [a, b] : [b, a]);
    }
    fechas.push(fecha);
    lista.splice(1, 0, lista.pop() as T);
  }
  return fechas;
}

type Escenario = "CONFIRMADA" | "EN_CURSO" | "PROGRAMADA";

async function crearSerie(
  torneoId: string, numeroFecha: number, fechaInicio: Date, local: Plantel, visitante: Plantel,
  f: Awaited<ReturnType<typeof crearFormato>>, def: DefFormato, escenario: Escenario,
  capitanes: Map<string, string>,
) {
  const serie = await db.serie.create({ data: { torneoId, numeroFecha, fechaInicio, equipoLocalId: local.equipoId, equipoVisitanteId: visitante.equipoId } });
  const reglas = new Map<string, CategoriaRegla>([...f.categorias.values()].map(({ def: c }) => [c.codigo, { codigo: c.codigo, nombre: c.nombre, genero: c.genero, nivel: c.nivel, maxPartidosSerie: c.maxPartidos }]));
  const usos = new Map<string, number>();
  const sabados = def.plantilla.map((p, i) => ({ ...p, orden: i + 1 })).filter((p) => p.dia === "SABADO");
  const domingos = def.plantilla.map((p, i) => ({ ...p, orden: i + 1 })).filter((p) => p.dia === "DOMINGO");
  const bonus = new Set<number>();
  if (def.bonusPorSerie >= 1 && sabados.length > 0) bonus.add(elegir(sabados).orden);
  if (def.bonusPorSerie >= 2 && domingos.length > 0) bonus.add(elegir(domingos).orden);

  const capLocal = capitanes.get(local.equipoId) ?? null;
  const capVisitante = capitanes.get(visitante.equipoId) ?? null;
  const total = def.plantilla.length;

  for (const [i, p] of def.plantilla.entries()) {
    const orden = i + 1;
    const tipo = def.tipos.find((t) => t.codigo === p.tipo);
    const tipoPartidoId = f.tipos.get(p.tipo);
    if (!tipo || !tipoPartidoId) throw new Error(`Tipo ${p.tipo}`);

    let estado = "PROGRAMADO";
    if (escenario === "CONFIRMADA") estado = "CONFIRMADO";
    if (escenario === "EN_CURSO") {
      if (orden <= total - 6) estado = "CONFIRMADO";
      else if (orden <= total - 3) estado = "PENDIENTE_CONFIRMACION";
      else if (orden === total - 2) estado = "OBJETADO";
    }
    const jugado = estado !== "PROGRAMADO";
    const ganador: Lado | null = jugado ? (azar() < 0.5 ? "LOCAL" : "VISITANTE") : null;
    const sets = ganador ? scoreAlAzar(ganador) : null;
    if (sets && !validarScore(sets, { setsParaGanar: 2, superTiebreakDecisivo: true }).ok) throw new Error(`Score inválido ${sets}`);
    const ahora = new Date();
    const cargadoEn = estado === "PENDIENTE_CONFIRMACION" ? new Date(ahora.getTime() - 2 * 3_600_000) : jugado ? fechaInicio : null;

    await db.partido.create({
      data: {
        serieId: serie.id, orden, dia: p.dia, hora: p.hora, tipoPartidoId, esBonus: bonus.has(orden), estado, ganador, sets,
        motivoObjecion: estado === "OBJETADO" ? "El segundo set lo ganamos 6-4, no 4-6." : null,
        cargadoPorId: jugado ? capLocal : null, cargadoEn,
        confirmadoPorId: estado === "CONFIRMADO" ? capVisitante : null, confirmadoEn: estado === "CONFIRMADO" ? fechaInicio : null,
        jugadores: jugado ? {
          create: [
            ...elegirJugadores(local, tipo.lugares, usos, reglas, def.maxSubida).map((inscripcionId) => ({ inscripcionId, lado: "LOCAL" })),
            ...elegirJugadores(visitante, tipo.lugares, usos, reglas, def.maxSubida).map((inscripcionId) => ({ inscripcionId, lado: "VISITANTE" })),
          ],
        } : undefined,
      },
    });
  }
}

// ---------- armado ----------

async function main() {
  // Borra todo, en orden de dependencias. Solo para la base local de la demo.
  await db.partidoJugador.deleteMany();
  await db.partido.deleteMany();
  await db.serie.deleteMany();
  await db.usuario.deleteMany();
  await db.inscripcion.deleteMany();
  await db.equipo.deleteMany();
  await db.jugador.deleteMany();
  await db.torneo.deleteMany();
  await db.plantillaPartido.deleteMany();
  await db.lugarTipoPartido.deleteMany();
  await db.tipoPartido.deleteMany();
  await db.categoria.deleteMany();
  await db.formato.deleteMany();
  await db.organizador.deleteMany();

  // Organizador 1
  const org1 = await db.organizador.create({ data: { nombre: "Liga Interclubes de las Sierras", slug: "liga-sierras", ciudad: "Tandil" } });
  const f1 = await crearFormato(org1.id, ESTILO_UNCAS);
  const verano = await db.torneo.create({ data: { organizadorId: org1.id, formatoId: f1.formato.id, nombre: "Interclubes Primavera 2026", slug: "primavera-2026", temporada: "2026", estado: "EN_JUEGO" } });
  const invierno = await db.torneo.create({ data: { organizadorId: org1.id, formatoId: f1.formato.id, nombre: "Interclubes Otoño 2027", slug: "otono-2027", temporada: "2027", estado: "INSCRIPCION" } });

  // Organizador 2 (con un jugador que también juega en el organizador 1)
  const org2 = await db.organizador.create({ data: { nombre: "Copa Interclubes de la Costa", slug: "copa-costa", ciudad: "Mar del Plata" } });
  const f2 = await crearFormato(org2.id, FORMATO_CORTO);
  const costa = await db.torneo.create({ data: { organizadorId: org2.id, formatoId: f2.formato.id, nombre: "Copa Costa Verano 2027", slug: "costa-verano-2027", temporada: "2027", estado: "EN_JUEGO" } });

  const jugadorCompartido = await crearJugador("M");

  const equiposOrg1 = [
    { nombre: "Atlético Sierras", sigla: "ATS", club: "Club Atlético Sierras" },
    { nombre: "Tenis del Lago", sigla: "TDL", club: "Tenis Club del Lago" },
    { nombre: "Raqueta Norte", sigla: "RQN", club: "Raqueta Norte" },
    { nombre: "Los Pinos", sigla: "LPN", club: "Los Pinos Tenis Club" },
    { nombre: "Social Centro", sigla: "SOC", club: "Club Social Centro" },
    { nombre: "Parque Tenis", sigla: "PQT", club: "Parque Tenis" },
  ];
  const planteles1: Plantel[] = [];
  for (const [i, e] of equiposOrg1.entries()) planteles1.push(await crearEquipo(verano.id, e, "APROBADA", f1.categorias, true, i === 0 ? jugadorCompartido : undefined));

  const capitanes = new Map<string, string>();
  await db.usuario.create({ data: { nombre: "Laura Méndez (organizadora)", email: "organizacion@liga-sierras.demo", rol: "ORGANIZADOR", organizadorId: org1.id } });
  for (const [i, p] of planteles1.entries()) {
    const u = await db.usuario.create({ data: { nombre: `Capitán de ${equiposOrg1[i].nombre}`, email: `capitan.${equiposOrg1[i].sigla.toLowerCase()}@liga-sierras.demo`, rol: "CAPITAN", organizadorId: org1.id, equipoId: p.equipoId } });
    capitanes.set(p.equipoId, u.id);
  }

  const fechas = roundRobin(planteles1);
  const primerSabado = new Date("2026-11-07T12:00:00Z");
  for (const [n, fecha] of fechas.entries()) {
    const inicio = new Date(primerSabado.getTime() + n * 7 * 86_400_000);
    for (const [k, [a, b]] of fecha.entries()) {
      const escenario: Escenario = n < 3 ? "CONFIRMADA" : n === 3 ? (k === 0 ? "EN_CURSO" : "CONFIRMADA") : "PROGRAMADA";
      await crearSerie(verano.id, n + 1, inicio, a, b, f1, ESTILO_UNCAS, escenario, capitanes);
    }
  }

  // Torneo en inscripción: una lista enviada (para validar) y una en borrador (para que el capitán la complete).
  const enviada = await crearEquipo(invierno.id, { nombre: "Atlético Sierras", sigla: "ATS", club: "Club Atlético Sierras" }, "ENVIADA", f1.categorias, true);
  const borrador = await crearEquipo(invierno.id, { nombre: "Raqueta Norte", sigla: "RQN", club: "Raqueta Norte" }, "BORRADOR", f1.categorias, false);
  await db.usuario.create({ data: { nombre: "Capitán de Atlético Sierras (Otoño)", email: "capitan.ats.otono@liga-sierras.demo", rol: "CAPITAN", organizadorId: org1.id, equipoId: enviada.equipoId } });
  await db.usuario.create({ data: { nombre: "Capitán de Raqueta Norte (Otoño)", email: "capitan.rqn.otono@liga-sierras.demo", rol: "CAPITAN", organizadorId: org1.id, equipoId: borrador.equipoId } });

  // Organizador 2
  const equiposOrg2 = [
    { nombre: "Náutico Costa", sigla: "NAU", club: "Club Náutico Costa" },
    { nombre: "Playa Grande TC", sigla: "PGT", club: "Playa Grande Tenis Club" },
    { nombre: "Faro Tenis", sigla: "FAR", club: "Faro Tenis" },
    { nombre: "Médanos", sigla: "MED", club: "Club Médanos" },
  ];
  const planteles2: Plantel[] = [];
  for (const [i, e] of equiposOrg2.entries()) planteles2.push(await crearEquipo(costa.id, e, "APROBADA", f2.categorias, true, i === 0 ? jugadorCompartido : undefined));
  await db.usuario.create({ data: { nombre: "Jorge Ríos (organizador)", email: "organizacion@copa-costa.demo", rol: "ORGANIZADOR", organizadorId: org2.id } });
  const capitanes2 = new Map<string, string>();
  for (const [i, p] of planteles2.entries()) {
    const u = await db.usuario.create({ data: { nombre: `Capitán de ${equiposOrg2[i].nombre}`, email: `capitan.${equiposOrg2[i].sigla.toLowerCase()}@copa-costa.demo`, rol: "CAPITAN", organizadorId: org2.id, equipoId: p.equipoId } });
    capitanes2.set(p.equipoId, u.id);
  }
  const fechas2 = roundRobin(planteles2);
  for (const [n, fecha] of fechas2.entries()) {
    const inicio = new Date(new Date("2026-12-05T12:00:00Z").getTime() + n * 7 * 86_400_000);
    for (const [a, b] of fecha) await crearSerie(costa.id, n + 1, inicio, a, b, f2, FORMATO_CORTO, n < 2 ? "CONFIRMADA" : "PROGRAMADA", capitanes2);
  }

  const totales = await Promise.all([db.organizador.count(), db.torneo.count(), db.equipo.count(), db.jugador.count(), db.partido.count(), db.usuario.count()]);
  console.log(`Seed listo: ${totales[0]} organizadores, ${totales[1]} torneos, ${totales[2]} equipos, ${totales[3]} jugadores, ${totales[4]} partidos, ${totales[5]} usuarios.`);
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
