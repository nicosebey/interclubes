"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "../db";
import { COOKIE_SESION } from "../sesion";

/** Selector de usuario de la demo. No es un login: lo reemplaza el acceso por link en la etapa 1. */
export async function entrarComo(form: FormData): Promise<void> {
  const id = String(form.get("usuarioId") ?? "");
  const u = await db.usuario.findUnique({ where: { id } });
  if (!u) redirect("/demo");
  (await cookies()).set(COOKIE_SESION, u.id, { httpOnly: true, sameSite: "lax", path: "/" });
  redirect(u.rol === "ORGANIZADOR" ? "/organizador" : "/capitan");
}

export async function salir(): Promise<void> {
  (await cookies()).delete(COOKIE_SESION);
  redirect("/");
}
