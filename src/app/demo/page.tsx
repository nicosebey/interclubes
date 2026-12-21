import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { db } from "@/server/db";
import { entrarComo } from "@/server/acciones/demo";

export default async function Demo() {
  const usuarios = await db.usuario.findMany({
    include: { organizador: true, equipo: { include: { torneo: true } } },
    orderBy: [{ organizador: { nombre: "asc" } }, { rol: "desc" }, { nombre: "asc" }],
  });
  const grupos = new Map<string, typeof usuarios>();
  for (const u of usuarios) grupos.set(u.organizador.nombre, [...(grupos.get(u.organizador.nombre) ?? []), u]);
  return (
    <Stack spacing={3}>
      <Typography variant="h1">Entrar a la demo</Typography>
      <Alert severity="info">En la POC elegís con qué usuario entrar. En la versión real, el organizador entra con su cuenta y cada capitán con un link que le llega por mail o WhatsApp.</Alert>
      {[...grupos.entries()].map(([org, lista]) => (
        <Stack key={org} spacing={1.5}>
          <Typography variant="h2">{org}</Typography>
          <Grid container spacing={2}>
            {lista.map((u) => (
              <Grid key={u.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <Card>
                  <CardContent>
                    <Typography variant="overline" color={u.rol === "ORGANIZADOR" ? "primary" : "text.secondary"}>{u.rol === "ORGANIZADOR" ? "Organizador" : "Capitán"}</Typography>
                    <Typography variant="h3">{u.nombre}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{u.equipo ? `${u.equipo.torneo.nombre}` : u.email}</Typography>
                    <form action={entrarComo}>
                      <input type="hidden" name="usuarioId" value={u.id} />
                      <Button type="submit" variant="contained" size="small">Entrar</Button>
                    </form>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Stack>
      ))}
    </Stack>
  );
}
