# Plataforma de torneos interclubes de tenis: propuesta

Documento original: https://claude.ai/artifact/Uam2CLK7WniB28sGgt4Y74 (copia del 2026-12-21).

Una plataforma web para que los organizadores armen y gestionen torneos interclubes de tenis por equipos. Los capitanes cargan sus planteles y resultados desde el celular, y el público sigue fixture, posiciones y estadísticas en un sitio abierto.

Cada torneo define sus propias reglas al crearse: categorías, partidos por serie, puntuación, límites por jugador y formato de competencia. Así la misma plataforma sirve para torneos muy distintos, sin programar nada nuevo para cada uno.

## Perfiles de usuario

| Perfil | Acceso | Qué hace |
| --- | --- | --- |
| Organizador | Usuario y contraseña | Crea torneos y define sus reglas, da de alta equipos y capitanes, arma el fixture, valida listas de buena fe, resuelve diferencias en resultados, aplica sanciones |
| Capitán / subcapitán | Link de acceso por mail o WhatsApp, sin contraseña | Carga la lista de buena fe de su equipo, registra los resultados de sus partidos y confirma los que carga el rival |
| Público | Sin registro | Ve fixture, resultados, posiciones, equipos, perfiles de jugadores, estadísticas y cuadro de playoffs |

La plataforma es multi-organizador: cada organizador tiene su propio espacio con sus torneos, formatos, equipos y usuarios, y no ve la información de los demás.

## Torneos configurables

El organizador define un **formato** al crear el torneo. El formato es reutilizable: para la próxima edición se duplica y se ajusta. También se puede partir de un modelo predefinido (por ejemplo, 7 categorías, 25 partidos por serie y serie cerrada en 140 puntos).

| Qué se configura | Opciones |
| --- | --- |
| Categorías | Nombre, género, nivel, mínimo y máximo de jugadores, suplentes |
| Tipos de partido | Singles o dobles; para cada lugar, qué género y qué categorías se aceptan (ej. Mixto B: caballero 4ta o 5ta + dama B o C) |
| Serie | Cantidad de partidos, día y horario de cada uno, partidos bonus, partidos definidos por sorteo |
| Puntuación | Puntos por partido ganado, bonus y W.O.; serie completa o cerrada al llegar a un puntaje |
| Desempates | Criterios y su orden: series ganadas, puntos, diferencia de sets, diferencia de games, resultado entre los equipos |
| Límites por jugador | Máximo de partidos por serie (por categoría, con excepciones), cuántas categorías puede subir |
| Formato de partido | Sets, tie-break, punto de oro, súper tie-break (para validar los scores cargados) |
| Plantel | Plazo para sumar jugadores, reemplazos por lesión permitidos |
| Competencia | Zonas, ida o ida y vuelta, clasificados por zona, cruces de playoffs, fechas libres |

El formato queda fijo una vez que empieza el torneo. Después solo se pueden cambiar datos que no alteran resultados, como horarios. Las reglas del tenis en sí no son configurables: cada partido tiene 1 o 2 jugadores por lado, se juega a sets y lo gana uno de los dos equipos.

## Módulos del sistema

| Módulo | Qué resuelve | Quién lo usa |
| --- | --- | --- |
| Formatos y reglas | Define cómo es cada torneo y valida que todo lo cargado las cumpla | Organizador |
| Jugadores | Un registro único por jugador (identificado por DNI o teléfono), con su categoría en cada torneo e historial | Organizador, capitanes |
| Equipos e inscripción | Lista de buena fe, capitán y subcapitán, altas, bajas, reemplazos por lesión, estado de la inscripción | Capitanes, organizador |
| Competencia | Zonas, fixture automático y editable, fechas, playoffs con cuadro generado desde la tabla | Organizador |
| Series y resultados | Los partidos de cada serie, quién jugó cada uno, scores, W.O., suspendidos y reprogramados | Capitanes, organizador |
| Posiciones y estadísticas | Tabla con desempates, estadísticas por jugador, pareja, equipo y categoría, todo calculado automáticamente | Público |
| Sitio público | Fixture, resultados, posiciones, equipos, perfiles y playoffs, pensado para celular y con filtros en escritorio | Público |
| Gestión | Sanciones, avisos a capitanes, historial de cambios (quién cargó o modificó cada dato) | Organizador |

Un jugador puede participar en torneos de distintos organizadores al mismo tiempo, con una inscripción y una categoría distinta en cada uno. Dentro de un mismo torneo solo puede estar en un equipo. Cada organizador ve únicamente las inscripciones, categorías y estadísticas de sus propios torneos.

## Flujos principales

**Antes del torneo**

1. El organizador crea el torneo eligiendo o armando un formato.
2. Da de alta los equipos y envía a cada capitán su link de acceso.
3. Cada capitán carga su lista de buena fe antes del inicio del torneo (o importa el plantel de una edición anterior).
4. El organizador valida cada lista: la aprueba o pide cambios. Un equipo queda habilitado solo con su lista aprobada.
5. El organizador genera el fixture y lo ajusta si hace falta.

**Durante cada fecha**

1. Si el formato tiene bonus o partidos por sorteo, el organizador los sortea desde la app y los capitanes reciben el aviso.
2. Al terminar cada partido, un capitán carga el resultado: quién jugó, ganador y score por sets. La app valida que el score sea posible según el formato.
3. El capitán rival lo confirma. Si no responde en el plazo configurado, queda confirmado automáticamente. Si hay desacuerdo, decide el organizador.
4. Posiciones, estadísticas y sitio público se actualizan con cada resultado confirmado.

**Cambios durante el torneo**

Altas posteriores, reemplazos por lesión y ascensos de categoría los solicita el capitán y los aprueba el organizador, dentro de los plazos del formato. Las sanciones las registra el organizador y se respetan automáticamente.

**Playoffs**

La app arma el cuadro según la tabla final y, si el formato lo indica, da por terminada la serie cuando un equipo alcanza el puntaje definido.

## Modelo de datos

| Grupo | Entidad | Qué guarda |
| --- | --- | --- |
| Cuenta | Organizador | Nombre, ciudad, logo, usuarios. Todo lo demás pertenece a un organizador |
| Cuenta | Usuario | Mail o teléfono, rol (organizador, capitán, subcapitán), equipo |
| Configuración | Formato | Puntuación, cierre de serie, desempates, formato de partido |
| Configuración | Categoría | Nombre, género, nivel, cupos, suplentes, máximo de partidos por serie |
| Configuración | Tipo de partido | Singles o dobles; género y categorías aceptadas en cada lugar |
| Configuración | Plantilla de serie | Lista de partidos con día, horario y tipo; bonus y lugares por sorteo |
| Configuración | Regla de excepción | Cambio puntual a un límite bajo una condición |
| Competencia | Torneo | Nombre, temporada, formato, estado (borrador, inscripción, en juego, terminado) |
| Competencia | Fase y zona | Zona o eliminatoria, equipos, clasificados |
| Competencia | Fecha y serie | Fin de semana; cruce entre dos equipos, sede, bonus sorteados, estado |
| Competencia | Partido | Horario, cancha, jugadores de cada lado, estado, ganador, sets, quién lo cargó y quién lo confirmó |
| Competencia | Sanción | Jugador o equipo, tipo, fechas, motivo |
| Personas | Jugador | Datos personales, DNI o teléfono, foto; único en la plataforma |
| Personas | Club | Nombre, ciudad, canchas |
| Personas | Equipo | Un club en un torneo (un club puede tener más de un equipo) |
| Personas | Inscripción | Jugador en un equipo: categoría, rol, suplente, estado (activo, ascendido, lesionado, reemplazado, sancionado) |

Posiciones, estadísticas y rankings no se guardan: se calculan a partir de los partidos, así siempre están al día. Cada cambio queda registrado en un historial.

## Alcance

**Incluye:** todo lo descripto en los módulos y flujos anteriores.

**No incluye:**

- Transmisión en vivo (streaming) ni resultados punto a punto. Cada resultado aparece cuando el partido termina y se carga.
- Cobro de inscripciones. Los pagos se gestionan con Paily, fuera de la plataforma de torneos.
- Servicios del evento como encordado, fotografía o premios de sponsors.

## Plan por etapas

| Etapa | Incluye |
| --- | --- |
| 1. Base | Organizadores y torneos configurables con modelo predefinido, equipos, lista de buena fe con validación, fixture, carga y confirmación de resultados por capitanes (con jugadores de cada partido), posiciones, estadísticas y sitio público |
| 2. Formaciones | El capitán carga la formación de cada serie antes de jugarla, a ciegas y con hora límite. La app valida límites por jugador, categorías y restricciones de mixtos. Planilla imprimible de la serie |
| 3. Valor agregado | Disponibilidad de jugadores por fin de semana, sugerencia automática de formación, imagen para compartir resultados en redes, avisos por WhatsApp o mail, ranking interno de jugadores para validar categorías, premios individuales |

## Tecnología

- **Aplicación web instalable en el celular** (PWA), sin pasar por tiendas de aplicaciones. Una sola versión para celular y escritorio.
- **Next.js** para la aplicación y el sitio público.
- **Supabase** (base de datos PostgreSQL) para datos, acceso sin contraseña para capitanes y permisos por organizador y equipo.
- **Hosting en Vercel.** Los planes iniciales de Vercel y Supabase cubren el arranque con costo bajo o nulo, y escalan a medida que se suman organizadores.
