import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { notFound } from "next/navigation";
import { formatoDetalle, reglasDe, torneoPorSlug } from "@/server/consultas";
import { ETIQUETA_CRITERIO, parseLista } from "@/domain/tipos";

export default async function Formato({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const torneo = await torneoPorSlug(slug);
  if (!torneo) notFound();
  const f = await formatoDetalle(torneo.formatoId);
  if (!f) notFound();
  const reglas = reglasDe(f);
  const nombreCat = new Map(f.categorias.map((c) => [c.codigo, c.nombre]));
  const reglasTexto = [
    `Partido ganado: ${f.puntosVictoria} puntos${f.bonusPorSerie > 0 ? `; partido bonus: ${f.puntosVictoriaBonus} (${f.bonusPorSerie} por serie)` : ""}. Perdido: ${f.puntosDerrota}.`,
    f.cierreSeriePuntos === null ? "Las series se juegan completas." : `La serie termina cuando un equipo llega a ${f.cierreSeriePuntos} puntos.`,
    `Desempates, en orden: ${reglas.desempates.map((c) => ETIQUETA_CRITERIO[c]).join(", ")}.`,
    `Un jugador puede jugar hasta ${f.maxSubidaCategorias} categoría por encima de la suya.`,
    `Partidos al mejor de ${f.setsParaGanar * 2 - 1} sets${f.superTiebreakDecisivo ? ", el decisivo como súper tie-break a 10" : ""}.`,
    `Un resultado cargado se confirma solo a las ${f.horasAutoconfirmacion} horas si el rival no lo objeta.`,
  ];
  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h3">Formato «{f.nombre}»</Typography>
        <Typography color="text.secondary" gutterBottom>{f.descripcion}</Typography>
        <ul style={{ margin: 0, paddingLeft: 20 }}>{reglasTexto.map((r) => <li key={r}><Typography variant="body2">{r}</Typography></li>)}</ul>
      </Paper>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h3" gutterBottom>Categorías</Typography>
            <Table size="small">
              <TableHead><TableRow><TableCell>Categoría</TableCell><TableCell align="right">Jugadores</TableCell><TableCell align="right">Máx. partidos por serie</TableCell></TableRow></TableHead>
              <TableBody>
                {f.categorias.map((c) => (
                  <TableRow key={c.id}><TableCell>{c.nombre}</TableCell><TableCell align="right">{c.minJugadores} a {c.maxJugadores}</TableCell><TableCell align="right">{c.maxPartidosSerie}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h3" gutterBottom>Partidos de cada serie ({f.plantilla.length})</Typography>
            <Table size="small">
              <TableHead><TableRow><TableCell>#</TableCell><TableCell>Día y hora</TableCell><TableCell>Partido</TableCell><TableCell>Quiénes pueden jugarlo</TableCell></TableRow></TableHead>
              <TableBody>
                {f.plantilla.map((p) => {
                  const tipo = f.tiposPartido.find((t) => t.id === p.tipoPartidoId);
                  return (
                    <TableRow key={p.id}>
                      <TableCell>{p.orden}</TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{p.dia === "SABADO" ? "Sáb" : "Dom"} {p.hora}</TableCell>
                      <TableCell>{p.tipoPartido.nombre}</TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap" }}>
                          {tipo?.lugares.map((l) => <Chip key={l.id} size="small" variant="outlined" label={parseLista(l.categorias).map((c) => nombreCat.get(c) ?? c).join(" o ")} />)}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Paper>
        </Grid>
      </Grid>
    </Stack>
  );
}
