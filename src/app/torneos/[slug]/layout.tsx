import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { TabsTorneo } from "@/components/TabsTorneo";
import { torneoPorSlug } from "@/server/consultas";

export default async function LayoutTorneo({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const torneo = await torneoPorSlug(slug);
  if (!torneo) notFound();
  return (
    <Box>
      <Typography variant="overline" color="text.secondary">{torneo.organizador.nombre} · {torneo.organizador.ciudad}</Typography>
      <Typography variant="h1" sx={{ mb: 1 }}>{torneo.nombre}</Typography>
      <TabsTorneo slug={slug} />
      {children}
    </Box>
  );
}
