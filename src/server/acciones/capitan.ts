"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "../db";
import { exigirRol, NoAutorizado } from "../sesion";
import { validarScore, formatearSets } from "@/domain/score";
import { validarJugadoresPartido, type CategoriaRegla, type JugadorEnPartido, type LugarRegla } from "@/domain/elegibilidad";
import { validarLista } from "@/domain/lista";
import { estadoEfectivo } from "@/domain/puntuacion";
import { parseLista, type Genero, type Lado, type RolInscripcion } from "@/domain/tipos";

export interface EstadoAccion {
  ok: boolean;
  mensaje: string;
  errores?: string[];
}

const NO_ENCONTRADO = "No encontrado.";

function fallo(e: unknown): EstadoAccion {
  if (e instanceof NoAutorizado) return { ok: false, mensaje: e.message };
  if (e instanceof z.ZodError) return { ok: false, mensaje: "Revisá los datos del formulario.", errores: e.issues.map((i) => i.message) };
  throw e;
}

// ---------- Resultados ----------

const esquemaResultado = z.object({
  partidoId: z.string().min(1),
  sets: z.string().trim().min(1, "Cargá el resultado."),
  local: z.array(z.string().min(1)),
  visitante: z.array(z.string().min(1)),
});

/**
 * Un capitán de cualquiera de los dos equipos carga el resultado de un partido programado:
 * jugadores de cada lado y sets. Queda pendiente hasta que el capitán rival lo confirma (S5).
 */
export async function cargarResultado(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("CAPITAN");
    const datos = esquemaResultado.parse({
      partidoId: form.get("partidoId"),
      sets: form.get("sets"),
      local: form.getAll("local").filter((v) => v !== ""),
      visitante: form.getAll("visitante").filter((v) => v !== ""),
    });
    const partido = await db.partido.findUnique({
      where: { id: datos.partidoId },
      include: {
        tipoPartido: { include: { lugares: true } },
        serie: { include: { torneo: { include: { formato: { include: { categorias: true } } } }, partidos: { include: { jugadores: true } } } },
      },
    });
    // Otro equipo, otro organizador o un id inventado: la misma respuesta (S7).
    if (!partido || (partido.serie.equipoLocalId !== u.equipoId && partido.serie.equipoVisitanteId !== u.equipoId)) {
      return { ok: false, mensaje: NO_ENCONTRADO };
    }
    if (partido.estado !== "PROGRAMADO") return { ok: false, mensaje: "Este partido ya tiene un resultado cargado." };

    const formato = partido.serie.torneo.formato;
    const score = validarScore(datos.sets, formato);
    if (!score.ok) return { ok: false, mensaje: score.error };

    const categorias = new Map<string, CategoriaRegla>(formato.categorias.map((c) => [c.codigo, {
      codigo: c.codigo, nombre: c.nombre, genero: c.genero as Genero, nivel: c.nivel, maxPartidosSerie: c.maxPartidosSerie,
    }]));
    const lugares: LugarRegla[] = partido.tipoPartido.lugares
      .sort((a, b) => a.posicion - b.posicion)
      .map((l) => ({ genero: l.genero as Genero, categorias: parseLista(l.categorias) }));

    // Cuántos partidos juega cada inscripción en esta serie, sin contar este.
    const usos = new Map<string, number>();
    for (const p of partido.serie.partidos) {
      if (p.id === partido.id) continue;
      for (const j of p.jugadores) usos.set(j.inscripcionId, (usos.get(j.inscripcionId) ?? 0) + 1);
    }

    const errores: string[] = [];
    const lados: [Lado, string, string[]][] = [
      ["LOCAL", partido.serie.equipoLocalId, datos.local],
      ["VISITANTE", partido.serie.equipoVisitanteId, datos.visitante],
    ];
    for (const [lado, equipoId, ids] of lados) {
      const inscripciones = await db.inscripcion.findMany({
        where: { id: { in: ids }, equipoId },
        include: { jugador: true, categoria: true },
      });
      if (inscripciones.length !== ids.length) {
        errores.push(`Hay jugadores que no son del equipo ${lado === "LOCAL" ? "local" : "visitante"}.`);
        continue;
      }
      const jugadores: JugadorEnPartido[] = ids.map((id) => {
        const i = inscripciones.find((x) => x.id === id);
        if (!i) throw new Error("inscripción inconsistente");
        return { inscripcionId: i.id, nombre: `${i.jugador.nombre} ${i.jugador.apellido}`, genero: i.jugador.genero as Genero, categoria: i.categoria.codigo };
      });
      const propios = validarJugadoresPartido(jugadores, lugares, categorias, formato.maxSubidaCategorias, usos);
      errores.push(...propios.map((e) => `${lado === "LOCAL" ? "Local" : "Visitante"}: ${e}`));
    }
    if (errores.length > 0) return { ok: false, mensaje: "No se pudo cargar el resultado.", errores };

    // La escritura solo avanza si el partido sigue programado (dos capitanes cargando a la vez).
    const actualizado = await db.partido.updateMany({
      where: { id: partido.id, estado: "PROGRAMADO" },
      data: {
        estado: "PENDIENTE_CONFIRMACION",
        ganador: score.ganador,
        sets: formatearSets(score.sets),
        cargadoPorId: u.id,
        cargadoEn: new Date(),
        motivoObjecion: null,
      },
    });
    if (actualizado.count === 0) return { ok: false, mensaje: "Otro capitán cargó este partido recién. Recargá la página." };
    await db.partidoJugador.createMany({
      data: [
        ...datos.local.map((inscripcionId) => ({ partidoId: partido.id, inscripcionId, lado: "LOCAL" })),
        ...datos.visitante.map((inscripcionId) => ({ partidoId: partido.id, inscripcionId, lado: "VISITANTE" })),
      ],
    });
    revalidatePath("/", "layout");
    return { ok: true, mensaje: "Resultado cargado. Queda a confirmar por el capitán rival." };
  } catch (e) {
    return fallo(e);
  }
}

/** Partido de un equipo del capitán con un resultado que cargó el otro equipo. */
async function partidoDelRival(partidoId: string, equipoId: string) {
  const p = await db.partido.findUnique({ where: { id: partidoId }, include: { serie: { include: { torneo: { include: { formato: true } } } }, cargadoPor: true } });
  if (!p || (p.serie.equipoLocalId !== equipoId && p.serie.equipoVisitanteId !== equipoId)) return null;
  return p;
}

export async function confirmarResultado(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("CAPITAN");
    const p = await partidoDelRival(String(form.get("partidoId") ?? ""), u.equipoId ?? "");
    if (!p) return { ok: false, mensaje: NO_ENCONTRADO };
    if (p.estado !== "PENDIENTE_CONFIRMACION") return { ok: false, mensaje: "Este resultado no está pendiente de confirmación." };
    if (p.cargadoPor?.equipoId === u.equipoId) return { ok: false, mensaje: "El resultado lo tiene que confirmar el capitán rival." };
    await db.partido.updateMany({
      where: { id: p.id, estado: "PENDIENTE_CONFIRMACION" },
      data: { estado: "CONFIRMADO", confirmadoPorId: u.id, confirmadoEn: new Date() },
    });
    revalidatePath("/", "layout");
    return { ok: true, mensaje: "Resultado confirmado." };
  } catch (e) {
    return fallo(e);
  }
}

export async function objetarResultado(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("CAPITAN");
    const motivo = z.string().trim().min(5, "Contá brevemente qué está mal.").parse(form.get("motivo"));
    const p = await partidoDelRival(String(form.get("partidoId") ?? ""), u.equipoId ?? "");
    if (!p) return { ok: false, mensaje: NO_ENCONTRADO };
    if (p.estado !== "PENDIENTE_CONFIRMACION") return { ok: false, mensaje: "Este resultado no está pendiente de confirmación." };
    // Pasado el plazo, el resultado quedó confirmado solo y ya no se puede objetar.
    if (estadoEfectivo({ estado: "PENDIENTE_CONFIRMACION", cargadoEn: p.cargadoEn }, p.serie.torneo.formato.horasAutoconfirmacion, new Date()) === "CONFIRMADO") {
      return { ok: false, mensaje: "Venció el plazo para objetar: el resultado quedó confirmado." };
    }
    if (p.cargadoPor?.equipoId === u.equipoId) return { ok: false, mensaje: "No podés objetar un resultado que cargó tu equipo." };
    await db.partido.updateMany({ where: { id: p.id, estado: "PENDIENTE_CONFIRMACION" }, data: { estado: "OBJETADO", motivoObjecion: motivo } });
    revalidatePath("/", "layout");
    return { ok: true, mensaje: "Resultado objetado. Lo resuelve la organización." };
  } catch (e) {
    return fallo(e);
  }
}

// ---------- Lista de buena fe ----------

/** El equipo del capitán, solo si su lista todavía se puede editar. */
async function equipoEditable(equipoId: string) {
  const equipo = await db.equipo.findUnique({ where: { id: equipoId }, include: { torneo: { include: { formato: { include: { categorias: true } } } } } });
  if (!equipo) return { equipo: null, error: NO_ENCONTRADO };
  if (equipo.estadoLista !== "BORRADOR" && equipo.estadoLista !== "OBSERVADA") {
    return { equipo: null, error: "La lista ya fue enviada: los cambios los aprueba la organización." };
  }
  return { equipo, error: null };
}

const esquemaJugador = z.object({
  nombre: z.string().trim().min(2, "Falta el nombre."),
  apellido: z.string().trim().min(2, "Falta el apellido."),
  dni: z.string().trim().regex(/^\d{7,9}$/, "El DNI tiene que tener entre 7 y 9 números."),
  categoriaId: z.string().min(1, "Elegí la categoría."),
});

export async function agregarJugador(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("CAPITAN");
    const datos = esquemaJugador.parse(Object.fromEntries(form));
    const { equipo, error } = await equipoEditable(u.equipoId ?? "");
    if (!equipo) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    const categoria = equipo.torneo.formato.categorias.find((c) => c.id === datos.categoriaId);
    if (!categoria) return { ok: false, mensaje: "Elegí una categoría del torneo." };

    // El jugador es uno solo en toda la plataforma (DNI). Si ya existe se reutiliza, sin mostrar nada de otros torneos.
    let jugador = await db.jugador.findUnique({ where: { dni: datos.dni } });
    if (jugador && jugador.genero !== categoria.genero) return { ok: false, mensaje: "La categoría no corresponde al jugador." };
    if (!jugador) {
      jugador = await db.jugador.create({ data: { nombre: datos.nombre, apellido: datos.apellido, dni: datos.dni, genero: categoria.genero } });
    }
    const yaInscripto = await db.inscripcion.findUnique({ where: { torneoId_jugadorId: { torneoId: equipo.torneoId, jugadorId: jugador.id } } });
    if (yaInscripto) return { ok: false, mensaje: "Ese jugador ya está inscripto en este torneo." };
    await db.inscripcion.create({ data: { torneoId: equipo.torneoId, equipoId: equipo.id, jugadorId: jugador.id, categoriaId: categoria.id, rol: "JUGADOR" } });
    revalidatePath("/capitan");
    return { ok: true, mensaje: `${jugador.nombre} ${jugador.apellido} sumado a ${categoria.nombre}.` };
  } catch (e) {
    return fallo(e);
  }
}

export async function quitarJugador(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("CAPITAN");
    const { equipo, error } = await equipoEditable(u.equipoId ?? "");
    if (!equipo) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    const borrados = await db.inscripcion.deleteMany({ where: { id: String(form.get("inscripcionId") ?? ""), equipoId: equipo.id, rol: { not: "CAPITAN" } } });
    if (borrados.count === 0) return { ok: false, mensaje: "No se puede quitar a ese jugador." };
    revalidatePath("/capitan");
    return { ok: true, mensaje: "Jugador quitado de la lista." };
  } catch (e) {
    return fallo(e);
  }
}

/** Envía la lista a la organización. Desde acá la valida el organizador (S6). */
export async function enviarLista(_prev: EstadoAccion, _form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("CAPITAN");
    const { equipo, error } = await equipoEditable(u.equipoId ?? "");
    if (!equipo) return { ok: false, mensaje: error ?? NO_ENCONTRADO };
    const inscripciones = await db.inscripcion.findMany({ where: { equipoId: equipo.id }, include: { categoria: true } });
    const errores = validarLista(
      inscripciones.map((i) => ({ categoria: i.categoria.codigo, rol: i.rol as RolInscripcion })),
      equipo.torneo.formato.categorias.map((c) => ({ codigo: c.codigo, nombre: c.nombre, minJugadores: c.minJugadores, maxJugadores: c.maxJugadores })),
    );
    if (errores.length > 0) return { ok: false, mensaje: "La lista todavía no cumple el formato del torneo.", errores };
    await db.equipo.update({ where: { id: equipo.id }, data: { estadoLista: "ENVIADA", observacion: null } });
    revalidatePath("/", "layout");
    return { ok: true, mensaje: "Lista enviada. La organización la va a revisar." };
  } catch (e) {
    return fallo(e);
  }
}
