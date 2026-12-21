import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CampoSelect } from "@/components/CampoSelect";
import { ChipLista } from "@/components/ChipEstado";
import { BotonEnviar, FormAccion } from "@/components/FormAccion";
import type { EstadoLista } from "@/domain/tipos";
import { agregarEquipo, generarFixture } from "@/server/acciones/torneos";
import { torneoParaOrganizar } from "@/server/panel";
import { usuarioActual } from "@/server/sesion";

const ETIQUETA_TORNEO: Record<string, string> = { INSCRIPCION: "Inscripción", EN_JUEGO: "En juego", TERMINADO: "Terminado" };

/** Próximo sábado, como sugerencia para la primera fecha. */
function proximoSabado(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7 || 7));
  return d.toISOString().slice(0, 10);
}

export default async function OrganizarTorneo({ params }: { params: Promise<{ torneoId: string }> }) {
  const u = await usuarioActual();
  if (!u || u.rol !== "ORGANIZADOR") redirect("/demo");
  const { torneoId } = await params;
  const t = await torneoParaOrganizar(torneoId, u.organizadorId);
  if (!t) notFound();
  const inscripcion = t.estado === "INSCRIPCION";
  const aprobados = t.equipos.filter((e) => e.estadoLista === "APROBADA").length;

  return (
    <Stack spacing={3}>
      <Box>
        <Button href="/organizador" size="small">← Volver al panel</Button>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          <Typography variant="h1">{t.nombre}</Typography>
          <Chip label={ETIQUETA_TORNEO[t.estado] ?? t.estado} color={inscripcion ? "info" : "success"} />
        </Stack>
        <Typography color="text.secondary">Temporada {t.temporada} · formato <Link href={`/organizador/formatos/${t.formatoId}`}>{t.formato.nombre}</Link></Typography>
        <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
          <Button size="small" variant="outlined" href={`/torneos/${t.slug}`}>Sitio público</Button>
        </Stack>
      </Box>

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h2" gutterBottom>Equipos ({t.equipos.length})</Typography>
        {t.equipos.length === 0 ? <Alert severity="info" variant="outlined">Todavía no hay equipos. Sumalos abajo, cada uno con su capitán.</Alert> : (
          <Table size="small">
            <TableHead><TableRow><TableCell>Equipo</TableCell><TableCell>Capitán</TableCell><TableCell>Jugadores</TableCell><TableCell>Lista</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>
              {t.equipos.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>{e.nombre} <Typography component="span" variant="caption" color="text.secondary">({e.sigla})</Typography></TableCell>
                  <TableCell>{e.usuarios.map((x) => x.email).join(", ") || "–"}</TableCell>
                  <TableCell>{e._count.inscripciones}</TableCell>
                  <TableCell><ChipLista estado={e.estadoLista as EstadoLista} /></TableCell>
                  <TableCell align="right"><Button size="small" href={`/organizador/equipos/${e.id}`}>Ver lista</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {inscripcion && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="h3" gutterBottom>Sumar equipo</Typography>
            <FormAccion action={agregarEquipo}>
              <input type="hidden" name="torneoId" value={t.id} />
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, md: 4 }}><TextField name="nombre" label="Equipo" size="small" fullWidth /></Grid>
                <Grid size={{ xs: 4, md: 2 }}><TextField name="sigla" label="Sigla" size="small" fullWidth placeholder="ATS" /></Grid>
                <Grid size={{ xs: 8, md: 6 }}><TextField name="club" label="Club" size="small" fullWidth /></Grid>
                <Grid size={{ xs: 12 }}><Typography variant="subtitle2">Capitán</Typography></Grid>
                <Grid size={{ xs: 6, md: 3 }}><TextField name="capitanNombre" label="Nombre" size="small" fullWidth /></Grid>
                <Grid size={{ xs: 6, md: 3 }}><TextField name="capitanApellido" label="Apellido" size="small" fullWidth /></Grid>
                <Grid size={{ xs: 6, md: 2 }}><TextField name="capitanDni" label="DNI" size="small" fullWidth slotProps={{ htmlInput: { inputMode: "numeric" } }} /></Grid>
                <Grid size={{ xs: 6, md: 4 }}><TextField name="capitanEmail" label="Mail (para su acceso)" size="small" fullWidth /></Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <CampoSelect name="categoriaId" label="Categoría del capitán" opciones={t.formato.categorias.map((c) => ({ value: c.id, label: c.nombre }))} />
                </Grid>
              </Grid>
              <Box><BotonEnviar>Sumar equipo</BotonEnviar></Box>
            </FormAccion>
          </Box>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h2" gutterBottom>Fixture</Typography>
        {inscripcion ? (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Todos contra todos con los equipos de lista aprobada ({aprobados} de {t.equipos.length}). Una fecha por semana desde la que elijas; cada serie tiene los partidos del formato y sus bonus sorteados. Al generarlo, el torneo pasa a estar en juego y el formato queda fijo.
            </Typography>
            <FormAccion action={generarFixture}>
              <input type="hidden" name="torneoId" value={t.id} />
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, md: 3 }}><TextField name="primeraFecha" label="Primera fecha" type="date" size="small" fullWidth defaultValue={proximoSabado()} slotProps={{ inputLabel: { shrink: true } }} /></Grid>
                <Grid size={{ xs: 12, md: 3 }}><CampoSelect name="ruedas" label="Ruedas" defaultValue="IDA" opciones={[{ value: "IDA", label: "Solo ida" }, { value: "IDA_Y_VUELTA", label: "Ida y vuelta" }]} /></Grid>
              </Grid>
              <Box><BotonEnviar color="secondary">Generar fixture y arrancar el torneo</BotonEnviar></Box>
            </FormAccion>
          </>
        ) : (
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Typography>{t._count.series} series generadas.</Typography>
            <Button variant="outlined" size="small" href={`/torneos/${t.slug}/fixture`}>Ver fixture</Button>
          </Stack>
        )}
      </Paper>
    </Stack>
  );
}
