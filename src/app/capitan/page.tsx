import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import MenuItem from "@mui/material/MenuItem";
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
import { redirect } from "next/navigation";
import { BotonEnviar, FormAccion } from "@/components/FormAccion";
import { ChipLista, ChipPartido } from "@/components/ChipEstado";
import { estadoEfectivo, resultadoSerie } from "@/domain/puntuacion";
import type { EstadoLista } from "@/domain/tipos";
import { agregarJugador, confirmarResultado, enviarLista, objetarResultado, quitarJugador } from "@/server/acciones/capitan";
import { puntuable, reglasDe } from "@/server/consultas";
import { panelCapitan } from "@/server/panel";
import { usuarioActual } from "@/server/sesion";

export default async function PanelCapitan() {
  const u = await usuarioActual();
  if (!u || u.rol !== "CAPITAN" || !u.equipoId) redirect("/demo");
  const equipo = await panelCapitan(u.equipoId);
  if (!equipo) redirect("/demo");

  const formato = equipo.torneo.formato;
  const reglas = reglasDe(formato);
  const ahora = new Date();
  const estadoLista = equipo.estadoLista as EstadoLista;
  const editable = estadoLista === "BORRADOR" || estadoLista === "OBSERVADA";
  const series = [...equipo.seriesLocal, ...equipo.seriesVisitante].sort((a, b) => a.numeroFecha - b.numeroFecha);

  // Lo que el capitán tiene que hacer hoy: resultados del rival a confirmar y partidos jugados sin cargar.
  const aConfirmar = series.flatMap((s) => s.partidos
    .filter((p) => estadoEfectivo(puntuable(p), reglas.horasAutoconfirmacion, ahora) === "PENDIENTE_CONFIRMACION" && p.cargadoPor?.equipoId !== equipo.id)
    .map((p) => ({ serie: s, partido: p })));

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="overline" color="text.secondary">{equipo.torneo.organizador.nombre} · {equipo.torneo.nombre}</Typography>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          <Typography variant="h1">{equipo.nombre}</Typography>
          <ChipLista estado={estadoLista} />
        </Stack>
        <Button href={`/torneos/${equipo.torneo.slug}`} size="small" sx={{ mt: 1 }}>Ver el torneo público</Button>
      </Box>

      {aConfirmar.length > 0 && (
        <Paper variant="outlined" sx={{ p: 2, borderColor: "warning.main" }}>
          <Typography variant="h2" gutterBottom>Resultados del rival para confirmar ({aConfirmar.length})</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Si no los objetás, se confirman solos {reglas.horasAutoconfirmacion} horas después de cargados. Si objetás, lo resuelve la organización.
          </Typography>
          <Stack spacing={2}>
            {aConfirmar.map(({ serie, partido }) => (
              <Paper key={partido.id} variant="outlined" sx={{ p: 2 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  Fecha {serie.numeroFecha} · {serie.equipoLocal.sigla} vs {serie.equipoVisitante.sigla} · {partido.tipoPartido.nombre}
                </Typography>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  Cargado: <b>{partido.sets}</b> (gana {partido.ganador === "LOCAL" ? serie.equipoLocal.nombre : serie.equipoVisitante.nombre})
                  {" · "}<Link href={`/torneos/${equipo.torneo.slug}/series/${serie.id}`}>ver jugadores</Link>
                </Typography>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <FormAccion action={confirmarResultado}>
                      <input type="hidden" name="partidoId" value={partido.id} />
                      <BotonEnviar color="success">Confirmar</BotonEnviar>
                    </FormAccion>
                  </Grid>
                  <Grid size={{ xs: 12, md: 8 }}>
                    <FormAccion action={objetarResultado} gap={1}>
                      <input type="hidden" name="partidoId" value={partido.id} />
                      <TextField name="motivo" size="small" label="Qué está mal" fullWidth />
                      <BotonEnviar color="error" variant="outlined">Objetar</BotonEnviar>
                    </FormAccion>
                  </Grid>
                </Grid>
              </Paper>
            ))}
          </Stack>
        </Paper>
      )}

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h2" gutterBottom>Lista de buena fe</Typography>
        {estadoLista === "OBSERVADA" && equipo.observacion && (
          <Alert severity="warning" sx={{ mb: 2 }}>La organización la observó: {equipo.observacion}</Alert>
        )}
        {estadoLista === "ENVIADA" && <Alert severity="info" sx={{ mb: 2 }}>Enviada. La organización la está revisando.</Alert>}
        {estadoLista === "APROBADA" && <Alert severity="success" sx={{ mb: 2 }}>Aprobada por la organización. El equipo está habilitado para jugar.</Alert>}

        <Table size="small" sx={{ mb: 2 }}>
          <TableHead>
            <TableRow>
              <TableCell>Categoría</TableCell>
              <TableCell>Jugadores</TableCell>
              <TableCell align="right">Cupo</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {formato.categorias.map((c) => {
              const deCategoria = equipo.inscripciones.filter((i) => i.categoriaId === c.id);
              const fuera = deCategoria.length < c.minJugadores || deCategoria.length > c.maxJugadores;
              return (
                <TableRow key={c.id}>
                  <TableCell sx={{ whiteSpace: "nowrap", verticalAlign: "top" }}>{c.nombre}</TableCell>
                  <TableCell>
                    <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75 }}>
                      {deCategoria.length === 0 && <Typography variant="body2" color="text.secondary">Sin jugadores</Typography>}
                      {deCategoria.map((i) => (
                        <Stack key={i.id} direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                          <Chip size="small" label={`${i.jugador.nombre} ${i.jugador.apellido}${i.rol === "CAPITAN" ? " (C)" : ""}`} variant={i.rol === "CAPITAN" ? "filled" : "outlined"} />
                          {editable && i.rol !== "CAPITAN" && (
                            <FormAccion action={quitarJugador} gap={0}>
                              <input type="hidden" name="inscripcionId" value={i.id} />
                              <BotonEnviar size="small" variant="text" color="error" sx={{ minWidth: 0, px: 0.5 }}>quitar</BotonEnviar>
                            </FormAccion>
                          )}
                        </Stack>
                      ))}
                    </Stack>
                  </TableCell>
                  <TableCell align="right" sx={{ color: fuera ? "error.main" : "text.secondary", whiteSpace: "nowrap", verticalAlign: "top" }}>
                    {deCategoria.length} de {c.minJugadores}–{c.maxJugadores}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {editable && (
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 8 }}>
              <Typography variant="h3" gutterBottom>Sumar un jugador</Typography>
              <FormAccion action={agregarJugador}>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 6 }}><TextField name="nombre" label="Nombre" size="small" fullWidth /></Grid>
                  <Grid size={{ xs: 12, sm: 6 }}><TextField name="apellido" label="Apellido" size="small" fullWidth /></Grid>
                  <Grid size={{ xs: 12, sm: 6 }}><TextField name="dni" label="DNI" size="small" fullWidth slotProps={{ htmlInput: { inputMode: "numeric" } }} /></Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField name="categoriaId" label="Categoría" size="small" select fullWidth defaultValue="">
                      {formato.categorias.map((c) => <MenuItem key={c.id} value={c.id}>{c.nombre}</MenuItem>)}
                    </TextField>
                  </Grid>
                </Grid>
                <Box><BotonEnviar>Sumar a la lista</BotonEnviar></Box>
              </FormAccion>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Typography variant="h3" gutterBottom>Enviar a la organización</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Una vez enviada no se puede cambiar, salvo que la organización la observe.
              </Typography>
              <FormAccion action={enviarLista}>
                <Box><BotonEnviar color="secondary">Enviar lista</BotonEnviar></Box>
              </FormAccion>
            </Grid>
          </Grid>
        )}
      </Paper>

      {series.length > 0 && (
        <Stack spacing={2}>
          <Typography variant="h2">Series</Typography>
          {series.map((s) => {
            const r = resultadoSerie(s.partidos.map(puntuable), reglas, ahora);
            return (
              <Paper key={s.id} variant="outlined" sx={{ p: 2 }}>
                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1, mb: 1 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    Fecha {s.numeroFecha} · {s.equipoLocal.nombre} {r.puntosLocal} – {r.puntosVisitante} {s.equipoVisitante.nombre}
                  </Typography>
                  <Button size="small" href={`/torneos/${equipo.torneo.slug}/series/${s.id}`}>Ver serie</Button>
                </Stack>
                <Table size="small">
                  <TableBody>
                    {s.partidos.map((p) => {
                      const estado = estadoEfectivo(puntuable(p), reglas.horasAutoconfirmacion, ahora);
                      const propio = p.cargadoPor?.equipoId === equipo.id;
                      return (
                        <TableRow key={p.id}>
                          <TableCell sx={{ whiteSpace: "nowrap", width: 90 }}>{p.dia === "SABADO" ? "Sáb" : "Dom"} {p.hora}</TableCell>
                          <TableCell>{p.tipoPartido.nombre}{p.esBonus && " · bonus"}</TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>{p.sets ?? "–"}</TableCell>
                          <TableCell><ChipPartido estado={estado} /></TableCell>
                          <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                            {estado === "PROGRAMADO" && <Button size="small" variant="contained" href={`/capitan/partidos/${p.id}`}>Cargar resultado</Button>}
                            {estado === "PENDIENTE_CONFIRMACION" && (propio ? <Typography variant="caption" color="text.secondary">Espera al rival</Typography> : <Typography variant="caption" color="warning.main">Confirmalo arriba</Typography>)}
                            {estado === "OBJETADO" && <Typography variant="caption" color="error.main">Lo resuelve la organización</Typography>}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Paper>
            );
          })}
        </Stack>
      )}
    </Stack>
  );
}
