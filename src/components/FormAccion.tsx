"use client";
import Alert from "@mui/material/Alert";
import Button, { type ButtonProps } from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { createContext, startTransition, useActionState, useContext, type FormEvent, type ReactNode } from "react";
import type { EstadoAccion } from "@/server/acciones/capitan";

type Accion = (prev: EstadoAccion, form: FormData) => Promise<EstadoAccion>;

type EstadoForm = EstadoAccion & { version: number };

const Pendiente = createContext(false);

/**
 * Formulario conectado a una acción del servidor: muestra el mensaje y los errores que devuelve.
 * Si la acción falla, los campos quedan como estaban para corregirlos (React los vaciaría con `action`);
 * si sale bien, se vuelven a montar con los valores que trae el servidor.
 */
export function FormAccion({ action, children, gap = 2 }: { action: Accion; children: ReactNode; gap?: number }) {
  // Cada envío exitoso suma una versión: la clave de los campos cambia y se vuelven a montar.
  const [estado, enviar, pendiente] = useActionState(async (prev: EstadoForm, datos: FormData): Promise<EstadoForm> => {
    const r = await action(prev, datos);
    return { ...r, version: prev.version + (r.ok ? 1 : 0) };
  }, { ok: true, mensaje: "", version: 0 });
  const alEnviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    startTransition(() => enviar(datos));
  };
  return (
    <form onSubmit={alEnviar}>
      <Pendiente.Provider value={pendiente}>
        <Stack spacing={gap}>
          <Stack key={estado.version} spacing={gap}>{children}</Stack>
          {estado.mensaje && (
            <Alert severity={estado.ok ? "success" : "error"}>
              {estado.mensaje}
              {estado.errores && estado.errores.length > 0 && (
                <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                  {estado.errores.map((e) => <li key={e}>{e}</li>)}
                </ul>
              )}
            </Alert>
          )}
        </Stack>
      </Pendiente.Provider>
    </form>
  );
}

/** Botón de envío que se deshabilita mientras la acción corre. */
export function BotonEnviar({ children, ...props }: ButtonProps) {
  const pendiente = useContext(Pendiente);
  return <Button type="submit" variant="contained" disabled={pendiente} {...props}>{pendiente ? "Enviando…" : children}</Button>;
}
