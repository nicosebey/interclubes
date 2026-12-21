"use client";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";

export interface Opcion {
  value: string;
  label: string;
}

/**
 * Select de MUI para formularios de server actions. Con `multiple`, el formulario recibe los valores
 * separados por coma. Las opciones llegan como datos planos desde el servidor.
 */
export function CampoSelect({ name, label, opciones, defaultValue, multiple = false, vacio, fullWidth = true }: {
  name: string;
  label: string;
  opciones: Opcion[];
  defaultValue?: string | string[];
  multiple?: boolean;
  vacio?: string;
  fullWidth?: boolean;
}) {
  return (
    <TextField name={name} label={label} select size="small" fullWidth={fullWidth}
      defaultValue={defaultValue ?? (multiple ? [] : "")}
      slotProps={{ select: { multiple }, inputLabel: { shrink: true } }}>
      {vacio !== undefined && <MenuItem value=""><em>{vacio}</em></MenuItem>}
      {opciones.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
    </TextField>
  );
}
