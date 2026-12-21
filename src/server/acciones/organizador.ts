"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "../db";
import { exigirRol, NoAutorizado } from "../sesion";
import { formatearSets, validarScore } from "@/domain/score";
import type { EstadoAccion } from "./capitan";

const NO_ENCONTRADO = "No encontrado.";

function fallo(e: unknown): EstadoAccion {
  if (e instanceof NoAutorizado) return { ok: false, mensaje: e.message };
  if (e instanceof z.ZodError) return { ok: false, mensaje: "Revisá los datos del formulario.", errores: e.issues.map((i) => i.message) };
  throw e;
}

/** Un equipo de un torneo del organizador. Otro organizador recibe "no encontrado" (S7, S8). */
async function equipoDelOrganizador(equipoId: string, organizadorId: string) {
  return db.equipo.findFirst({ where: { id: equipoId, torneo: { organizadorId } } });
}

export async function aprobarLista(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const equipo = await equipoDelOrganizador(String(form.get("equipoId") ?? ""), u.organizadorId);
    if (!equipo) return { ok: false, mensaje: NO_ENCONTRADO };
    if (equipo.estadoLista !== "ENVIADA") return { ok: false, mensaje: "Solo se aprueba una lista enviada." };
    await db.equipo.update({ where: { id: equipo.id }, data: { estadoLista: "APROBADA", observacion: null } });
    revalidatePath("/", "layout");
    return { ok: true, mensaje: `Lista de ${equipo.nombre} aprobada: el equipo quedó habilitado.` };
  } catch (e) {
    return fallo(e);
  }
}

export async function observarLista(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const observacion = z.string().trim().min(5, "Escribí qué tiene que corregir el capitán.").parse(form.get("observacion"));
    const equipo = await equipoDelOrganizador(String(form.get("equipoId") ?? ""), u.organizadorId);
    if (!equipo) return { ok: false, mensaje: NO_ENCONTRADO };
    if (equipo.estadoLista !== "ENVIADA") return { ok: false, mensaje: "Solo se observa una lista enviada." };
    await db.equipo.update({ where: { id: equipo.id }, data: { estadoLista: "OBSERVADA", observacion } });
    revalidatePath("/", "layout");
    return { ok: true, mensaje: `Lista de ${equipo.nombre} devuelta al capitán con tu observación.` };
  } catch (e) {
    return fallo(e);
  }
}

/**
 * Resuelve un resultado objetado: lo confirma como estaba, lo corrige con otros sets,
 * o lo anula para que se vuelva a cargar.
 */
export async function resolverObjecion(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const decision = z.enum(["CONFIRMAR", "CORREGIR", "ANULAR"]).parse(form.get("decision"));
    const partido = await db.partido.findFirst({
      where: { id: String(form.get("partidoId") ?? ""), serie: { torneo: { organizadorId: u.organizadorId } } },
      include: { serie: { include: { torneo: { include: { formato: true } } } } },
    });
    if (!partido) return { ok: false, mensaje: NO_ENCONTRADO };
    if (partido.estado !== "OBJETADO") return { ok: false, mensaje: "Este partido no está objetado." };

    if (decision === "ANULAR") {
      await db.$transaction([
        db.partidoJugador.deleteMany({ where: { partidoId: partido.id } }),
        db.partido.update({ where: { id: partido.id }, data: { estado: "PROGRAMADO", ganador: null, sets: null, cargadoPorId: null, cargadoEn: null, motivoObjecion: null } }),
      ]);
      revalidatePath("/", "layout");
      return { ok: true, mensaje: "Resultado anulado: el partido vuelve a estar programado para cargarlo de nuevo." };
    }

    let ganador = partido.ganador;
    let sets = partido.sets;
    if (decision === "CORREGIR") {
      const score = validarScore(String(form.get("sets") ?? ""), partido.serie.torneo.formato);
      if (!score.ok) return { ok: false, mensaje: score.error };
      ganador = score.ganador;
      sets = formatearSets(score.sets);
    }
    await db.partido.update({
      where: { id: partido.id },
      data: { estado: "CONFIRMADO", ganador, sets, confirmadoPorId: u.id, confirmadoEn: new Date() },
    });
    revalidatePath("/", "layout");
    return { ok: true, mensaje: decision === "CORREGIR" ? `Resultado corregido a ${sets} y confirmado.` : "Resultado confirmado como estaba cargado." };
  } catch (e) {
    return fallo(e);
  }
}
