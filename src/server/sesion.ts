import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";
import type { Rol } from "@/domain/tipos";

// Sesión de demo: una cookie con el id del usuario elegido en /demo.
// El login real (link por mail o WhatsApp) llega en la etapa 1 del plan (odd/tasks/poc.md, L4).
export const COOKIE_SESION = "demo_usuario";

export interface UsuarioSesion {
  id: string;
  nombre: string;
  rol: Rol;
  organizadorId: string;
  organizadorNombre: string;
  equipoId: string | null;
}

export async function usuarioActual(): Promise<UsuarioSesion | null> {
  const id = (await cookies()).get(COOKIE_SESION)?.value;
  if (!id) return null;
  const u = await db.usuario.findUnique({ where: { id }, include: { organizador: true } });
  if (!u || (u.rol !== "ORGANIZADOR" && u.rol !== "CAPITAN")) return null;
  return { id: u.id, nombre: u.nombre, rol: u.rol, organizadorId: u.organizadorId, organizadorNombre: u.organizador.nombre, equipoId: u.equipoId };
}

export class NoAutorizado extends Error {}

/** Exige un usuario con el rol pedido. Cada acción del servidor lo llama primero. */
export async function exigirRol(rol: Rol): Promise<UsuarioSesion> {
  const u = await usuarioActual();
  if (!u || u.rol !== rol) throw new NoAutorizado("Necesitás entrar como " + (rol === "CAPITAN" ? "capitán" : "organizador") + ".");
  if (rol === "CAPITAN" && !u.equipoId) throw new NoAutorizado("Tu usuario no tiene equipo.");
  return u;
}
