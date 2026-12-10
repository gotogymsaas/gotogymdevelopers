# DEV-09 — Evaluación visual y funcional de todas las superficies y sistema de diseño común

Auditoría medida de Developers, la App y la tienda, con criterios de diseño de interfaces y accesibilidad

10 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y pregunta de investigación

GoToGym tiene tres superficies web con identidad parecida pero construidas por separado: Developers (React), la App (páginas estáticas en app.gotogym.store) y la tienda (Django en shop.gotogym.store). La pregunta es qué fallas visuales y funcionales hay en conjunto y si un conjunto pequeño de causas recurrentes las explica. La hipótesis H1 sostiene que pocas causas repetidas (zoom bloqueado, objetivos táctiles pequeños, contraste, ortografía del texto visible, avisos de consentimiento que tapan contenido y metadatos de búsqueda ausentes) explican la mayor parte de los defectos medibles. La hipótesis H2 sostiene que un sistema de diseño mínimo común, con tamaños, contraste y reglas de texto, evita que reaparezcan. Se contrasta en DEV-10 con mediciones antes y después.

Método: (1) auditoría automatizada con Lighthouse 12 en 9 direcciones y dos formatos (móvil y escritorio), 18 mediciones, con rendimiento, accesibilidad, buenas prácticas y SEO; (2) rastreo con un navegador real (Chrome) de 100 páginas públicas en tres anchos (375, 768 y 1366 píxeles), con detección de errores de consola, solicitudes fallidas, desbordamiento horizontal, imágenes rotas, campos sin etiqueta, objetivos táctiles menores de 24 píxeles, texto menor de 11 píxeles y comprobación de enlaces; (3) revisión visual de capturas móviles de cada página. Solo se evaluó lo público: las pantallas con sesión se revisaron a mano. No hay pruebas con usuarios.

Hallazgos principales: Developers 94 a 100 en accesibilidad pero 82 a 83 en SEO; la App 89 a 95 en accesibilidad, 54 a 69 en SEO en las páginas de ingreso y registro, y rendimiento de 76 a 83 en las páginas de Business; la tienda 99 a 100 en escritorio y sin errores en 30 páginas. Defectos reales: el botón principal de la portada de Developers mostraba texto casi blanco sobre turquesa por una regla de especificidad; el texto visible de Developers carecía de tildes y eñes en decenas de cadenas; las páginas de Business bloquean el zoom; una página de la App se desborda a 474 píxeles en un teléfono de 375; las páginas públicas llaman a un servicio que responde 401; los avisos de cookies y analítica ocupan entre 21 % y 31 % del alto de un teléfono, y los botones del aviso de la App miden 34 píxeles. Con sesión iniciada, Developers no tenía navegación en teléfonos y su encabezado desbordaba la pantalla.

Palabras clave: diseño visual, primera impresión, accesibilidad, objetivos táctiles, sistema de diseño, auditoría web.

## 2. Marco de diseño visual y accesibilidad

Primera impresión. Lindgaard, Fernandes, Dudek y Brown (2006) muestran que las personas forman un juicio estético de una página en 50 milisegundos y que ese juicio se mantiene estable; por eso lo primero visible (portada, aviso de consentimiento, botón principal) pesa más que su aparición en una lista de defectos. Un aviso que tapa un tercio de la pantalla móvil, o un botón principal ilegible, daña justo ese primer juicio.

Estética y usabilidad percibida. Kurosu y Kashimura (1995) y Tractinsky (1997) encuentran asociación entre la estética percibida y la usabilidad percibida. Reinecke et al. (2013) vinculan la primera impresión con la complejidad visual y la variedad de color percibidas. Consecuencia práctica: coherencia de color y tipografía entre superficies, y poca densidad en la primera pantalla.

Objetivos táctiles. La ley de Fitts (1954) vincula el tiempo de apuntado con el tamaño y la distancia del objetivo. WCAG 2.2, criterio 2.5.8, exige al menos 24 por 24 píxeles CSS (o espacio equivalente) y las guías de Apple y de Material Design recomiendan 44 puntos y 48 dp para móvil.

Contraste y zoom. WCAG 2.2 criterio 1.4.3 pide una relación de contraste de 4,5 a 1 para texto normal, y el criterio 1.4.4 permite ampliar el texto hasta el 200 % sin perder contenido, lo que bloquea `user-scalable=no`. Guías prácticas de diseño de interfaces (Wathan y Schoger, 2018) coinciden en jerarquía clara, espaciado en escala fija y estados visibles.

Heurísticas generales de Nielsen (1994) y carga cognitiva de Sweller (1988), ya usadas en DEV-06, aplican aquí a coherencia (H4), correspondencia con el mundo real (H2, incluida la ortografía del texto visible) y recuperación de errores (H9).

## 3. Inventario de hallazgos y sistema de diseño mínimo

| # | Superficie | Hallazgo | Evidencia | Gravedad |
|---|---|---|---|---|
| 1 | Developers | Botón principal de portada ilegible: texto casi blanco sobre turquesa (regla `.gtg-home a` con más especificidad que el botón) | Lighthouse, color-contrast | 3 |
| 2 | Developers | Texto visible sin tildes ni eñes en cerca de cien cadenas (diseno, tecnologia, informacion, sueno...) | Revisión de código y capturas | 2 |
| 3 | Developers | robots.txt devuelve la página de la aplicación (inválido), sin descripción, favicon 404 | Lighthouse SEO 82 a 83 y rastreo | 2 |
| 4 | Developers | Enlaces de la documentación con área táctil menor de 24 píxeles | Lighthouse target-size | 2 |
| 5 | App | Zoom bloqueado (`user-scalable=no`) en las páginas de Business | Lighthouse meta-viewport | 3 |
| 6 | App | Una página se desborda horizontalmente (474 sobre 375 píxeles) | Rastreo móvil | 3 |
| 7 | App | Páginas públicas piden `api/chat/ui-config/` sin sesión y reciben 401 | Consola en 6 páginas | 2 |
| 8 | App | Aviso de analítica de Microsoft Clarity ocupa 21 % del alto de un teléfono (174 de 812 píxeles) y sus botones miden 34 píxeles, bajo los 44 recomendados | Medición móvil | 2 |
| 9 | App | Faltan descripciones en 4 páginas; campo trampa sin etiqueta; enlace de SoundCloud responde 404 | Rastreo y Lighthouse | 1 |
| 10 | App | Rendimiento 76 a 83 en las páginas de Business (CSS bloqueante e imágenes pesadas) | Lighthouse | 2 |
| 11 | Tienda | Aviso de cookies ocupa 31 % del alto móvil (por diseño, con las acciones visibles); texto de 10 y 11 píxeles; tres campos de archivo ocultos sin etiqueta | Rastreo y medición | 1 |
| 12 | Todas | Objetivos táctiles menores de 24 píxeles en enlaces de pie y de texto | Rastreo, 66 de 70 páginas | 2 |
| 13 | Developers con sesión | En teléfonos la barra lateral quedaba fuera de pantalla y no había forma de abrirla: sin navegación entre secciones | Prueba en 375 píxeles (menú a -300 píxeles, sin control que lo abra) | 4 |
| 14 | Developers con sesión | El encabezado medía 540 píxeles en una pantalla de 375 y el contenido quedaba cortado a la derecha | Prueba en 375 píxeles en 6 de 8 pantallas | 3 |

Sistema de diseño mínimo común (reglas medibles): texto mínimo de 12 píxeles; contraste de al menos 4,5 a 1 para texto normal; objetivos táctiles de al menos 24 píxeles (44 en las acciones principales de móvil); nunca bloquear el zoom; avisos de consentimiento no mayores de un tercio del alto de la pantalla en móvil, con las acciones siempre visibles y de al menos 44 píxeles; todo campo con etiqueta; todo texto visible con ortografía correcta; cada página con título, descripción y una sola portada h1; colores de marca como roles (turquesa para acción y acento, dorado para énfasis, fondo casi negro) y enlaces con estado de foco visible.

## 4. Implementación, aceptación y referencias

Implementación: se corrigen las causas en cada repositorio con cambios pequeños y trazables, y se repiten las mismas mediciones (DEV-10). Developers: especificidad del botón, ortografía, robots, sitemap, favicon, metadatos, áreas táctiles, menú en cajón para teléfonos con fondo, cierre con Escape y cierre de sesión, y encabezado compacto. App: viewport, descripciones, desbordamiento, llamada sin sesión, aviso compacto con botones de 44 píxeles, áreas táctiles, enlace roto y etiqueta del campo trampa. Tienda: tamaño mínimo de texto y etiquetas (el aviso de cookies se mantiene por diseño).

Criterios de aceptación: ninguna falla de contraste ni de zoom bloqueado en las páginas medidas; cero desbordamiento horizontal en 375 píxeles; cero errores de consola en páginas públicas; accesibilidad de Lighthouse de al menos 95 y SEO de al menos 90 en las páginas indexables; el aviso de consentimiento no supera un tercio de la pantalla móvil ni tapa botones principales.

Limitaciones: la automatización detecta solo una parte de los problemas de accesibilidad; no se midió con lectores de pantalla ni con personas; las pantallas con sesión no se rastrearon de forma automática; la gravedad es juicio experto. Un puntaje alto de Lighthouse no equivale a buena experiencia.

Referencias: Lindgaard, G., Fernandes, G., Dudek, C. y Brown, J. (2006). Attention web designers: You have 50 milliseconds to make a good first impression! Behaviour and Information Technology, 25(2), 115-126. Tractinsky, N. (1997). Aesthetics and apparent usability: Empirically assessing cultural and methodological issues. ACM CHI '97, 115-122. Reinecke, K. et al. (2013). Predicting users' first impressions of website aesthetics with a quantification of perceived visual complexity and colorfulness. ACM CHI '13, 2049-2058. Kurosu, M. y Kashimura, K. (1995). Apparent usability vs. inherent usability. ACM CHI '95 Companion, 292-293. Fitts, P. M. (1954). The information capacity of the human motor system in controlling the amplitude of movement. Journal of Experimental Psychology, 47(6), 381-391. W3C (2023). Web Content Accessibility Guidelines 2.2: criterios 1.4.3, 1.4.4 y 2.5.8. Wathan, A. y Schoger, S. (2018). Refactoring UI. Apple, Human Interface Guidelines (objetivos de 44 puntos); Google, Material Design 3 (objetivos de 48 dp). Nielsen (1994) y Sweller (1988), como en DEV-06. Internas: DEV-06, DEV-07 y DEV-08.
