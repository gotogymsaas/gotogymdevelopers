# DEV-06 — Evaluación heurística y carga cognitiva de la consola Developers

Diagnóstico de usabilidad con Nielsen, Sweller y Hick para separar la experiencia personal de la empresarial

10 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y pregunta de investigación

La consola web de GoToGym Developers sirve hoy a dos públicos con necesidades distintas: una persona que quiere hablar con su Quantum Coach y cuidar su bienestar, y una organización que consulta el bienestar agregado de su equipo y conecta sus sistemas (ERP, asistentes de IA). La pregunta es qué problemas de usabilidad produce que ambos usen la misma interfaz y el mismo vocabulario. La hipótesis H1 sostiene que gran parte de los problemas graves proviene de mezclar los dos públicos en una sola interfaz, y que separar las experiencias reduce la carga cognitiva extrínseca de cada grupo. La hipótesis H2 sostiene que el número de opciones del menú y la jerga técnica visible a personas sin perfil técnico elevan el tiempo de decisión y los errores. No se ha medido ninguna de las dos con usuarios; este manuscrito es el diagnóstico y el protocolo de partida (ver DEV-08).

Método: evaluación heurística (Nielsen y Molich, 1990) con las 10 heurísticas de Nielsen (1994), sobre la interfaz desplegada y el código del frontend. Cada problema se clasificó con la escala de gravedad de Nielsen: 0 sin problema, 1 cosmético, 2 menor, 3 mayor, 4 catastrófico. La carga cognitiva extrínseca se interpretó con Sweller (1988) y el tamaño de los menús con Hick (1952). Un único evaluador, sobre la interfaz y el código; no hay pruebas con usuarios.

Hallazgos: 13 problemas, cuatro de gravedad 3, seis de gravedad 2 y tres de gravedad 1. El más importante: una persona sin perfil técnico veía en "Mis conexiones" un panel con OAuth, PKCE, MCP, ERP y códigos como DATA_SOURCE_UNAVAILABLE, bajo el nombre "Developer Console". Una empresa aparecía con la etiqueta de rol "GYM y Entrenadores". El inicio del Coach mezclaba un encabezado claro con un lienzo oscuro.

Palabras clave: heurísticas de Nielsen, carga cognitiva, ley de Hick, experiencia adaptativa, B2C, B2B.

## 2. Marco: heurísticas y carga cognitiva

Nielsen y Molich (1990) proponen la inspección de la interfaz por evaluadores contra principios de usabilidad; Nielsen (1994) consolida la lista de diez usada aquí: H1 visibilidad del estado del sistema, H2 correspondencia con el mundo real, H3 control y libertad del usuario, H4 consistencia y estándares, H5 prevención de errores, H6 reconocer en vez de recordar, H7 flexibilidad y eficiencia, H8 diseño estético y minimalista, H9 ayudar a reconocer, diagnosticar y recuperarse de errores, H10 ayuda y documentación.

La teoría de la carga cognitiva (Sweller, 1988) distingue la carga intrínseca de la tarea de la extrínseca, producida por cómo se presenta la información. Todo elemento que no sirve a la tarea de la persona, como jerga que no entiende, opciones que no le corresponden o dos estilos visuales en una pantalla, es carga extrínseca. La ley de Hick (1952) indica que el tiempo de decisión crece con el número de alternativas, por lo que un menú pensado para otro público añade costo sin beneficio.

Interpretación para este caso: el contenido de integración (OAuth, MCP, ERP, aplicaciones) es carga intrínseca para un integrador y carga extrínseca pura para una persona que solo quiere hablar con su Coach. La separación de experiencias convierte lo extrínseco de cada grupo en ausente.

## 3. Inventario de hallazgos

| # | Hallazgo | Heurística | Gravedad |
|---|---|---|---|
| 1 | Una persona ve el estado de servicios con OAuth, PKCE, MCP, ERP y códigos de error técnicos | H2, H8, carga extrínseca | 3 |
| 2 | Misma consola, mismo nombre y mismo vocabulario para personas y empresas | H2, H4 | 3 |
| 3 | El encabezado nunca dice en qué espacio se está ni qué organización | H1 | 3 |
| 4 | Encabezado claro sobre lienzo oscuro en el inicio del Coach | H4 | 2 |
| 5 | Etiqueta de rol incorrecta: empresa como "GYM y Entrenadores" | H2, H1 | 2 |
| 6 | Menú de 5 o 6 entradas, con documentación y una entrada técnica para personas | H8, Hick | 2 |
| 7 | Pestaña "Aplicaciones" (credenciales OAuth) visible para personas | H5, H8 | 2 |
| 8 | Insignia "Production" para todos, en inglés | H2, H8 | 1 |
| 9 | Menú sin aria-current, foco poco visible y selector de espacio con estilos en línea | H4, H7, accesibilidad | 2 |
| 10 | Textos sin tilde ("Cerrar sesion", "Catalogo") | H4 | 1 |
| 11 | Errores sin acción de recuperación ("No se pudieron cargar...") | H9 | 2 |
| 12 | Una cuenta dueña de empresa no puede abrir su espacio personal | H3 | 3 |
| 13 | Tarjetas claras dentro de un marco oscuro en "Mis conexiones" | H4 | 1 |

Evidencia: frontend/components/layout/AppSidebar.tsx, AppHeader.tsx, SectionTabs.tsx, components/sections/IntegrationsMarketplaceSection.tsx, ServiceStatusPanel.tsx y la interfaz desplegada en developers.gotogym.store (9 de diciembre de 2026).

## 4. Limitaciones, aceptación y referencias

Limitaciones: un solo evaluador (Nielsen y Molich encuentran que un evaluador aislado detecta una fracción de los problemas, por lo que se recomienda más de uno); no hay datos de uso; la gravedad es un juicio experto. No se afirma que el rediseño mejore la usabilidad: eso lo decide DEV-08.

Criterio de aceptación del diagnóstico: cada hallazgo de gravedad 2 o mayor tiene un cambio trazable en DEV-07 y una prueba automática o una tarea de usuario en DEV-08.

Referencias: Nielsen, J. y Molich, R. (1990). Heuristic evaluation of user interfaces. ACM CHI '90, 249-256. Nielsen, J. (1994). Enhancing the explanatory power of usability heuristics. ACM CHI '94, 152-158. Sweller, J. (1988). Cognitive load during problem solving: Effects on learning. Cognitive Science, 12(2), 257-285. Hick, W. E. (1952). On the rate of gain of information. Quarterly Journal of Experimental Psychology, 4(1), 11-26. Nielsen, J. y Landauer, T. K. (1993). A mathematical model of the finding of usability problems. ACM INTERCHI '93, 206-213. Internas: docs/inteligencia-artificial-extendida DEV-03 (identidad y experiencia adaptativa) y DEV-04 (Coach RRHH).
