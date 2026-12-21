"use client";
import Alert from "@mui/material/Alert";
import Button, { type ButtonProps } from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { EstadoAccion } from "@/server/acciones/capitan";

type Accion = (prev: EstadoAccion, form: FormData) => Promise<EstadoAccion>;

/** Formulario conectado a una acción del servidor: muestra el mensaje y los errores que devuelve. */
export function FormAccion({ action, children, gap = 2 }: { action: Accion; children: ReactNode; gap?: number }) {
  const [estado, enviar] = useActionState(action, { ok: true, mensaje: "" });
  return (
    <form action={enviar}>
      <Stack spacing={gap}>
        {children}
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
    </form>
  );
}

/** Botón de envío que se deshabilita mientras la acción corre. */
export function BotonEnviar({ children, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="contained" disabled={pending} {...props}>{pending ? "Enviando…" : children}</Button>;
}
