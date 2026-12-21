import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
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
import { notFound, redirect } from "next/navigation";
import { BotonEnviar, FormAccion } from "@/components/FormAccion";
import { ChipLista } from "@/components/ChipEstado";
import { validarLista } from "@/domain/lista";
import type { EstadoLista, RolInscripcion } from "@/domain/tipos";
import { aprobarLista, observarLista } from "@/server/acciones/organizador";
import { equipoParaOrganizador } from "@/server/panel";
import { usuarioActual } from "@/server/sesion";

const ROL: Record<string, string> = { CAPITAN: "Capitán", SUBCAPITAN: "Subcapitán", JUGADOR: "" };

export default async function RevisarLista({ params }: { params: Promise<{ equipoId: string }> }) {
  const u = await usuarioActual();
  if (!u || u.rol !== "ORGANIZADOR") redirect("/demo");
  const { equipoId } = await params;
  // Un equipo de otro organizador da 404, igual que uno inexistente (S8).
  const equipo = await equipoParaOrganizador(equipoId, u.organizadorId);
  if (!equipo) notFound();
  const categorias = equipo.torneo.formato.categorias;
  const problemas = validarLista(
    equipo.inscripciones.map((i) => ({ categoria: i.categoria.codigo, rol: i.rol as RolInscripcion })),
    categorias.map((c) => ({ codigo: c.codigo, nombre: c.nombre, minJugadores: c.minJugadores, maxJugadores: c.maxJugadores })),
  );

  return (
    <Stack spacing={3}>
      <Box>
        <Button href="/organizador" size="small">← Volver al panel</Button>
        <Typography variant="overline" color="text.secondary" sx={{ display: "block" }}>{equipo.torneo.nombre}</Typography>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Typography variant="h1">{equipo.nombre}</Typography>
          <ChipLista estado={equipo.estadoLista as EstadoLista} />
        </Stack>
      </Box>

      {problemas.length > 0
        ? <Alert severity="warning">La lista no cumple el formato:<ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{problemas.map((p) => <li key={p}>{p}</li>)}</ul></Alert>
        : <Alert severity="success" variant="outlined">Cumple los cupos por categoría del formato.</Alert>}
      {equipo.observacion && <Alert severity="info">Última observación: {equipo.observacion}</Alert>}

      <Paper variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Jugador</TableCell>
              <TableCell>DNI</TableCell>
              <TableCell>Categoría</TableCell>
              <TableCell>Rol</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {equipo.inscripciones.map((i) => (
              <TableRow key={i.id}>
                <TableCell>{i.jugador.apellido}, {i.jugador.nombre}</TableCell>
                <TableCell sx={{ fontVariantNumeric: "tabular-nums" }}>{i.jugador.dni}</TableCell>
                <TableCell>{i.categoria.nombre}</TableCell>
                <TableCell>{ROL[i.rol] ?? i.rol}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      {equipo.estadoLista === "ENVIADA" && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="h3" gutterBottom>Aprobar</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>El equipo queda habilitado y aparece en las posiciones.</Typography>
              <FormAccion action={aprobarLista}>
                <input type="hidden" name="equipoId" value={equipo.id} />
                <Box><BotonEnviar color="success">Aprobar lista</BotonEnviar></Box>
              </FormAccion>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="h3" gutterBottom>Observar</Typography>
              <FormAccion action={observarLista}>
                <input type="hidden" name="equipoId" value={equipo.id} />
                <TextField name="observacion" label="Qué tiene que corregir el capitán" multiline minRows={2} fullWidth />
                <Box><BotonEnviar color="warning" variant="outlined">Devolver con observación</BotonEnviar></Box>
              </FormAccion>
            </Paper>
          </Grid>
        </Grid>
      )}
    </Stack>
  );
}
