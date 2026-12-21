import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { notFound } from "next/navigation";
import { Filtros } from "@/components/Filtros";
import { fixture, torneoPorSlug } from "@/server/consultas";
import { db } from "@/server/db";

const fechaCorta = new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });

export default async function Fixture({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ fecha?: string; equipo?: string }> }) {
  const { slug } = await params;
  const q = await searchParams;
  const torneo = await torneoPorSlug(slug);
  if (!torneo) notFound();
  const fecha = q.fecha ? Number(q.fecha) : undefined;
  const [series, equipos, numeros] = await Promise.all([
    fixture(torneo.id, torneo.formato, { fecha: Number.isInteger(fecha) ? fecha : undefined, equipoId: q.equipo }),
    db.equipo.findMany({ where: { torneoId: torneo.id, estadoLista: "APROBADA" }, orderBy: { nombre: "asc" } }),
    db.serie.findMany({ where: { torneoId: torneo.id }, distinct: ["numeroFecha"], select: { numeroFecha: true }, orderBy: { numeroFecha: "asc" } }),
  ]);
  const porFecha = new Map<number, typeof series>();
  for (const s of series) porFecha.set(s.numeroFecha, [...(porFecha.get(s.numeroFecha) ?? []), s]);

  return (
    <>
      <Filtros filtros={[
        { nombre: "fecha", etiqueta: "Fecha", opciones: numeros.map((n) => ({ valor: String(n.numeroFecha), etiqueta: `Fecha ${n.numeroFecha}` })) },
        { nombre: "equipo", etiqueta: "Equipo", opciones: equipos.map((e) => ({ valor: e.id, etiqueta: e.nombre })) },
      ]} />
      {series.length === 0 && <Typography color="text.secondary">No hay series para mostrar.</Typography>}
      <Stack spacing={3}>
        {[...porFecha.entries()].map(([n, lista]) => (
          <Box key={n}>
            <Typography variant="h3" gutterBottom>Fecha {n} · {fechaCorta.format(lista[0].fechaInicio)}</Typography>
            <Grid container spacing={2}>
              {lista.map((s) => {
                const r = s.resultado;
                const estado = r.terminada ? "Terminada" : r.confirmados > 0 ? "En curso" : "Programada";
                return (
                  <Grid key={s.id} size={{ xs: 12, md: 4 }}>
                    <Card>
                      <CardActionArea href={`/torneos/${slug}/series/${s.id}`}>
                        <CardContent>
                          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                            <Chip size="small" label={estado} color={r.terminada ? "success" : r.confirmados > 0 ? "warning" : "default"} variant={r.confirmados > 0 ? "filled" : "outlined"} />
                            <Typography variant="caption" color="text.secondary">{r.confirmados}/{r.total} partidos</Typography>
                          </Stack>
                          {[{ e: s.equipoLocal, p: r.puntosLocal, gano: r.ganador === "LOCAL" }, { e: s.equipoVisitante, p: r.puntosVisitante, gano: r.ganador === "VISITANTE" }].map(({ e, p, gano }) => (
                            <Stack key={e.id} direction="row" sx={{ justifyContent: "space-between" }}>
                              <Typography sx={{ fontWeight: gano ? 700 : 400 }}>{e.nombre}</Typography>
                              <Typography sx={{ fontWeight: gano ? 700 : 400 }}>{r.confirmados > 0 ? p : "–"}</Typography>
                            </Stack>
                          ))}
                          <LinearProgress variant="determinate" value={(r.confirmados / Math.max(r.total, 1)) * 100} sx={{ mt: 1.5, height: 4, borderRadius: 2 }} />
                        </CardContent>
                      </CardActionArea>
                    </Card>
                  </Grid>
                );
              })}
            </Grid>
          </Box>
        ))}
      </Stack>
    </>
  );
}
