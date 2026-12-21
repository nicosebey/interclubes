"use client";
import { createTheme } from "@mui/material/styles";
import Link from "next/link";

export const theme = createTheme({
  cssVariables: true,
  palette: {
    primary: { main: "#1b5e3b" },
    secondary: { main: "#c7d63a" },
    background: { default: "#f5f7f4" },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: "var(--font-inter), system-ui, sans-serif",
    h1: { fontSize: "2rem", fontWeight: 700 },
    h2: { fontSize: "1.5rem", fontWeight: 700 },
    h3: { fontSize: "1.2rem", fontWeight: 600 },
  },
  components: {
    // Botones, tabs y tarjetas con href navegan con next/link (sin pasar componentes desde el servidor).
    MuiButtonBase: { defaultProps: { LinkComponent: Link } },
    MuiCssBaseline: { styleOverrides: { a: { color: "#1b5e3b" } } },
    MuiCard: { defaultProps: { variant: "outlined" } },
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { textTransform: "none", fontWeight: 600 } } },
    MuiTab: { styleOverrides: { root: { textTransform: "none", fontWeight: 600 } } },
  },
});
