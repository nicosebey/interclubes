import Alert from "@mui/material/Alert";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { notFound } from "next/navigation";
import { tablaPosiciones, torneoPorSlug, reglasDe } from "@/server/consultas";
import { ETIQUETA_CRITERIO } from "@/domain/tipos";

export default async function Posiciones({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const torneo = await torneoPorSlug(slug);
  if (!torneo) notFound();
  if (torneo.estado === "INSCRIPCION") {
    return <Alert severity="info">El torneo está en inscripción: la tabla aparece cuando empiecen a jugarse las series.</Alert>;
  }
  const filas = await tablaPosiciones(torneo.id, torneo.formato);
  const criterios = reglasDe(torneo.formato).desempates.map((c) => ETIQUETA_CRITERIO[c]).join(", ");
  return (
    <>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell>
              <TableCell>Equipo</TableCell>
              <TableCell align="right">SJ</TableCell>
              <TableCell align="right">SG</TableCell>
              <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>SE</TableCell>
              <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>SP</TableCell>
              <TableCell align="right">Puntos</TableCell>
              <TableCell align="right" sx={{ display: { xs: "none", md: "table-cell" } }}>Dif. sets</TableCell>
              <TableCell align="right" sx={{ display: { xs: "none", md: "table-cell" } }}>Dif. games</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filas.map((f, i) => (
              <TableRow key={f.equipoId} hover>
                <TableCell>{i + 1}</TableCell>
                <TableCell><Link href={`/torneos/${slug}/equipos/${f.equipoId}`}>{f.equipo?.nombre}</Link></TableCell>
                <TableCell align="right">{f.seriesJugadas}</TableCell>
                <TableCell align="right"><b>{f.seriesGanadas}</b></TableCell>
                <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>{f.seriesEmpatadas}</TableCell>
                <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>{f.seriesPerdidas}</TableCell>
                <TableCell align="right"><b>{f.puntos}</b></TableCell>
                <TableCell align="right" sx={{ display: { xs: "none", md: "table-cell" } }}>{f.setsFavor - f.setsContra}</TableCell>
                <TableCell align="right" sx={{ display: { xs: "none", md: "table-cell" } }}>{f.gamesFavor - f.gamesContra}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
        SJ, SG, SE y SP: series jugadas, ganadas, empatadas y perdidas (solo series terminadas). Los puntos suman todos los partidos confirmados. Desempate: {criterios}.
      </Typography>
    </>
  );
}
