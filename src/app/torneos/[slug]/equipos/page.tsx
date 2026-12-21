import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import Typography from "@mui/material/Typography";
import { notFound } from "next/navigation";
import { torneoPorSlug } from "@/server/consultas";
import { db } from "@/server/db";

export default async function Equipos({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const torneo = await torneoPorSlug(slug);
  if (!torneo) notFound();
  // Solo equipos habilitados: una lista sin aprobar no se publica (S6).
  const equipos = await db.equipo.findMany({
    where: { torneoId: torneo.id, estadoLista: "APROBADA" },
    include: { _count: { select: { inscripciones: true } } },
    orderBy: { nombre: "asc" },
  });
  if (equipos.length === 0) return <Typography color="text.secondary">Todavía no hay equipos con la lista de buena fe aprobada.</Typography>;
  return (
    <Grid container spacing={2}>
      {equipos.map((e) => (
        <Grid key={e.id} size={{ xs: 12, sm: 6, md: 4 }}>
          <Card>
            <CardActionArea href={`/torneos/${slug}/equipos/${e.id}`}>
              <CardContent>
                <Typography variant="overline" color="text.secondary">{e.sigla}</Typography>
                <Typography variant="h3">{e.nombre}</Typography>
                <Typography variant="body2" color="text.secondary">{e.club} · {e._count.inscripciones} jugadores</Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}
