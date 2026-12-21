import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CampoSelect } from "@/components/CampoSelect";
import { BotonEnviar, FormAccion } from "@/components/FormAccion";
import { crearTorneo } from "@/server/acciones/torneos";
import { formatosDelOrganizador } from "@/server/panel";
import { usuarioActual } from "@/server/sesion";

export default async function NuevoTorneo() {
  const u = await usuarioActual();
  if (!u || u.rol !== "ORGANIZADOR") redirect("/demo");
  const formatos = await formatosDelOrganizador(u.organizadorId);
  return (
    <Stack spacing={3} sx={{ maxWidth: 640 }}>
      <Box>
        <Button href="/organizador" size="small">← Volver al panel</Button>
        <Typography variant="h1">Nuevo torneo</Typography>
        <Typography color="text.secondary">El torneo arranca en inscripción: después sumás los equipos con sus capitanes, validás las listas y generás el fixture.</Typography>
      </Box>
      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <FormAccion action={crearTorneo}>
          <TextField name="nombre" label="Nombre" size="small" placeholder="Interclubes Verano 2027" />
          <TextField name="temporada" label="Temporada" size="small" placeholder="2027" />
          <CampoSelect name="formatoId" label="Formato" defaultValue={formatos[0]?.id ?? ""} opciones={formatos.map((f) => ({ value: f.id, label: f.nombre }))} />
          <Typography variant="body2">¿Necesitás otras reglas? <Link href="/organizador/formatos">Creá o ajustá un formato</Link> y volvé.</Typography>
          <Box><BotonEnviar>Crear torneo</BotonEnviar></Box>
        </FormAccion>
      </Paper>
    </Stack>
  );
}
