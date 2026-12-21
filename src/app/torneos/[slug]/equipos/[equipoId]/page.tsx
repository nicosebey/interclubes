import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { notFound } from "next/navigation";
import { equipoDetalle, fixture, torneoPorSlug } from "@/server/consultas";

export default async function Equipo({ params }: { params: Promise<{ slug: string; equipoId: string }> }) {
  const { slug, equipoId } = await params;
  const torneo = await torneoPorSlug(slug);
  if (!torneo) notFound();
  const equipo = await equipoDetalle(torneo.id, equipoId);
  if (!equipo || equipo.estadoLista !== "APROBADA") notFound();
  const series = await fixture(torneo.id, torneo.formato, { equipoId });
  const porCategoria = new Map<string, typeof equipo.inscripciones>();
  for (const i of equipo.inscripciones) porCategoria.set(i.categoria.nombre, [...(porCategoria.get(i.categoria.nombre) ?? []), i]);

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="overline" color="text.secondary">{equipo.club}</Typography>
        <Typography variant="h2">{equipo.nombre}</Typography>
      </div>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Typography variant="h3" gutterBottom>Lista de buena fe</Typography>
          <Grid container spacing={2}>
            {[...porCategoria.entries()].map(([cat, lista]) => (
              <Grid key={cat} size={{ xs: 12, sm: 6 }}>
                <Paper variant="outlined" sx={{ p: 1.5 }}>
                  <Typography variant="subtitle2">{cat}</Typography>
                  <List dense disablePadding>
                    {lista.map((i) => (
                      <ListItem key={i.id} disableGutters secondaryAction={i.rol !== "JUGADOR" ? <Chip size="small" label={i.rol === "CAPITAN" ? "Capitán" : "Subcapitán"} /> : undefined}>
                        <ListItemText primary={<Link href={`/torneos/${slug}/jugadores/${i.id}`}>{i.jugador.nombre} {i.jugador.apellido}</Link>} />
                      </ListItem>
                    ))}
                  </List>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Typography variant="h3" gutterBottom>Series</Typography>
          <Paper variant="outlined">
            <List dense>
              {series.map((s) => {
                const local = s.equipoLocalId === equipoId;
                const rival = local ? s.equipoVisitante : s.equipoLocal;
                const propios = local ? s.resultado.puntosLocal : s.resultado.puntosVisitante;
                const ajenos = local ? s.resultado.puntosVisitante : s.resultado.puntosLocal;
                return (
                  <ListItemButton key={s.id} href={`/torneos/${slug}/series/${s.id}`} sx={{ color: "inherit" }}>
                    <ListItemText primary={`Fecha ${s.numeroFecha} · ${local ? "vs" : "en"} ${rival.nombre}`} secondary={s.resultado.confirmados > 0 ? `${propios} – ${ajenos}${s.resultado.terminada ? "" : " (en curso)"}` : "Programada"} />
                  </ListItemButton>
                );
              })}
            </List>
          </Paper>
        </Grid>
      </Grid>
    </Stack>
  );
}
