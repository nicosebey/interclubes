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
import { notFound, redirect } from "next/navigation";
import { CampoSelect } from "@/components/CampoSelect";
import { BotonEnviar, FormAccion } from "@/components/FormAccion";
import { validarFormato } from "@/domain/formato";
import { CRITERIOS_DESEMPATE, ETIQUETA_CRITERIO, parseDesempates, parseLista, type Genero } from "@/domain/tipos";
import { agregarPartidoSerie, agregarTipoPartido, guardarCategoria, guardarReglas, quitarCategoria, quitarPartidoSerie, quitarTipoPartido } from "@/server/acciones/formatos";
import { formatoParaEditar } from "@/server/panel";
import { usuarioActual } from "@/server/sesion";

const GENERO = [{ value: "M", label: "Caballeros" }, { value: "F", label: "Damas" }];
const DIA: Record<string, string> = { SABADO: "Sábado", DOMINGO: "Domingo" };

function Campo({ name, label, defaultValue, width }: { name: string; label: string; defaultValue?: string | number | null; width?: number }) {
  return <TextField name={name} label={label} size="small" defaultValue={defaultValue ?? ""} sx={width ? { width } : undefined} fullWidth={!width} />;
}

export default async function EditarFormato({ params }: { params: Promise<{ formatoId: string }> }) {
  const u = await usuarioActual();
  if (!u || u.rol !== "ORGANIZADOR") redirect("/demo");
  const { formatoId } = await params;
  const f = await formatoParaEditar(formatoId, u.organizadorId);
  if (!f) notFound();
  const editable = !f.torneos.some((t) => t.estado !== "INSCRIPCION");
  const desempates = parseDesempates(f.desempates);
  const nombreCategoria = new Map(f.categorias.map((c) => [c.codigo, c.nombre]));
  const problemas = validarFormato({
    ...f,
    categorias: f.categorias.map((c) => ({ ...c, genero: c.genero as Genero })),
    tipos: f.tiposPartido.map((t) => ({ codigo: t.codigo, nombre: t.nombre, lugares: t.lugares.map((l) => ({ genero: l.genero as Genero, categorias: l.categorias })) })),
    plantilla: f.plantilla.map((p) => ({ orden: p.orden, tipoCodigo: p.tipoPartido.codigo })),
  });
  const opcionesCategorias = f.categorias.map((c) => ({ value: c.codigo, label: `${c.nombre} (${c.genero === "M" ? "caballeros" : "damas"})` }));
  const oculto = <input type="hidden" name="formatoId" value={f.id} />;

  return (
    <Stack spacing={3}>
      <Box>
        <Button href="/organizador/formatos" size="small">← Formatos</Button>
        <Typography variant="h1">{f.nombre}</Typography>
        <Typography color="text.secondary">Usado en: {f.torneos.length === 0 ? "ningún torneo todavía" : f.torneos.map((t) => t.nombre).join(", ")}</Typography>
      </Box>
      {!editable && <Alert severity="info">Un torneo con este formato ya empezó, así que queda fijo. Para cambiarlo, creá un formato nuevo copiándolo.</Alert>}
      {problemas.length > 0
        ? <Alert severity="warning">Todavía no se puede usar en un torneo:<ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{problemas.map((p) => <li key={p}>{p}</li>)}</ul></Alert>
        : <Alert severity="success" variant="outlined">El formato está completo y se puede usar en un torneo.</Alert>}

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h2" gutterBottom>Reglas generales</Typography>
        <fieldset disabled={!editable} style={{ border: 0, padding: 0, margin: 0 }}>
          <FormAccion action={guardarReglas}>
            {oculto}
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}><Campo name="nombre" label="Nombre" defaultValue={f.nombre} /></Grid>
              <Grid size={{ xs: 12, md: 8 }}><Campo name="descripcion" label="Descripción" defaultValue={f.descripcion} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Campo name="puntosVictoria" label="Puntos por partido ganado" defaultValue={f.puntosVictoria} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Campo name="puntosVictoriaBonus" label="Puntos por bonus ganado" defaultValue={f.puntosVictoriaBonus} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Campo name="puntosDerrota" label="Puntos por partido perdido" defaultValue={f.puntosDerrota} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Campo name="bonusPorSerie" label="Partidos bonus por serie" defaultValue={f.bonusPorSerie} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Campo name="cierreSeriePuntos" label="Cerrar la serie a (puntos, vacío = no)" defaultValue={f.cierreSeriePuntos} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Campo name="maxSubidaCategorias" label="Categorías que puede subir" defaultValue={f.maxSubidaCategorias} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <CampoSelect name="setsParaGanar" label="Partido" defaultValue={String(f.setsParaGanar)}
                  opciones={[{ value: "1", label: "A 1 set" }, { value: "2", label: "Al mejor de 3 sets" }, { value: "3", label: "Al mejor de 5 sets" }]} />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <CampoSelect name="superTiebreakDecisivo" label="Set decisivo" defaultValue={f.superTiebreakDecisivo ? "SI" : "NO"}
                  opciones={[{ value: "SI", label: "Súper tie-break a 10" }, { value: "NO", label: "Set completo" }]} />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}><Campo name="horasAutoconfirmacion" label="Horas para autoconfirmar" defaultValue={f.horasAutoconfirmacion} /></Grid>
            </Grid>
            <Typography variant="subtitle2">Desempates, en orden</Typography>
            <Grid container spacing={2}>
              {CRITERIOS_DESEMPATE.map((_, i) => (
                <Grid key={i} size={{ xs: 6, md: 3 }}>
                  <CampoSelect name="desempate" label={`${i + 1}º criterio`} defaultValue={desempates[i] ?? ""} vacio="Ninguno"
                    opciones={CRITERIOS_DESEMPATE.map((c) => ({ value: c, label: ETIQUETA_CRITERIO[c] }))} />
                </Grid>
              ))}
            </Grid>
            {editable && <Box><BotonEnviar>Guardar reglas</BotonEnviar></Box>}
          </FormAccion>
        </fieldset>
      </Paper>

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h2" gutterBottom>Categorías</Typography>
        <Stack spacing={1.5}>
          {f.categorias.map((c) => (
            <Paper key={c.id} variant="outlined" sx={{ p: 1.5 }}>
              <fieldset disabled={!editable} style={{ border: 0, padding: 0, margin: 0 }}>
                <FormAccion action={guardarCategoria} gap={1}>
                  {oculto}
                  <input type="hidden" name="categoriaId" value={c.id} />
                  <input type="hidden" name="codigo" value={c.codigo} />
                  <input type="hidden" name="genero" value={c.genero} />
                  <Stack direction={{ xs: "column", md: "row" }} spacing={1} sx={{ alignItems: { md: "center" } }}>
                    <Chip label={`${c.codigo} · ${c.genero === "M" ? "Caballeros" : "Damas"}`} sx={{ minWidth: 130 }} />
                    <Campo name="nombre" label="Nombre" defaultValue={c.nombre} />
                    <Campo name="nivel" label="Nivel" defaultValue={c.nivel} width={80} />
                    <Campo name="minJugadores" label="Mín." defaultValue={c.minJugadores} width={80} />
                    <Campo name="maxJugadores" label="Máx." defaultValue={c.maxJugadores} width={80} />
                    <Campo name="maxPartidosSerie" label="Partidos/serie" defaultValue={c.maxPartidosSerie} width={120} />
                    {editable && <BotonEnviar size="small" variant="outlined">Guardar</BotonEnviar>}
                  </Stack>
                </FormAccion>
                {editable && (
                  <FormAccion action={quitarCategoria} gap={0}>
                    {oculto}
                    <input type="hidden" name="categoriaId" value={c.id} />
                    <Box><BotonEnviar size="small" variant="text" color="error">Quitar {c.nombre}</BotonEnviar></Box>
                  </FormAccion>
                )}
              </fieldset>
            </Paper>
          ))}
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
          Nivel: 1 es la categoría más alta de cada género. Un jugador puede subir de categoría (a un nivel menor), nunca bajar.
        </Typography>
        {editable && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="h3" gutterBottom>Agregar categoría</Typography>
            <FormAccion action={guardarCategoria}>
              {oculto}
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 4, md: 1.5 }}><Campo name="codigo" label="Código" /></Grid>
                <Grid size={{ xs: 8, md: 3 }}><Campo name="nombre" label="Nombre" /></Grid>
                <Grid size={{ xs: 6, md: 2 }}><CampoSelect name="genero" label="Género" opciones={GENERO} /></Grid>
                <Grid size={{ xs: 6, md: 1.5 }}><Campo name="nivel" label="Nivel" /></Grid>
                <Grid size={{ xs: 4, md: 1.2 }}><Campo name="minJugadores" label="Mín." /></Grid>
                <Grid size={{ xs: 4, md: 1.2 }}><Campo name="maxJugadores" label="Máx." /></Grid>
                <Grid size={{ xs: 4, md: 1.6 }}><Campo name="maxPartidosSerie" label="Partidos/serie" /></Grid>
              </Grid>
              <Box><BotonEnviar>Agregar categoría</BotonEnviar></Box>
            </FormAccion>
          </Box>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h2" gutterBottom>Tipos de partido</Typography>
        <Table size="small">
          <TableHead><TableRow><TableCell>Partido</TableCell><TableCell>Quiénes pueden jugarlo</TableCell><TableCell /></TableRow></TableHead>
          <TableBody>
            {f.tiposPartido.map((t) => (
              <TableRow key={t.id}>
                <TableCell sx={{ whiteSpace: "nowrap" }}>{t.nombre}</TableCell>
                <TableCell>{t.lugares.map((l) => parseLista(l.categorias).map((c) => nombreCategoria.get(c) ?? c).join(" o ")).join("  +  ")}</TableCell>
                <TableCell align="right">
                  {editable && (
                    <FormAccion action={quitarTipoPartido} gap={0}>
                      {oculto}
                      <input type="hidden" name="tipoPartidoId" value={t.id} />
                      <BotonEnviar size="small" variant="text" color="error">Quitar</BotonEnviar>
                    </FormAccion>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {editable && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="h3" gutterBottom>Agregar tipo de partido</Typography>
            <FormAccion action={agregarTipoPartido}>
              {oculto}
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, md: 3 }}><Campo name="nombre" label="Nombre (ej. Mixto B)" /></Grid>
                <Grid size={{ xs: 12, md: 2 }}><CampoSelect name="jugadores" label="Formato" defaultValue="2" opciones={[{ value: "1", label: "Singles" }, { value: "2", label: "Dobles" }]} /></Grid>
                <Grid size={{ xs: 12, md: 3.5 }}><CampoSelect name="categorias1" label="Jugador 1: categorías" multiple opciones={opcionesCategorias} /></Grid>
                <Grid size={{ xs: 12, md: 3.5 }}><CampoSelect name="categorias2" label="Jugador 2 (dobles): categorías" multiple opciones={opcionesCategorias} /></Grid>
              </Grid>
              <Box><BotonEnviar>Agregar partido</BotonEnviar></Box>
            </FormAccion>
          </Box>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
        <Typography variant="h2" gutterBottom>Partidos de cada serie ({f.plantilla.length})</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Así se arma cada cruce entre dos equipos. {f.bonusPorSerie > 0 ? `En cada serie se sortean ${f.bonusPorSerie} partidos bonus.` : "Sin partidos bonus."}
        </Typography>
        <Table size="small">
          <TableHead><TableRow><TableCell>#</TableCell><TableCell>Día y hora</TableCell><TableCell>Partido</TableCell><TableCell /></TableRow></TableHead>
          <TableBody>
            {f.plantilla.map((p) => (
              <TableRow key={p.id}>
                <TableCell>{p.orden}</TableCell>
                <TableCell>{DIA[p.dia] ?? p.dia} {p.hora}</TableCell>
                <TableCell>{p.tipoPartido.nombre}</TableCell>
                <TableCell align="right">
                  {editable && (
                    <FormAccion action={quitarPartidoSerie} gap={0}>
                      {oculto}
                      <input type="hidden" name="plantillaId" value={p.id} />
                      <BotonEnviar size="small" variant="text" color="error">Quitar</BotonEnviar>
                    </FormAccion>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {editable && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="h3" gutterBottom>Agregar partido a la serie</Typography>
            <FormAccion action={agregarPartidoSerie}>
              {oculto}
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 6, md: 2 }}><CampoSelect name="dia" label="Día" defaultValue="SABADO" opciones={[{ value: "SABADO", label: "Sábado" }, { value: "DOMINGO", label: "Domingo" }]} /></Grid>
                <Grid size={{ xs: 6, md: 2 }}><Campo name="hora" label="Hora" defaultValue="09:00" /></Grid>
                <Grid size={{ xs: 12, md: 4 }}><CampoSelect name="tipoPartidoId" label="Partido" opciones={f.tiposPartido.map((t) => ({ value: t.id, label: t.nombre }))} /></Grid>
              </Grid>
              <Box><BotonEnviar>Agregar a la serie</BotonEnviar></Box>
            </FormAccion>
          </Box>
        )}
      </Paper>
    </Stack>
  );
}
