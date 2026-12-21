"use client";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export interface Filtro {
  nombre: string;
  etiqueta: string;
  opciones: { valor: string; etiqueta: string }[];
}

/** Filtros por URL (?fecha=2&equipo=…), pensados para escritorio; en celular se apilan (S11). */
export function Filtros({ filtros }: { filtros: Filtro[] }) {
  const router = useRouter();
  const ruta = usePathname();
  const params = useSearchParams();
  const cambiar = (nombre: string, valor: string) => {
    const nuevos = new URLSearchParams(params.toString());
    if (valor) nuevos.set(nombre, valor);
    else nuevos.delete(nombre);
    const q = nuevos.toString();
    router.push(q ? `${ruta}?${q}` : ruta);
  };
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 2 }}>
      {filtros.map((f) => (
        <TextField
          key={f.nombre}
          select
          size="small"
          label={f.etiqueta}
          value={params.get(f.nombre) ?? ""}
          onChange={(e) => cambiar(f.nombre, e.target.value)}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="">Todos</MenuItem>
          {f.opciones.map((o) => <MenuItem key={o.valor} value={o.valor}>{o.etiqueta}</MenuItem>)}
        </TextField>
      ))}
    </Stack>
  );
}
