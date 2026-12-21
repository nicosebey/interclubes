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
import { SelectorJugadores, type LugarPartido, type OpcionJugador } from "@/components/SelectorJugadores";
import { parseLista } from "@/domain/tipos";
import { cargarResultado } from "@/server/acciones/capitan";
import { partidoParaCapitan } from "@/server/panel";
import { usuarioActual } from "@/server/sesion";

export default async function CargarPartido({ params }: { params: Promise<{ partidoId: string }> }) {
  const u = await usuarioActual();
  if (!u || u.rol !== "CAPITAN" || !u.equipoId) redirect("/demo");
  const { partidoId } = await params;
  const p = await partidoParaCapitan(partidoId, u.equipoId);
  if (!p) notFound();
  const { serie } = p;
  const formato = serie.torneo.formato;
  const lugares: LugarPartido[] = p.tipoPartido.lugares.map((l) => ({ id: l.id, genero: l.genero, etiqueta: parseLista(l.categorias).join(", ") }));
  const opciones = (e: typeof serie.equipoLocal): OpcionJugador[] => e.inscripciones.map((x) => ({
    inscripcionId: x.id, nombre: `${x.jugador.apellido}, ${x.jugador.nombre}`, genero: x.jugador.genero, categoria: x.categoria.nombre,
  }));
  const ejemplo = formato.setsParaGanar === 2 ? (formato.superTiebreakDecisivo ? "6-3 4-6 10-7" : "6-3 4-6 6-4") : "6-3 6-4 6-2";

  return (
    <Stack spacing={3}>
      <Box>
        <Button href="/capitan" size="small">← Volver a mi equipo</Button>
        <Typography variant="overline" color="text.secondary" sx={{ display: "block" }}>
          Fecha {serie.numeroFecha} · {p.dia === "SABADO" ? "Sábado" : "Domingo"} {p.hora}
        </Typography>
        <Typography variant="h1">{p.tipoPartido.nombre}</Typography>
        <Typography color="text.secondary">{serie.equipoLocal.nombre} vs {serie.equipoVisitante.nombre}</Typography>
      </Box>

      {p.estado !== "PROGRAMADO" ? (
        <Alert severity="info">Este partido ya tiene un resultado cargado ({p.sets}).</Alert>
      ) : (
        <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
          <FormAccion action={cargarResultado}>
            <input type="hidden" name="partidoId" value={p.id} />
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}><SelectorJugadores nombre="local" equipo={serie.equipoLocal.nombre} jugadores={opciones(serie.equipoLocal)} lugares={lugares} /></Grid>
              <Grid size={{ xs: 12, md: 6 }}><SelectorJugadores nombre="visitante" equipo={serie.equipoVisitante.nombre} jugadores={opciones(serie.equipoVisitante)} lugares={lugares} /></Grid>
            </Grid>
            <TextField name="sets" label="Resultado (games del local primero)" placeholder={ejemplo} helperText={`Sets separados por espacio, por ejemplo ${ejemplo}.${formato.superTiebreakDecisivo ? " El tercero es súper tie-break." : ""}`} sx={{ maxWidth: 420 }} />
            <Alert severity="info" variant="outlined">
              Al cargarlo queda pendiente hasta que confirme el capitán rival. Se valida que cada jugador esté en la lista, su categoría pueda jugar este partido y no supere los partidos por serie.
            </Alert>
            <Box><BotonEnviar>Cargar resultado</BotonEnviar></Box>
          </FormAccion>
        </Paper>
      )}
    </Stack>
  );
}
