import Chip from "@mui/material/Chip";
import { ETIQUETA_ESTADO_LISTA, ETIQUETA_ESTADO_PARTIDO, type EstadoLista, type EstadoPartido } from "@/domain/tipos";

const COLOR_PARTIDO: Record<EstadoPartido, "default" | "success" | "warning" | "error"> = {
  PROGRAMADO: "default", PENDIENTE_CONFIRMACION: "warning", CONFIRMADO: "success", OBJETADO: "error",
};
const COLOR_LISTA: Record<EstadoLista, "default" | "success" | "warning" | "error" | "info"> = {
  BORRADOR: "default", ENVIADA: "info", APROBADA: "success", OBSERVADA: "warning",
};

export function ChipPartido({ estado }: { estado: EstadoPartido }) {
  return <Chip size="small" color={COLOR_PARTIDO[estado]} label={ETIQUETA_ESTADO_PARTIDO[estado]} variant={estado === "PROGRAMADO" ? "outlined" : "filled"} />;
}

export function ChipLista({ estado }: { estado: EstadoLista }) {
  return <Chip size="small" color={COLOR_LISTA[estado]} label={ETIQUETA_ESTADO_LISTA[estado]} />;
}
