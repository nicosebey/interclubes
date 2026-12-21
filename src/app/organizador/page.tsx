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
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";
import { ChipLista } from "@/components/ChipEstado";
import type { EstadoLista } from "@/domain/tipos";
import { panelOrganizador } from "@/server/panel";
import { usuarioActual } from "@/server/sesion";

const ETIQUETA_TORNEO: Record<string, string> = { INSCRIPCION: "Inscripción", EN_JUEGO: "En juego", TERMINADO: "Terminado" };

export default async function PanelOrganizador() {
  const u = await usuarioActual();
  if (!u || u.rol !== "ORGANIZADOR") redirect("/demo");
  const { organizador, torneos, listas, objetados } = await panelOrganizador(u.organizadorId);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="overline" color="text.secondary">Panel de la organización</Typography>
        <Typography variant="h1">{organizador?.nombre}</Typography>
        <Typography color="text.secondary">Solo ves los torneos, equipos y jugadores de tu organización.</Typography>
        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          <Button variant="contained" href="/organizador/torneos/nuevo">Nuevo torneo</Button>
          <Button variant="outlined" href="/organizador/formatos">Formatos</Button>
        </Stack>
      </Box>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
            <Typography variant="h2" gutterBottom>Listas para validar ({listas.length})</Typography>
            {listas.length === 0 && <Alert severity="success" variant="outlined">No hay listas esperando.</Alert>}
            <Stack spacing={1}>
              {listas.map((e) => (
                <Stack key={e.id} direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>{e.nombre}</Typography>
                    <Typography variant="body2" color="text.secondary">{e.torneo.nombre} · {e._count.inscripciones} jugadores</Typography>
                  </Box>
                  <Button variant="contained" size="small" href={`/organizador/equipos/${e.id}`}>Revisar</Button>
                </Stack>
              ))}
            </Stack>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
            <Typography variant="h2" gutterBottom>Resultados objetados ({objetados.length})</Typography>
            {objetados.length === 0 && <Alert severity="success" variant="outlined">No hay objeciones abiertas.</Alert>}
            <Stack spacing={1}>
              {objetados.map((p) => (
                <Stack key={p.id} direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>{p.serie.equipoLocal.sigla} vs {p.serie.equipoVisitante.sigla} · {p.tipoPartido.nombre}</Typography>
                    <Typography variant="body2" color="text.secondary">{p.serie.torneo.nombre} · fecha {p.serie.numeroFecha} · cargado {p.sets}</Typography>
                  </Box>
                  <Button variant="contained" color="error" size="small" href={`/organizador/partidos/${p.id}`}>Resolver</Button>
                </Stack>
              ))}
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      {torneos.map((t) => (
        <Paper key={t.id} variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1, mb: 1 }}>
            <Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Typography variant="h2">{t.nombre}</Typography>
                <Chip size="small" label={ETIQUETA_TORNEO[t.estado] ?? t.estado} />
              </Stack>
              <Typography variant="body2" color="text.secondary">Formato: {t.formato.nombre}</Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button size="small" variant="contained" href={`/organizador/torneos/${t.id}`}>Administrar</Button>
              <Button size="small" href={`/organizador/formatos/${t.formatoId}`}>Formato</Button>
              <Button size="small" variant="outlined" href={`/torneos/${t.slug}`}>Sitio público</Button>
            </Stack>
          </Stack>
          <Table size="small">
            <TableBody>
              {t.equipos.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>{e.nombre}</TableCell>
                  <TableCell><ChipLista estado={e.estadoLista as EstadoLista} /></TableCell>
                  <TableCell align="right"><Button size="small" href={`/organizador/equipos/${e.id}`}>Ver lista</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      ))}
    </Stack>
  );
}
