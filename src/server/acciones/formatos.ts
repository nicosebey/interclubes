"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "../db";
import { exigirRol } from "../sesion";
import { CRITERIOS_DESEMPATE, type CriterioDesempate } from "@/domain/tipos";
import type { EstadoAccion } from "./capitan";
import { entero, fallo, NO_ENCONTRADO } from "./comun";

// Formatos del organizador: se crean vacíos o copiando otro, y se editan mientras ningún torneo
// que los usa haya empezado (propuesta: "el formato queda fijo una vez que empieza el torneo").

const VACIO = "VACIO";

/** El formato, si es del organizador y todavía se puede editar. */
async function formatoEditable(formatoId: string, organizadorId: string) {
  const formato = await db.formato.findFirst({ where: { id: formatoId, organizadorId }, include: { torneos: true } });
  if (!formato) return { formato: null, error: NO_ENCONTRADO };
  if (formato.torneos.some((t) => t.estado !== "INSCRIPCION")) {
    return { formato: null, error: "Un torneo con este formato ya empezó: duplicalo para hacer cambios." };
  }
  return { formato, error: null };
}

function refrescar(formatoId: string) {
  revalidatePath(`/organizador/formatos/${formatoId}`);
  revalidatePath("/organizador", "layout");
}

export async function crearFormato(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  let nuevoId: string;
  try {
    const u = await exigirRol("ORGANIZADOR");
    const { nombre, base } = z.object({
      nombre: z.string().trim().min(3, "Poné un nombre de al menos 3 letras."),
      base: z.string().min(1, "Elegí desde dónde arrancar."),
    }).parse(Object.fromEntries(form));

    if (base === VACIO) {
      const f = await db.formato.create({
        data: {
          organizadorId: u.organizadorId, nombre, descripcion: "",
          puntosVictoria: 10, puntosVictoriaBonus: 20, puntosDerrota: 0, bonusPorSerie: 0, cierreSeriePuntos: null,
          desempates: CRITERIOS_DESEMPATE.join(","), maxSubidaCategorias: 1, setsParaGanar: 2, superTiebreakDecisivo: true, horasAutoconfirmacion: 24,
        },
      });
      nuevoId = f.id;
    } else {
      const origen = await db.formato.findFirst({
        where: { id: base, organizadorId: u.organizadorId },
        include: { categorias: true, tiposPartido: { include: { lugares: true } }, plantilla: true },
      });
      if (!origen) return { ok: false, mensaje: NO_ENCONTRADO };
      nuevoId = await db.$transaction(async (tx) => {
        const { id: _id, categorias, tiposPartido, plantilla, ...reglas } = origen;
        const f = await tx.formato.create({ data: { ...reglas, nombre } });
        await tx.categoria.createMany({
          data: categorias.map(({ id: _c, formatoId: _f, ...c }) => ({ ...c, formatoId: f.id })),
        });
        const tipos = new Map<string, string>();
        for (const t of tiposPartido) {
          const nuevo = await tx.tipoPartido.create({
            data: {
              formatoId: f.id, codigo: t.codigo, nombre: t.nombre,
              lugares: { create: t.lugares.map((l) => ({ posicion: l.posicion, genero: l.genero, categorias: l.categorias })) },
            },
          });
          tipos.set(t.id, nuevo.id);
        }
        await tx.plantillaPartido.createMany({
          data: plantilla.map((p) => ({ formatoId: f.id, orden: p.orden, dia: p.dia, hora: p.hora, tipoPartidoId: tipos.get(p.tipoPartidoId) ?? "" })),
        });
        return f.id;
      });
    }
  } catch (e) {
    return fallo(e);
  }
  revalidatePath("/organizador", "layout");
  redirect(`/organizador/formatos/${nuevoId}`);
}

const esquemaReglas = z.object({
  formatoId: z.string().min(1),
  nombre: z.string().trim().min(3, "Poné un nombre de al menos 3 letras."),
  descripcion: z.string().trim().max(300, "La descripción es muy larga."),
  puntosVictoria: entero("Puntos por partido ganado", 1),
  puntosVictoriaBonus: entero("Puntos por partido bonus ganado", 1),
  puntosDerrota: entero("Puntos por partido perdido"),
  bonusPorSerie: entero("Partidos bonus por serie"),
  cierreSeriePuntos: z.string().trim().transform((v, ctx) => {
    if (v === "") return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n <= 0) { ctx.addIssue({ code: "custom", message: "Cierre de la serie: un número positivo o vacío." }); return z.NEVER; }
    return n;
  }),
  maxSubidaCategorias: entero("Categorías que puede subir"),
  setsParaGanar: z.coerce.number().int().min(1).max(3),
  superTiebreakDecisivo: z.enum(["SI", "NO"]),
  horasAutoconfirmacion: entero("Horas para autoconfirmar", 1),
});

export async function guardarReglas(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const d = esquemaReglas.parse(Object.fromEntries(form));
    const desempates = form.getAll("desempate").map(String).filter((c): c is CriterioDesempate => (CRITERIOS_DESEMPATE as readonly string[]).includes(c));
    if (new Set(desempates).size !== desempates.length) return { ok: false, mensaje: "Cada criterio de desempate va una sola vez." };
    if (d.puntosVictoriaBonus < d.puntosVictoria) return { ok: false, mensaje: "Un partido bonus no puede valer menos que uno común." };
    if (d.puntosVictoria <= d.puntosDerrota) return { ok: false, mensaje: "Ganar tiene que dar más puntos que perder." };
    const { formato, error } = await formatoEditable(d.formatoId, u.organizadorId);
    if (!formato) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    await db.formato.update({
      where: { id: formato.id },
      data: {
        nombre: d.nombre, descripcion: d.descripcion, puntosVictoria: d.puntosVictoria, puntosVictoriaBonus: d.puntosVictoriaBonus,
        puntosDerrota: d.puntosDerrota, bonusPorSerie: d.bonusPorSerie, cierreSeriePuntos: d.cierreSeriePuntos,
        desempates: desempates.join(","), maxSubidaCategorias: d.maxSubidaCategorias, setsParaGanar: d.setsParaGanar,
        superTiebreakDecisivo: d.superTiebreakDecisivo === "SI", horasAutoconfirmacion: d.horasAutoconfirmacion,
      },
    });
    refrescar(formato.id);
    return { ok: true, mensaje: "Reglas guardadas." };
  } catch (e) {
    return fallo(e);
  }
}

// ---------- Categorías ----------

const esquemaCategoria = z.object({
  formatoId: z.string().min(1),
  codigo: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,4}$/, "Código: de 1 a 4 letras o números."),
  nombre: z.string().trim().min(2, "Falta el nombre de la categoría."),
  genero: z.enum(["M", "F"], { message: "Elegí caballeros o damas." }),
  nivel: entero("Nivel", 1),
  minJugadores: entero("Mínimo de jugadores"),
  maxJugadores: entero("Máximo de jugadores", 1),
  maxPartidosSerie: entero("Partidos por serie", 1),
});

export async function guardarCategoria(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const d = esquemaCategoria.parse(Object.fromEntries(form));
    if (d.minJugadores > d.maxJugadores) return { ok: false, mensaje: "El mínimo de jugadores supera al máximo." };
    const { formato, error } = await formatoEditable(d.formatoId, u.organizadorId);
    if (!formato) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    const categoriaId = String(form.get("categoriaId") ?? "");
    const datos = { nombre: d.nombre, genero: d.genero, nivel: d.nivel, minJugadores: d.minJugadores, maxJugadores: d.maxJugadores, maxPartidosSerie: d.maxPartidosSerie };
    if (categoriaId) {
      // El código y el género no cambian: los usan los tipos de partido y las inscripciones.
      const r = await db.categoria.updateMany({ where: { id: categoriaId, formatoId: formato.id }, data: { ...datos, genero: undefined } });
      if (r.count === 0) return { ok: false, mensaje: NO_ENCONTRADO };
    } else {
      const repetida = await db.categoria.findUnique({ where: { formatoId_codigo: { formatoId: formato.id, codigo: d.codigo } } });
      if (repetida) return { ok: false, mensaje: `Ya hay una categoría con el código ${d.codigo}.` };
      await db.categoria.create({ data: { ...datos, codigo: d.codigo, formatoId: formato.id } });
    }
    refrescar(formato.id);
    return { ok: true, mensaje: categoriaId ? "Categoría actualizada." : `Categoría ${d.nombre} agregada.` };
  } catch (e) {
    return fallo(e);
  }
}

export async function quitarCategoria(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const { formato, error } = await formatoEditable(String(form.get("formatoId") ?? ""), u.organizadorId);
    if (!formato) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    const categoria = await db.categoria.findFirst({ where: { id: String(form.get("categoriaId") ?? ""), formatoId: formato.id }, include: { _count: { select: { inscripciones: true } } } });
    if (!categoria) return { ok: false, mensaje: NO_ENCONTRADO };
    if (categoria._count.inscripciones > 0) return { ok: false, mensaje: "Hay jugadores inscriptos en esta categoría." };
    const lugares = await db.lugarTipoPartido.findMany({ where: { tipoPartido: { formatoId: formato.id } } });
    if (lugares.some((l) => l.categorias.split(",").includes(categoria.codigo))) {
      return { ok: false, mensaje: "Un tipo de partido usa esta categoría: sacala de ahí primero." };
    }
    await db.categoria.delete({ where: { id: categoria.id } });
    refrescar(formato.id);
    return { ok: true, mensaje: `Categoría ${categoria.nombre} quitada.` };
  } catch (e) {
    return fallo(e);
  }
}

// ---------- Tipos de partido ----------

export async function agregarTipoPartido(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const nombre = z.string().trim().min(2, "Falta el nombre del partido.").parse(form.get("nombre"));
    const jugadores = z.enum(["1", "2"], { message: "Elegí singles o dobles." }).parse(form.get("jugadores"));
    const { formato, error } = await formatoEditable(String(form.get("formatoId") ?? ""), u.organizadorId);
    if (!formato) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    const categorias = await db.categoria.findMany({ where: { formatoId: formato.id } });
    const porCodigo = new Map(categorias.map((c) => [c.codigo, c]));

    const lugares: { posicion: number; genero: string; categorias: string }[] = [];
    const errores: string[] = [];
    for (let i = 1; i <= Number(jugadores); i++) {
      const codigos = String(form.get(`categorias${i}`) ?? "").split(",").filter(Boolean);
      if (codigos.length === 0) { errores.push(`Jugador ${i}: elegí al menos una categoría.`); continue; }
      const generos = new Set(codigos.map((c) => porCodigo.get(c)?.genero));
      if (generos.has(undefined)) { errores.push(`Jugador ${i}: hay una categoría que no es de este formato.`); continue; }
      if (generos.size > 1) { errores.push(`Jugador ${i}: las categorías tienen que ser todas de damas o todas de caballeros.`); continue; }
      lugares.push({ posicion: i, genero: [...generos][0] ?? "M", categorias: codigos.join(",") });
    }
    if (errores.length > 0) return { ok: false, mensaje: "No se pudo agregar el partido.", errores };

    const cantidad = await db.tipoPartido.count({ where: { formatoId: formato.id } });
    let n = cantidad + 1;
    while (await db.tipoPartido.findUnique({ where: { formatoId_codigo: { formatoId: formato.id, codigo: `T${n}` } } })) n++;
    await db.tipoPartido.create({ data: { formatoId: formato.id, codigo: `T${n}`, nombre, lugares: { create: lugares } } });
    refrescar(formato.id);
    return { ok: true, mensaje: `Partido ${nombre} agregado.` };
  } catch (e) {
    return fallo(e);
  }
}

export async function quitarTipoPartido(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const { formato, error } = await formatoEditable(String(form.get("formatoId") ?? ""), u.organizadorId);
    if (!formato) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    const tipo = await db.tipoPartido.findFirst({ where: { id: String(form.get("tipoPartidoId") ?? ""), formatoId: formato.id }, include: { _count: { select: { plantilla: true, partidos: true } } } });
    if (!tipo) return { ok: false, mensaje: NO_ENCONTRADO };
    if (tipo._count.plantilla > 0 || tipo._count.partidos > 0) return { ok: false, mensaje: "La serie usa este partido: sacalo de la serie primero." };
    await db.$transaction([
      db.lugarTipoPartido.deleteMany({ where: { tipoPartidoId: tipo.id } }),
      db.tipoPartido.delete({ where: { id: tipo.id } }),
    ]);
    refrescar(formato.id);
    return { ok: true, mensaje: `Partido ${tipo.nombre} quitado.` };
  } catch (e) {
    return fallo(e);
  }
}

// ---------- Plantilla de la serie ----------

export async function agregarPartidoSerie(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const d = z.object({
      formatoId: z.string().min(1),
      dia: z.enum(["SABADO", "DOMINGO"], { message: "Elegí el día." }),
      hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora en formato 09:30."),
      tipoPartidoId: z.string().min(1, "Elegí el partido."),
    }).parse(Object.fromEntries(form));
    const { formato, error } = await formatoEditable(d.formatoId, u.organizadorId);
    if (!formato) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    const tipo = await db.tipoPartido.findFirst({ where: { id: d.tipoPartidoId, formatoId: formato.id } });
    if (!tipo) return { ok: false, mensaje: NO_ENCONTRADO };
    const ultimo = await db.plantillaPartido.findFirst({ where: { formatoId: formato.id }, orderBy: { orden: "desc" } });
    await db.plantillaPartido.create({ data: { formatoId: formato.id, orden: (ultimo?.orden ?? 0) + 1, dia: d.dia, hora: d.hora, tipoPartidoId: tipo.id } });
    refrescar(formato.id);
    return { ok: true, mensaje: `${tipo.nombre} agregado a la serie.` };
  } catch (e) {
    return fallo(e);
  }
}

export async function quitarPartidoSerie(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const { formato, error } = await formatoEditable(String(form.get("formatoId") ?? ""), u.organizadorId);
    if (!formato) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    const borrado = await db.plantillaPartido.deleteMany({ where: { id: String(form.get("plantillaId") ?? ""), formatoId: formato.id } });
    if (borrado.count === 0) return { ok: false, mensaje: NO_ENCONTRADO };
    // Renumera para que el orden quede corrido (1..n).
    const resto = await db.plantillaPartido.findMany({ where: { formatoId: formato.id }, orderBy: { orden: "asc" } });
    await db.$transaction([
      ...resto.map((p, i) => db.plantillaPartido.update({ where: { id: p.id }, data: { orden: -(i + 1) } })),
      ...resto.map((p, i) => db.plantillaPartido.update({ where: { id: p.id }, data: { orden: i + 1 } })),
    ]);
    refrescar(formato.id);
    return { ok: true, mensaje: "Partido quitado de la serie." };
  } catch (e) {
    return fallo(e);
  }
}
