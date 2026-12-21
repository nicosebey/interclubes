"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "../db";
import { exigirRol } from "../sesion";
import { sortearBonus, todosContraTodos } from "@/domain/fixture";
import { validarFormato } from "@/domain/formato";
import type { Genero } from "@/domain/tipos";
import type { EstadoAccion } from "./capitan";
import { fallo, NO_ENCONTRADO } from "./comun";

// Organizar un torneo: crearlo con un formato, dar de alta equipos y capitanes, y generar el fixture.

/** Formato del organizador con todo lo que necesita validarFormato. */
async function formatoCompleto(formatoId: string, organizadorId: string) {
  return db.formato.findFirst({
    where: { id: formatoId, organizadorId },
    include: { categorias: true, tiposPartido: { include: { lugares: true } }, plantilla: { include: { tipoPartido: true }, orderBy: { orden: "asc" } } },
  });
}

function erroresFormato(f: NonNullable<Awaited<ReturnType<typeof formatoCompleto>>>): string[] {
  return validarFormato({
    ...f,
    categorias: f.categorias.map((c) => ({ ...c, genero: c.genero as Genero })),
    tipos: f.tiposPartido.map((t) => ({ codigo: t.codigo, nombre: t.nombre, lugares: t.lugares.map((l) => ({ genero: l.genero as Genero, categorias: l.categorias })) })),
    plantilla: f.plantilla.map((p) => ({ orden: p.orden, tipoCodigo: p.tipoPartido.codigo })),
  });
}

function slugDe(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "torneo";
}

export async function crearTorneo(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  let torneoId: string;
  try {
    const u = await exigirRol("ORGANIZADOR");
    const d = z.object({
      nombre: z.string().trim().min(3, "Poné un nombre de al menos 3 letras."),
      temporada: z.string().trim().min(2, "Falta la temporada (por ejemplo 2027)."),
      formatoId: z.string().min(1, "Elegí el formato."),
    }).parse(Object.fromEntries(form));
    const formato = await formatoCompleto(d.formatoId, u.organizadorId);
    if (!formato) return { ok: false, mensaje: NO_ENCONTRADO };
    const errores = erroresFormato(formato);
    if (errores.length > 0) return { ok: false, mensaje: `El formato ${formato.nombre} todavía no se puede jugar.`, errores };
    const base = slugDe(d.nombre);
    let slug = base;
    for (let n = 2; await db.torneo.findUnique({ where: { slug } }); n++) slug = `${base}-${n}`;
    const t = await db.torneo.create({ data: { organizadorId: u.organizadorId, formatoId: formato.id, nombre: d.nombre, slug, temporada: d.temporada, estado: "INSCRIPCION" } });
    torneoId = t.id;
  } catch (e) {
    return fallo(e);
  }
  revalidatePath("/", "layout");
  redirect(`/organizador/torneos/${torneoId}`);
}

const esquemaEquipo = z.object({
  torneoId: z.string().min(1),
  nombre: z.string().trim().min(2, "Falta el nombre del equipo."),
  sigla: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,4}$/, "Sigla: de 2 a 4 letras o números."),
  club: z.string().trim().min(2, "Falta el club."),
  capitanNombre: z.string().trim().min(2, "Falta el nombre del capitán."),
  capitanApellido: z.string().trim().min(2, "Falta el apellido del capitán."),
  capitanDni: z.string().trim().regex(/^\d{7,9}$/, "El DNI del capitán tiene que tener entre 7 y 9 números."),
  capitanEmail: z.string().trim().toLowerCase().email("El mail del capitán no es válido."),
  categoriaId: z.string().min(1, "Elegí la categoría del capitán."),
});

/** Alta de un equipo con su capitán: el capitán queda en la lista de buena fe y con acceso a la app. */
export async function agregarEquipo(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const d = esquemaEquipo.parse(Object.fromEntries(form));
    const torneo = await db.torneo.findFirst({ where: { id: d.torneoId, organizadorId: u.organizadorId }, include: { formato: { include: { categorias: true } }, equipos: true } });
    if (!torneo) return { ok: false, mensaje: NO_ENCONTRADO };
    if (torneo.estado !== "INSCRIPCION") return { ok: false, mensaje: "El torneo ya empezó: no se suman equipos." };
    const categoria = torneo.formato.categorias.find((c) => c.id === d.categoriaId);
    if (!categoria) return { ok: false, mensaje: "Elegí una categoría del torneo." };
    if (torneo.equipos.some((e) => e.sigla === d.sigla)) return { ok: false, mensaje: `Ya hay un equipo con la sigla ${d.sigla}.` };
    if (await db.usuario.findUnique({ where: { email: d.capitanEmail } })) return { ok: false, mensaje: "Ese mail ya tiene un usuario." };

    const jugador = await db.jugador.findUnique({ where: { dni: d.capitanDni } });
    if (jugador && jugador.genero !== categoria.genero) return { ok: false, mensaje: "La categoría no corresponde al capitán." };
    if (jugador && await db.inscripcion.findUnique({ where: { torneoId_jugadorId: { torneoId: torneo.id, jugadorId: jugador.id } } })) {
      return { ok: false, mensaje: "El capitán ya está inscripto en otro equipo de este torneo." };
    }
    await db.$transaction(async (tx) => {
      const j = jugador ?? await tx.jugador.create({ data: { nombre: d.capitanNombre, apellido: d.capitanApellido, dni: d.capitanDni, genero: categoria.genero } });
      const equipo = await tx.equipo.create({ data: { torneoId: torneo.id, nombre: d.nombre, sigla: d.sigla, club: d.club, zona: "A", estadoLista: "BORRADOR" } });
      await tx.inscripcion.create({ data: { torneoId: torneo.id, equipoId: equipo.id, jugadorId: j.id, categoriaId: categoria.id, rol: "CAPITAN" } });
      await tx.usuario.create({ data: { nombre: `${d.capitanNombre} ${d.capitanApellido} (capitán ${d.sigla})`, email: d.capitanEmail, rol: "CAPITAN", organizadorId: u.organizadorId, equipoId: equipo.id } });
    });
    revalidatePath("/", "layout");
    return { ok: true, mensaje: `${d.nombre} agregado. El capitán ya puede entrar y armar su lista de buena fe.` };
  } catch (e) {
    return fallo(e);
  }
}

/**
 * Genera el fixture todos contra todos con los equipos de lista aprobada, crea las series con los partidos
 * de la plantilla del formato (bonus sorteados por serie) y pasa el torneo a "en juego".
 */
export async function generarFixture(_prev: EstadoAccion, form: FormData): Promise<EstadoAccion> {
  try {
    const u = await exigirRol("ORGANIZADOR");
    const d = z.object({
      torneoId: z.string().min(1),
      primeraFecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elegí la fecha de la primera fecha."),
      ruedas: z.enum(["IDA", "IDA_Y_VUELTA"]),
    }).parse(Object.fromEntries(form));
    const torneo = await db.torneo.findFirst({ where: { id: d.torneoId, organizadorId: u.organizadorId }, include: { equipos: { orderBy: { nombre: "asc" } } } });
    if (!torneo) return { ok: false, mensaje: NO_ENCONTRADO };
    if (torneo.estado !== "INSCRIPCION") return { ok: false, mensaje: "El fixture de este torneo ya está generado." };
    const formato = await formatoCompleto(torneo.formatoId, u.organizadorId);
    if (!formato) return { ok: false, mensaje: NO_ENCONTRADO };
    const errores = erroresFormato(formato);
    if (errores.length > 0) return { ok: false, mensaje: "El formato todavía no se puede jugar.", errores };
    const aprobados = torneo.equipos.filter((e) => e.estadoLista === "APROBADA");
    if (aprobados.length < 2) return { ok: false, mensaje: "Hacen falta al menos 2 equipos con la lista aprobada." };

    const fechas = todosContraTodos(aprobados.map((e) => e.id), d.ruedas === "IDA_Y_VUELTA");
    const inicio = new Date(`${d.primeraFecha}T12:00:00Z`);
    const generado = await db.$transaction(async (tx) => {
      // Solo una generación por torneo, aunque dos pedidos lleguen juntos.
      const cambio = await tx.torneo.updateMany({ where: { id: torneo.id, estado: "INSCRIPCION" }, data: { estado: "EN_JUEGO" } });
      if (cambio.count === 0) return false;
      for (const [i, fecha] of fechas.entries()) {
        const fechaInicio = new Date(inicio.getTime() + i * 7 * 86_400_000);
        for (const [local, visitante] of fecha) {
          const serie = await tx.serie.create({ data: { torneoId: torneo.id, numeroFecha: i + 1, fechaInicio, equipoLocalId: local, equipoVisitanteId: visitante } });
          const bonus = sortearBonus(formato.plantilla, formato.bonusPorSerie);
          await tx.partido.createMany({
            data: formato.plantilla.map((p) => ({
              serieId: serie.id, orden: p.orden, dia: p.dia, hora: p.hora, tipoPartidoId: p.tipoPartidoId, esBonus: bonus.has(p.orden), estado: "PROGRAMADO",
            })),
          });
        }
      }
      return true;
    });
    if (!generado) return { ok: false, mensaje: "El fixture de este torneo ya está generado." };
    revalidatePath("/", "layout");
    const fuera = torneo.equipos.length - aprobados.length;
    return {
      ok: true,
      mensaje: `Fixture generado: ${fechas.length} fechas con ${aprobados.length} equipos. El torneo está en juego.${fuera > 0 ? ` Quedaron afuera ${fuera} equipos sin la lista aprobada.` : ""}`,
    };
  } catch (e) {
    return fallo(e);
  }
}
