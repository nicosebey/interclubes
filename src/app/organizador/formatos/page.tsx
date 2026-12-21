import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";
import { CampoSelect } from "@/components/CampoSelect";
import { BotonEnviar, FormAccion } from "@/components/FormAccion";
import { crearFormato } from "@/server/acciones/formatos";
import { formatosDelOrganizador } from "@/server/panel";
import { usuarioActual } from "@/server/sesion";

export default async function Formatos() {
  const u = await usuarioActual();
  if (!u || u.rol !== "ORGANIZADOR") redirect("/demo");
  const formatos = await formatosDelOrganizador(u.organizadorId);

  return (
    <Stack spacing={3}>
      <Box>
        <Button href="/organizador" size="small">← Volver al panel</Button>
        <Typography variant="h1">Formatos</Typography>
        <Typography color="text.secondary">Las reglas de cada torneo: categorías, partidos de la serie, puntuación y desempates. Se reutilizan entre ediciones.</Typography>
      </Box>

      <Grid container spacing={2}>
        {formatos.map((f) => {
          const enUso = f.torneos.some((t) => t.estado !== "INSCRIPCION");
          return (
            <Grid key={f.id} size={{ xs: 12, md: 6 }}>
              <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                  <Typography variant="h3">{f.nombre}</Typography>
                  {enUso && <Chip size="small" label="En uso, fijo" />}
                </Stack>
                <Typography variant="body2" color="text.secondary">{f.descripcion || "Sin descripción."}</Typography>
                <Typography variant="body2" sx={{ my: 1 }}>{f._count.categorias} categorías · {f._count.plantilla} partidos por serie · {f.torneos.length} torneos</Typography>
                <Button size="small" variant="outlined" href={`/organizador/formatos/${f.id}`}>{enUso ? "Ver" : "Editar"}</Button>
              </Paper>
            </Grid>
          );
        })}
      </Grid>

      <Paper variant="outlined" sx={{ p: 2, maxWidth: 640 }}>
        <Typography variant="h2" gutterBottom>Nuevo formato</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Lo más rápido es copiar uno existente y ajustarlo.</Typography>
        <FormAccion action={crearFormato}>
          <TextField name="nombre" label="Nombre" size="small" placeholder="Interclubes 2028" />
          <CampoSelect name="base" label="Arrancar desde" defaultValue={formatos[0]?.id ?? "VACIO"}
            opciones={[...formatos.map((f) => ({ value: f.id, label: `Copia de ${f.nombre}` })), { value: "VACIO", label: "Formato vacío" }]} />
          <Box><BotonEnviar>Crear formato</BotonEnviar></Box>
        </FormAccion>
      </Paper>
    </Stack>
  );
}
