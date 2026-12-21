# poc: prueba de concepto navegable de la plataforma de torneos interclubes

Issue #1 · branch `feature/1-poc` · base `develop`. Metodología: `docs/odd.md`. Producto: `docs/producto/propuesta.md`.

## Specs

Palabras del usuario, textuales (2026-12-16 a 2026-12-21):

- S1: "si vos miras mi app mas grande que es paily a la que te puedo dar acceso al repo local. yo ahi sigo una metodologia odd con diferentes stages, usando skills, diferentes spects y todo lo que conlleva una metodologia agentica. Me gustaria que la leas la analices y a partir de esa y del documento que generamos armemos un repo y todo lo necesario para armar una P.O.C de la que seria nuestra app para poder mostrarla"
- S2: "Uno al que va a entrar el capitán, en el que va a ser capaz de cargar los puntos y los partidos y los jugadores y toda la información de su equipo y sus partidos a medida que va pasando el torneo. Y otra que va a ser abierta al público, donde se van a poder ir viendo los resultados de los torneos."
- S3: "lo de los 25 partidos fue una decisión de ellos. Nosotros podemos llegar a cambiarla si queremos. Yo creo que la mejor solución sería eso, dejarlo variable. [...] Lo mismo que la cantidad de categorías, lo mismo que la cantidad de jugadores por equipo, bla, bla, bla. Que por cada torneo eso se pueda setapear."
- S4: "Lo que vamos a obviar de este sistema del Club Uncas es lo que tiene que ver con streaming y con resultados en vivo."
- S5: "lo cargan los capitanes con confirmacion del capitan rival."
- S6: "se carga previo al inicio del torneo y tieene que ser validado por la organizacion" — "me referia a la lista de buena fe."
- S7: "no serian clubes, sino organizadores de torneos"
- S8 (¿un organizador ve la categoría de un jugador en torneos de otros organizadores?): "no"
- S9 (¿la formación se carga en la app desde la primera versión?): "no necesariamente"
- S10 (¿reglas propias o preset?): "estilo uncas"
- S11 (filtros): "en la version desktop si estan buenos los filtros"
- S12 (pagos de inscripción): "no" — "SE PODRIA SEGUIR CON PAILY (mi app)"
- S13 (2026-12-21, probando la POC): "no tengo nada para organizar un nuevo torneo (y armar la configuracion)"

Acceptance:
- `npm run setup && npm run dev` levanta la POC con datos de demo, sin cuentas ni servicios externos.
- Sitio público sin login: torneos, posiciones, fixture, detalle de serie con sus partidos, equipo, jugador y estadísticas, con filtros en escritorio (S2, S11).
- Capitán: arma y envía su lista de buena fe, que queda pendiente hasta que el organizador la valida (S6); carga resultados con los jugadores de cada partido y confirma o objeta los del rival (S2, S5).
- Organizador: aprueba u observa listas, resuelve resultados objetados y ve el formato del torneo (S3, S6).
- El formato (categorías, tipos de partido, plantilla de la serie, puntuación, desempates, límites) es configuración en la base, no código; el seed trae el preset estilo Uncas (S3, S10).
- Dos organizadores en la demo: ninguno ve ni modifica datos del otro (S7, S8).
- Organizador: crea formatos (copiando uno o de cero) y los edita mientras ningún torneo que los usa empezó; crea un torneo con un formato completo, da de alta equipos con su capitán y genera el fixture todos contra todos con los equipos de lista aprobada (S13).
- Sin streaming, sin resultados en vivo, sin pagos (S4, S12).
- Las reglas de puntuación, posiciones, score válido, elegibilidad y lista de buena fe tienen un test cada una, y `npm test`, `npm run typecheck`, `npm run lint` y `npm run build` pasan.

## Tasks

- [x] T1 [S1] Metodología: `CLAUDE.md`, `docs/odd.md`, rutas de alto riesgo, hooks, agentes revisores, skills, CI y guardas de PR adaptados de Paily — commit: 859a531
- [x] T2 [S3, S7, S10] Modelo de datos (Prisma) multi-organizador con el formato como configuración, y seed con el preset estilo Uncas — commit: 0235c66
- [x] T3 [S3, S5, S6] Dominio puro con tests: score válido, puntos por partido y serie, posiciones con desempates, elegibilidad de jugadores, límites por serie, validación de la lista de buena fe — commit: 4907303
- [x] T4 [S2, S4, S11] Sitio público — commit: ca61443
- [x] T5 [S2, S5, S6, S9] Panel del capitán: lista de buena fe, carga de resultados, confirmación y objeción — commit: 79c5bd2
- [x] T6 [S3, S6, S7, S8] Panel del organizador: validación de listas, resolución de objeciones, vista del formato; aislamiento entre organizadores — commit: 905b917
- [x] T7 Verificación: typecheck, lint, tests, build y recorrida en el navegador — commit: 02ad4bc

- [x] T8 [S3, S13] Organizar un torneo nuevo: editor de formatos, alta de torneo, equipos y capitanes, generación del fixture — commit: 8dd9b8e

## Log

- L1 (user, 2026-12-21, pedido original): S1, textual.
- L2 (evidence): metodología leída en el repo de Paily: `docs/odd.md` (ODD orgánico, adoptado 2026-12-17), `CLAUDE.md` (protocolo de 7 pasos, ítems de alto riesgo, delegación, reglas duras), `.claude/hooks/odd-hook.mjs` y `odd-paths.json`, agentes `security-reviewer` y `tenant-isolation-auditor`, skill `pre-pr-audit`, workflows `odd-pr-guards.yml`, `validate-branch-name.yml`, `validate-pr-title.yml`, y el documento de feature `odd/tasks/organic-odd.md` como ejemplo.
- L3 (decision, agente; reversible): stack de la POC = Next.js 16 (App Router) + TypeScript estricto + Prisma 7 + MUI, como el frontend de Paily. Base SQLite para que la demo arranque con un comando; producción irá a Postgres (Supabase), cambiando el proveedor y el adapter de Prisma.
- L4 (decision, agente; reversible): el login de la POC es un selector de usuario de demo (cookie). El login real (link por mail o WhatsApp para capitanes) queda para la etapa 1 del plan.
- L5 (evidence): la sesión no puede crear repos en GitHub (`POST user/repos` → 403); el usuario crea `nicosebey/interclubes` vacío y privado.
- L6 (decision, agente; reversible): `cacheComponents` queda apagado en `next.config.ts`. Todas las páginas leen la sesión o datos que cambian con cada carga, así que se renderizan por pedido (`dynamic = "force-dynamic"` en el layout).
- L7 (decision, agente; reversible): un server component no le pasa funciones ni componentes a uno de cliente (rompía el render con `component={Link}`). Los links usan `href` con `LinkComponent` de next/link en el tema de MUI, y los selectores con grupos van en un componente de cliente que recibe datos planos (`SelectorJugadores`).
- L8 (decision, agente; reversible): una objeción solo se acepta mientras el resultado no se autoconfirmó por plazo.
- L9 (evidence, 2026-12-21): recorrida en Chrome headless contra `next start` con los datos de demo: capitán confirma (quedan 2 de 3), objetar sin motivo pide el motivo, objetar con motivo pasa a OBJETADO; cargar un score incompleto ("6-3") lo rechaza; jugadores de Damas A en un partido Damas B/C se rechazan por categoría; jugadores válidos con "6-3 6-4" quedan PENDIENTE_CONFIRMACION con 4 jugadores; la organizadora corrige una objeción y aprueba una lista enviada; un capitán con lista en borrador suma un jugador y al enviar recibe los cupos faltantes por categoría. El otro organizador recibe 404 en el partido objetado y en la lista de la Liga de las Sierras. Capturas en la carpeta del proyecto `interclubes-poc/capturas/`.
- L10 (evidence, 2026-12-21): `npm run verify` en `02ad4bc`: typecheck sin errores, lint sin problemas, 9/9 tests, build ok (16 rutas). Pendiente: `/pre-pr-audit` y revisores independientes (el PR toca rutas de alto riesgo), a correr con el harness activo.
- L11 (user, 2026-12-21): S13, textual, al probar la POC.
- L12 (decision, agente; reversible): el formato se edita mientras ningún torneo que lo usa salió de inscripción; después queda fijo y se duplica (la propuesta dice "el formato queda fijo una vez que empieza el torneo"). Del formato se editan reglas, categorías (código y género fijos una vez creadas), tipos de partido (agregar y quitar) y la plantilla de la serie (agregar y quitar). El fixture usa solo los equipos con lista aprobada, una fecha por semana, solo ida o ida y vuelta; los bonus se sortean por serie con la cantidad del formato.
- L13 (decision, agente; reversible): `FormAccion` ya no usa `action` del form: React 19 vacía los campos después de cada envío, también cuando la validación falla. Ahora los campos quedan si hay error y se vuelven a montar con los datos del servidor si sale bien.
- L14 (evidence, 2026-12-21): recorrida en Chrome headless: copia de "Estilo Uncas" queda completa; formato vacío "Relámpago" armado de cero (reglas, categoría con cupos invertidos rechazada y después aceptada, tipo singles, partido en la serie) queda completo; torneo "Relámpago de Verano" creado, dos equipos con capitán, fixture rechazado sin listas aprobadas, los capitanes envían, la organizadora aprueba y el fixture genera 1 serie y pasa a "en juego", visible en el sitio público. El otro organizador recibe 404 en el formato y en el torneo. `npm run verify`: 18/18 tests, typecheck, lint y build en verde.
