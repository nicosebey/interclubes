import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Link from "next/link";
import { notFound } from "next/navigation";
import { jugadorDetalle, puntuable, torneoPorSlug } from "@/server/consultas";
import { estadoEfectivo } from "@/domain/puntuacion";

export default async function Jugador({ params }: { params: Promise<{ slug: string; inscripcionId: string }> }) {
  const { slug, inscripcionId } = await params;
  const torneo = await torneoPorSlug(slug);
  if (!torneo) notFound();
  // Solo este torneo: lo que el jugador juegue para otro organizador no aparece (S8).
  const ins = await jugadorDetalle(torneo.id, inscripcionId);
  if (!ins || ins.equipo.estadoLista !== "APROBADA") notFound();
  const ahora = new Date();
  const partidos = ins.partidos
    .filter((pj) => estadoEfectivo(puntuable(pj.partido), torneo.formato.horasAutoconfirmacion, ahora) === "CONFIRMADO")
    .sort((a, b) => a.partido.serie.numeroFecha - b.partido.serie.numeroFecha || a.partido.orden - b.partido.orden);
  const ganados = partidos.filter((pj) => pj.partido.ganador === pj.lado).length;
  const kpis = [
    { etiqueta: "Jugados", valor: partidos.length },
    { etiqueta: "Ganados", valor: ganados },
    { etiqueta: "Perdidos", valor: partidos.length - ganados },
    { etiqueta: "% victorias", valor: partidos.length ? `${Math.round((ganados / partidos.length) * 100)}%` : "–" },
  ];
  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="overline" color="text.secondary">{ins.categoria.nombre} · <Link href={`/torneos/${slug}/equipos/${ins.equipoId}`}>{ins.equipo.nombre}</Link></Typography>
        <Typography variant="h2">{ins.jugador.nombre} {ins.jugador.apellido}</Typography>
      </div>
      <Grid container spacing={2}>
        {kpis.map((k) => (
          <Grid key={k.etiqueta} size={{ xs: 6, sm: 3 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="caption" color="text.secondary">{k.etiqueta}</Typography>
              <Typography variant="h2">{k.valor}</Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow><TableCell>Fecha</TableCell><TableCell>Partido</TableCell><TableCell>Compañero</TableCell><TableCell>Rival</TableCell><TableCell>Score</TableCell><TableCell>Resultado</TableCell></TableRow>
          </TableHead>
          <TableBody>
            {partidos.map((pj) => {
              const p = pj.partido;
              const rivalEquipo = pj.lado === "LOCAL" ? p.serie.equipoVisitante : p.serie.equipoLocal;
              const companero = p.jugadores.filter((j) => j.lado === pj.lado && j.inscripcionId !== ins.id).map((j) => `${j.inscripcion.jugador.nombre.charAt(0)}. ${j.inscripcion.jugador.apellido}`).join(", ");
              const rivales = p.jugadores.filter((j) => j.lado !== pj.lado).map((j) => `${j.inscripcion.jugador.nombre.charAt(0)}. ${j.inscripcion.jugador.apellido}`).join(" / ");
              const gano = p.ganador === pj.lado;
              return (
                <TableRow key={p.id}>
                  <TableCell><Link href={`/torneos/${slug}/series/${p.serieId}`}>F{p.serie.numeroFecha}</Link></TableCell>
                  <TableCell>{p.tipoPartido.nombre}</TableCell>
                  <TableCell>{companero || "–"}</TableCell>
                  <TableCell>{rivalEquipo.sigla} · {rivales}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{p.sets}</TableCell>
                  <TableCell sx={{ color: gano ? "success.main" : "error.main", fontWeight: 600 }}>{gano ? "Victoria" : "Derrota"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}
