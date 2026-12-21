import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import SportsTennisIcon from "@mui/icons-material/SportsTennis";
import Link from "next/link";
import { usuarioActual } from "@/server/sesion";
import { salir } from "@/server/acciones/demo";

export async function BarraSuperior() {
  const u = await usuarioActual();
  return (
    <AppBar position="sticky" elevation={0}>
      <Toolbar sx={{ gap: 1, flexWrap: "wrap" }}>
        <SportsTennisIcon />
        <Link href="/" style={{ color: "inherit", textDecoration: "none", marginRight: 16 }}>
          <Typography variant="h6" component="span" sx={{ fontWeight: 700 }}>Interclubes</Typography>
        </Link>
        <Button color="inherit" href="/">Torneos</Button>
        {u?.rol === "CAPITAN" && <Button color="inherit" href="/capitan">Mi equipo</Button>}
        {u?.rol === "ORGANIZADOR" && <Button color="inherit" href="/organizador">Organización</Button>}
        <Box sx={{ flexGrow: 1 }} />
        {u ? (
          <>
            <Chip label={u.nombre} sx={{ bgcolor: "rgba(255,255,255,.15)", color: "inherit", display: { xs: "none", sm: "flex" } }} />
            <Button color="inherit" href="/demo">Cambiar</Button>
            <form action={salir}><Button color="inherit" type="submit">Salir</Button></form>
          </>
        ) : (
          <Button variant="contained" color="secondary" href="/demo">Entrar (demo)</Button>
        )}
      </Toolbar>
    </AppBar>
  );
}
