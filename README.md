# Interclubes · prueba de concepto

Plataforma para torneos interclubes de tenis por equipos. Los organizadores configuran cada torneo, los capitanes cargan su lista de buena fe y sus resultados, y el público sigue posiciones, fixture y estadísticas.

Propuesta de producto: [docs/producto/propuesta.md](docs/producto/propuesta.md). Metodología de trabajo: [docs/odd.md](docs/odd.md).

## Cómo levantarla

Requiere Node 22.

```bash
npm install
npm run setup   # crea .env, la base SQLite local y carga los datos de demo
npm run dev     # http://localhost:3000
```

`npm run db:seed` vuelve a cargar los datos de demo desde cero.

## Recorrido sugerido para mostrarla

1. **Sitio público** (sin login): entrar a *Interclubes Primavera 2026* y ver posiciones, fixture (con filtros por fecha y equipo), el detalle de una serie, un equipo, un jugador, estadísticas y el formato del torneo.
2. **Capitán**: en *Entrar (demo)* elegir *Capitán de Atlético Sierras*. Tiene resultados del rival para confirmar u objetar en la fecha 4 y partidos para cargar (jugadores de cada lado y sets; la app valida el score, las categorías y los límites por serie).
3. **Lista de buena fe**: *Capitán de Raqueta Norte (Otoño)* tiene la lista en borrador. Puede sumar y quitar jugadores y enviarla; la app avisa qué cupos por categoría faltan.
4. **Organizadora**: *Laura Méndez* valida la lista enviada por Atlético Sierras (Otoño), resuelve el resultado objetado (confirmar, corregir o anular) y ve el formato de cada torneo.
5. **Organizar un torneo nuevo**: como *Laura Méndez*, en *Formatos* copiá "Estilo Uncas" o armá uno de cero (reglas, categorías, tipos de partido y partidos de la serie). Después *Nuevo torneo*, sumá los equipos con su capitán (cada capitán aparece en `/demo` para entrar y enviar su lista), aprobá las listas y generá el fixture.
6. **Aislamiento**: *Jorge Ríos* organiza otro torneo (Copa de la Costa, con un formato corto distinto) y no ve nada de la Liga de las Sierras, aunque un jugador juegue en ambos.

## Qué hay en la POC

- Formatos configurables guardados en la base: categorías, tipos de partido con los lugares de cada uno, plantilla de la serie (día, hora, bonus), puntuación, cierre de serie, desempates, subida de categoría, sets y súper tie-break, plazo de autoconfirmación. Trae el preset *Estilo Uncas* y un *Formato corto*.
- Multi-organizador; un jugador único por DNI con una inscripción por torneo.
- Resultados cargados por un capitán y confirmados por el rival (u objetados y resueltos por la organización); solo los confirmados suman.

Fuera de alcance de la POC: login real (hay un selector de usuario de demo), zonas, playoffs, sanciones y formaciones. Están en el plan por etapas de la propuesta.

## Desarrollo

```bash
npm run verify   # typecheck, lint, tests y build
```

Stack: Next.js 16 (App Router, server actions), React 19, TypeScript estricto, Prisma 7 con SQLite, MUI 9, zod y Vitest. Las reglas de puntuación y validación están en `src/domain/` como funciones puras con sus tests en `tests/`.
