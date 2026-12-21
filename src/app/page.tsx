import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { listarTorneos } from "@/server/consultas";

const ESTADO: Record<string, string> = { INSCRIPCION: "Inscripción abierta", EN_JUEGO: "En juego", TERMINADO: "Terminado" };

export default async function Inicio() {
  const torneos = await listarTorneos();
  const porOrganizador = new Map<string, typeof torneos>();
  for (const t of torneos) porOrganizador.set(t.organizador.nombre, [...(porOrganizador.get(t.organizador.nombre) ?? []), t]);

  return (
    <Stack spacing={4}>
      <Box>
        <Typography variant="h1" gutterBottom>Torneos interclubes de tenis</Typography>
        <Typography color="text.secondary">Fixture, posiciones, resultados y estadísticas de cada torneo, actualizados con cada partido confirmado.</Typography>
      </Box>
      {[...porOrganizador.entries()].map(([organizador, lista]) => (
        <Box key={organizador}>
          <Typography variant="h2" gutterBottom>{organizador}</Typography>
          <Grid container spacing={2}>
            {lista.map((t) => (
              <Grid key={t.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <Card sx={{ height: "100%" }}>
                  <CardActionArea href={`/torneos/${t.slug}`} sx={{ height: "100%" }}>
                    <CardContent>
                      <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                        <Chip size="small" color={t.estado === "EN_JUEGO" ? "success" : "default"} label={ESTADO[t.estado] ?? t.estado} />
                      </Stack>
                      <Typography variant="h3">{t.nombre}</Typography>
                      <Typography variant="body2" color="text.secondary">{t.organizador.ciudad} · {t._count.equipos} equipos · formato {t.formato.nombre}</Typography>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      ))}
    </Stack>
  );
}
