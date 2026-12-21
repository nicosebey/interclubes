import { z } from "zod";
import { NoAutorizado } from "../sesion";
import type { EstadoAccion } from "./capitan";

export const NO_ENCONTRADO = "No encontrado.";

/** Errores esperables como mensaje para el usuario; cualquier otro sigue de largo. */
export function fallo(e: unknown): EstadoAccion {
  if (e instanceof NoAutorizado) return { ok: false, mensaje: e.message };
  if (e instanceof z.ZodError) return { ok: false, mensaje: "Revisá los datos del formulario.", errores: e.issues.map((i) => i.message) };
  throw e;
}

/** Número entero de un campo de formulario, con mensaje en castellano. */
export const entero = (campo: string, min = 0) =>
  z.coerce.number({ message: `${campo}: tiene que ser un número.` }).int(`${campo}: tiene que ser un número entero.`).min(min, `${campo}: mínimo ${min}.`);
