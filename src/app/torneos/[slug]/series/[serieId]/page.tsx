import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChipPartido } from "@/components/ChipEstado";
import { puntuable, reglasDe, serieDetalle, torneoPorSlug } from "@/server/consultas";
import { estadoEfectivo, resultadoSerie } from "@/domain/puntuacion";

export default async function Serie({ params }: { params: Promise<{ slug: string; serieId: string }> }) {
  const { slug, serieId } = await params;
  const torneo = await torneoPorSlug(slug);
  if (!torneo) notFound();
  const serie = await serieDetalle(torneo.id, serieId);
  if (!serie) notFound();
  const reglas = reglasDe(serie.torneo.formato);
  const ahora = new Date();
  const r = resultadoSerie(serie.partidos.map(puntuable), reglas, ahora);
  const nombres = (p: (typeof serie.partidos)[number], lado: string) =>
    p.jugadores.filter((j) => j.lado === lado).map((j) => (
      <Link key={j.inscripcionId} href={`/torneos/${slug}/jugadores/${j.inscripcionId}`} style={{ display: "block" }}>
        {j.inscripcion.jugador.nombre.charAt(0)}. {j.inscripcion.jugador.apellido}
      </Link>
    ));

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="overline" color="text.secondary">Fecha {serie.numeroFecha} · {r.terminada ? "serie terminada" : `${r.confirmados} de ${r.total} partidos confirmados`}</Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
          <Typography variant="h2"><Link href={`/torneos/${slug}/equipos/${serie.equipoLocalId}`}>{serie.equipoLocal.nombre}</Link></Typography>
          <Typography variant="h1" sx={{ fontVariantNumeric: "tabular-nums" }}>{r.puntosLocal} – {r.puntosVisitante}</Typography>
          <Typography variant="h2"><Link href={`/torneos/${slug}/equipos/${serie.equipoVisitanteId}`}>{serie.equipoVisitante.nombre}</Link></Typography>
        </Stack>
        {reglas.cierreSeriePuntos !== null && <Typography variant="body2" color="text.secondary">La serie termina cuando un equipo llega a {reglas.cierreSeriePuntos} puntos.</Typography>}
      </Paper>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Día y hora</TableCell>
              <TableCell>Partido</TableCell>
              <TableCell>{serie.equipoLocal.sigla}</TableCell>
              <TableCell>{serie.equipoVisitante.sigla}</TableCell>
              <TableCell>Resultado</TableCell>
              <TableCell>Estado</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {serie.partidos.map((p) => {
              const estado = estadoEfectivo(puntuable(p), reglas.horasAutoconfirmacion, ahora);
              const ganador = estado === "CONFIRMADO" ? (p.ganador === "LOCAL" ? serie.equipoLocal.sigla : serie.equipoVisitante.sigla) : null;
              return (
                <TableRow key={p.id}>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{p.dia === "SABADO" ? "Sáb" : "Dom"} {p.hora}</TableCell>
                  <TableCell>
                    <Box>{p.tipoPartido.nombre}</Box>
                    {p.esBonus && <Chip size="small" color="secondary" label={`Bonus x${reglas.puntosVictoriaBonus / reglas.puntosVictoria}`} sx={{ mt: 0.5 }} />}
                  </TableCell>
                  <TableCell sx={{ fontWeight: p.ganador === "LOCAL" && ganador ? 700 : 400 }}>{nombres(p, "LOCAL")}</TableCell>
                  <TableCell sx={{ fontWeight: p.ganador === "VISITANTE" && ganador ? 700 : 400 }}>{nombres(p, "VISITANTE")}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{p.sets ?? "–"}{ganador && <Typography variant="caption" sx={{ display: "block" }} color="text.secondary">Gana {ganador}</Typography>}</TableCell>
                  <TableCell><ChipPartido estado={estado} /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Stack>
  );
}
