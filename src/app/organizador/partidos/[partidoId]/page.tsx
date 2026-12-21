import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { notFound, redirect } from "next/navigation";
import { BotonEnviar, FormAccion } from "@/components/FormAccion";
import { ChipPartido } from "@/components/ChipEstado";
import type { EstadoPartido } from "@/domain/tipos";
import { resolverObjecion } from "@/server/acciones/organizador";
import { partidoParaOrganizador } from "@/server/panel";
import { usuarioActual } from "@/server/sesion";

export default async function ResolverObjecion({ params }: { params: Promise<{ partidoId: string }> }) {
  const u = await usuarioActual();
  if (!u || u.rol !== "ORGANIZADOR") redirect("/demo");
  const { partidoId } = await params;
  const p = await partidoParaOrganizador(partidoId, u.organizadorId);
  if (!p) notFound();
  const { serie } = p;
  const lado = (l: string) => p.jugadores.filter((j) => j.lado === l).map((j) => `${j.inscripcion.jugador.nombre} ${j.inscripcion.jugador.apellido} (${j.inscripcion.categoria.codigo})`).join(" / ");

  return (
    <Stack spacing={3}>
      <Box>
        <Button href="/organizador" size="small">← Volver al panel</Button>
        <Typography variant="overline" color="text.secondary" sx={{ display: "block" }}>{serie.torneo.nombre} · fecha {serie.numeroFecha}</Typography>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Typography variant="h1">{p.tipoPartido.nombre}</Typography>
          <ChipPartido estado={p.estado as EstadoPartido} />
        </Stack>
      </Box>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography><b>{serie.equipoLocal.nombre}:</b> {lado("LOCAL") || "–"}</Typography>
        <Typography><b>{serie.equipoVisitante.nombre}:</b> {lado("VISITANTE") || "–"}</Typography>
        <Typography sx={{ mt: 1 }}>Resultado cargado por {p.cargadoPor?.nombre ?? "–"}: <b>{p.sets}</b> (gana {p.ganador === "LOCAL" ? serie.equipoLocal.nombre : serie.equipoVisitante.nombre})</Typography>
        {p.motivoObjecion && <Alert severity="error" sx={{ mt: 2 }}>Objeción del rival: {p.motivoObjecion}</Alert>}
      </Paper>

      {p.estado === "OBJETADO" ? (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
              <Typography variant="h3" gutterBottom>Confirmar como está</Typography>
              <FormAccion action={resolverObjecion}>
                <input type="hidden" name="partidoId" value={p.id} />
                <input type="hidden" name="decision" value="CONFIRMAR" />
                <Box><BotonEnviar color="success">Confirmar {p.sets}</BotonEnviar></Box>
              </FormAccion>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
              <Typography variant="h3" gutterBottom>Corregir el resultado</Typography>
              <FormAccion action={resolverObjecion}>
                <input type="hidden" name="partidoId" value={p.id} />
                <input type="hidden" name="decision" value="CORREGIR" />
                <TextField name="sets" size="small" label="Resultado correcto (local primero)" placeholder="6-3 4-6 10-8" fullWidth />
                <Box><BotonEnviar>Corregir y confirmar</BotonEnviar></Box>
              </FormAccion>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
              <Typography variant="h3" gutterBottom>Anular</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>El partido vuelve a programado y los capitanes lo cargan de nuevo.</Typography>
              <FormAccion action={resolverObjecion}>
                <input type="hidden" name="partidoId" value={p.id} />
                <input type="hidden" name="decision" value="ANULAR" />
                <Box><BotonEnviar color="error" variant="outlined">Anular resultado</BotonEnviar></Box>
              </FormAccion>
            </Paper>
          </Grid>
        </Grid>
      ) : (
        <Alert severity="info">Este partido no tiene una objeción abierta.</Alert>
      )}
    </Stack>
  );
}
