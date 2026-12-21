"use client";
import ListSubheader from "@mui/material/ListSubheader";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

export interface OpcionJugador {
  inscripcionId: string;
  nombre: string;
  genero: string;
  categoria: string;
}

export interface LugarPartido {
  id: string;
  genero: string;
  etiqueta: string;
}

/** Un selector por lugar del partido, con los jugadores del equipo agrupados por categoría. */
export function SelectorJugadores({ nombre, equipo, jugadores, lugares }: {
  nombre: "local" | "visitante";
  equipo: string;
  jugadores: OpcionJugador[];
  lugares: LugarPartido[];
}) {
  return (
    <Stack spacing={1.5}>
      <Typography variant="h3">{equipo}</Typography>
      {lugares.map((l, i) => {
        const candidatos = jugadores.filter((x) => x.genero === l.genero);
        const opciones = candidatos.flatMap((x, idx) => {
          const titulo = idx === 0 || candidatos[idx - 1].categoria !== x.categoria
            ? [<ListSubheader key={`h-${x.categoria}`}>{x.categoria}</ListSubheader>]
            : [];
          return [...titulo, <MenuItem key={x.inscripcionId} value={x.inscripcionId}>{x.nombre}</MenuItem>];
        });
        return (
          <TextField key={l.id} name={nombre} select size="small" defaultValue="" fullWidth label={`Jugador ${i + 1} · ${l.etiqueta}`}>
            <MenuItem value=""><em>Elegí</em></MenuItem>
            {opciones}
          </TextField>
        );
      })}
    </Stack>
  );
}
