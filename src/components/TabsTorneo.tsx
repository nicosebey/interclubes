"use client";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import { usePathname } from "next/navigation";

const SECCIONES = [
  { ruta: "", etiqueta: "Posiciones" },
  { ruta: "/fixture", etiqueta: "Fixture" },
  { ruta: "/equipos", etiqueta: "Equipos" },
  { ruta: "/estadisticas", etiqueta: "Estadísticas" },
  { ruta: "/formato", etiqueta: "Formato" },
];

export function TabsTorneo({ slug }: { slug: string }) {
  const ruta = usePathname();
  const base = `/torneos/${slug}`;
  const actual = SECCIONES.slice().reverse().find((s) => (s.ruta === "" ? ruta === base : ruta.startsWith(base + s.ruta)));
  return (
    <Tabs value={actual?.ruta ?? false} variant="scrollable" allowScrollButtonsMobile sx={{ borderBottom: 1, borderColor: "divider", mb: 3 }}>
      {SECCIONES.map((s) => <Tab key={s.ruta} value={s.ruta} label={s.etiqueta} href={base + s.ruta} />)}
    </Tabs>
  );
}
