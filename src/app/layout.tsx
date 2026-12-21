import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { BarraSuperior } from "@/components/BarraSuperior";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Interclubes — torneos de tenis por equipos",
  description: "Fixture, posiciones y resultados de torneos interclubes de tenis.",
};

// Cada página lee la base en el momento: los resultados cambian todo el tiempo.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={inter.variable}>
      <body>
        <Providers>
          <BarraSuperior />
          <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
            {children}
          </Container>
          <Box component="footer" sx={{ py: 3, textAlign: "center" }}>
            <Typography variant="caption" color="text.secondary">Prueba de concepto · datos de demostración</Typography>
          </Box>
        </Providers>
      </body>
    </html>
  );
}
