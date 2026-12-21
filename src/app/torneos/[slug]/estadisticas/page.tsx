import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Filtros } from "@/components/Filtros";
import { estadisticasJugadores, torneoPorSlug } from "@/server/consultas";
import { db } from "@/server/db";

export default async function Estadisticas({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ equipo?: string; categoria?: string }> }) {
  const { slug } = await params;
  const q = await searchParams;
  const torneo = await torneoPorSlug(slug);
  if (!torneo) notFound();
  const [todas, equipos, categorias] = await Promise.all([
    estadisticasJugadores(torneo.id, torneo.formato),
    db.equipo.findMany({ where: { torneoId: torneo.id, estadoLista: "APROBADA" }, orderBy: { nombre: "asc" } }),
    db.categoria.findMany({ where: { formatoId: torneo.formatoId }, orderBy: [{ genero: "asc" }, { nivel: "asc" }] }),
  ]);
  const habilitados = new Set(equipos.map((e) => e.id));
  const filas = todas.filter((f) => habilitados.has(f.equipoId) && (!q.equipo || f.equipoId === q.equipo) && (!q.categoria || f.categoria === q.categoria));
  const masJugados = [...filas].sort((a, b) => b.jugados - a.jugados || b.ganados - a.ganados).slice(0, 15);
  const minimo = 3;
  const efectividad = filas.filter((f) => f.jugados >= minimo).sort((a, b) => b.ganados / b.jugados - a.ganados / a.jugados || b.jugados - a.jugados).slice(0, 15);

  const tabla = (titulo: string, lista: typeof filas, valor: (f: (typeof filas)[number]) => string) => (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="h3" gutterBottom>{titulo}</Typography>
      <Table size="small">
        <TableHead><TableRow><TableCell>#</TableCell><TableCell>Jugador</TableCell><TableCell>Equipo</TableCell><TableCell align="right">{titulo.startsWith("%") ? "%" : "PJ"}</TableCell></TableRow></TableHead>
        <TableBody>
          {lista.map((f, i) => (
            <TableRow key={f.inscripcionId}>
              <TableCell>{i + 1}</TableCell>
              <TableCell><Link href={`/torneos/${slug}/jugadores/${f.inscripcionId}`}>{f.nombre}</Link><Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{f.categoria}</Typography></TableCell>
              <TableCell>{f.equipo}</TableCell>
              <TableCell align="right"><b>{valor(f)}</b></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );

  return (
    <>
      <Filtros filtros={[
        { nombre: "equipo", etiqueta: "Equipo", opciones: equipos.map((e) => ({ valor: e.id, etiqueta: e.nombre })) },
        { nombre: "categoria", etiqueta: "Categoría", opciones: categorias.map((c) => ({ valor: c.nombre, etiqueta: c.nombre })) },
      ]} />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>{tabla("Partidos jugados", masJugados, (f) => String(f.jugados))}</Grid>
        <Grid size={{ xs: 12, md: 6 }}>{tabla(`% de victorias (${minimo} PJ o más)`, efectividad, (f) => `${Math.round((f.ganados / f.jugados) * 100)}%`)}</Grid>
      </Grid>
    </>
  );
}
