# Evaluación heurística de GoToGym Developers y rediseño por experiencias

Fecha: 10 de diciembre de 2026. Alcance: consola web `developers.gotogym.store` (frontend) en sus dos usos reales: una persona que quiere cuidar su bienestar y una empresa (RR. HH.) que consulta el bienestar agregado de su equipo y conecta sus sistemas.

## 1. Método y marco científico

Se hizo una evaluación heurística: se revisa la interfaz contra principios de usabilidad reconocidos y cada problema se clasifica por gravedad (escala de Nielsen: 0 sin problema, 1 cosmético, 2 menor, 3 mayor, 4 catastrófico). Se usaron tres trabajos como base:

1. Nielsen, J. y Molich, R. (1990). *Heuristic evaluation of user interfaces.* Proceedings of ACM CHI '90, 249-256. Es el método: inspección de la interfaz por evaluadores contra una lista de principios.
2. Nielsen, J. (1994). *Enhancing the explanatory power of usability heuristics.* Proceedings of ACM CHI '94, 152-158. Es la lista final de 10 heurísticas usada aquí: H1 visibilidad del estado, H2 correspondencia con el mundo real, H3 control y libertad, H4 consistencia y estándares, H5 prevención de errores, H6 reconocer en vez de recordar, H7 flexibilidad y eficiencia, H8 diseño estético y minimalista, H9 ayudar a reconocer y recuperarse de errores, H10 ayuda y documentación.
3. Sweller, J. (1988). *Cognitive load during problem solving: Effects on learning.* Cognitive Science, 12(2), 257-285. Es la teoría de la carga cognitiva: todo elemento que no ayuda a la tarea (jerga, opciones que no corresponden, mezcla de estilos) es carga extrínseca y empeora el desempeño. Respalda el pedido de quitar carga cognitiva.

Apoyo adicional para el tamaño de los menús: Hick, W. E. (1952), *On the rate of gain of information*, Quarterly Journal of Experimental Psychology, 4(1), 11-26: el tiempo de decisión crece con el número de opciones.

**Limitación honesta.** La evaluación la hizo un solo evaluador sobre el código y la interfaz desplegada. Nielsen y Molich (1990) muestran que un evaluador solo detecta una parte de los problemas, y que varios evaluadores encuentran más. Antes de dar el rediseño por validado hay que hacer una prueba con personas reales: unas cinco por cada experiencia (personal y empresa).

## 2. Hallazgo central

La consola es **una sola interfaz para dos públicos distintos**. Una persona que solo quiere hablar con su Coach veía "Developer Console", "OAuth 2.0 y consentimientos", "Servidor MCP", "Conectores ERP", códigos como `DATA_SOURCE_UNAVAILABLE` y una pestaña de "Aplicaciones". Una empresa veía el mismo marco visual, con la etiqueta "GYM y Entrenadores" en su cuenta. Es exactamente el caso que describe Sweller: carga extrínseca por contenido que no corresponde al usuario, y H2 y H4 de Nielsen incumplidas.

## 3. Hallazgos

| # | Hallazgo | Heurística | Gravedad | Estado |
|---|---|---|---|---|
| 1 | Una persona veía el panel "Estado de los servicios" con OAuth, PKCE, MCP, ERP y códigos de error técnicos | H2, H8, carga extrínseca | 3 | Corregido: solo lo ve la empresa |
| 2 | Misma consola, mismo nombre ("Developer Console") y mismo vocabulario para personas y empresas | H2, H4 | 3 | Corregido: dos experiencias con identidad y vocabulario propios |
| 3 | No se sabía en qué espacio se estaba: el encabezado nunca decía la organización | H1 | 3 | Corregido: la empresa muestra su nombre y la marca "Empresa"; la persona ve "Mi bienestar" |
| 4 | Encabezado claro sobre un lienzo oscuro en el inicio del Coach: dos lenguajes visuales en una pantalla | H4 | 2 | Corregido: el inicio del Coach usa encabezado oscuro |
| 5 | Etiqueta de rol incorrecta: una empresa aparecía como "GYM y Entrenadores" | H2, H1 | 2 | Corregido: "Cuenta de empresa" y "Mi cuenta" |
| 6 | Menú con 5 o 6 entradas, incluida "Documentación" y una entrada técnica para personas | H8, Hick | 2 | Corregido: 4 entradas por experiencia, y la documentación pasa a empresa |
| 7 | Pestaña "Aplicaciones" (credenciales OAuth) visible para personas | H5, H8 | 2 | Corregido: solo empresa |
| 8 | Insignia "Production" para todos, en inglés | H2, H8 | 1 | Corregido: solo empresa, "Producción" |
| 9 | Sin `aria-current` en el menú, foco poco visible y selector de espacio con estilos en línea | H4, H7, accesibilidad | 2 | Corregido en menú y selector |
| 10 | Textos sin tilde ("Cerrar sesion", "Catalogo") | H4 | 1 | Corregido en los puntos tocados |
| 11 | Mensajes de error sin acción para recuperarse ("No se pudieron cargar...") | H9 | 2 | Pendiente: agregar "Reintentar" |
| 12 | Una cuenta que es dueña de empresa no puede abrir el espacio personal desde la interfaz | H3 | 3 | Pendiente: requiere decidir que el rol de empresa también tenga espacio personal |
| 13 | Tarjetas claras dentro de un marco oscuro en "Mis conexiones" | H4 | 1 | Pendiente |

## 4. Rediseño: dos experiencias

**Personal, "Mi bienestar".** Oscura, cálida y tranquila (turquesa y dorado). Menú de cuatro entradas: Inicio (Quantum Coach), Mi progreso, Mis dispositivos y Mis conexiones. En Mis conexiones solo hay "Conexiones" y "Permisos", en palabras de bienestar. No aparecen API, aplicaciones, documentación técnica ni la palabra "Developers".

**Empresa, "for Business".** Sobria y profesional (azul marino y dorado), con el nombre de la organización y la marca "Empresa" siempre visibles. Menú de cuatro entradas: Inicio (Quantum Coach de RR. HH.), Mi organización (Equipo y Bienestar), Integraciones y API (Conexiones, Aplicaciones y Permisos) y Documentación. Mantiene el estado de los servicios y las herramientas de integración.

**Cuándo ve cada persona cada experiencia.** La experiencia sale del contexto de la cuenta, no se elige a mano: sin empresa, solo la personal; con una empresa activa, la de empresa; y si una persona tiene ambas, un selector Personal/Empresarial en la barra lateral.

**Principios aplicados.** Un vocabulario por público (H2); una identidad visual por experiencia y coherente dentro de cada una (H4); el espacio actual siempre a la vista (H1); menos opciones y solo las que sirven a la tarea (H8, Hick, Sweller).

## 5. Cómo se validó

- Pruebas automáticas (`frontend/src/__tests__/experiences.test.tsx` y `workspaceNav.test.tsx`): vocabulario, menús, pestañas y marcas de cada experiencia.
- Revisión visual de ambas experiencias en una versión local con una sesión de prueba.
- Pendiente: prueba de usabilidad con personas reales, y medir tiempo y errores en tres tareas por experiencia. Para la personal: hablar con el Coach, conectar un dispositivo y revocar un permiso. Para la empresa: consultar el reporte de pausas activas, ver el equipo y registrar una aplicación.
