# DEV-10 — Resultados de la auditoría visual y funcional: mediciones antes y después

Verificación de las correcciones de DEV-09 en Developers, la App y la tienda

10 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y pregunta

DEV-09 propuso que pocas causas recurrentes explican la mayor parte de las fallas visuales y funcionales de las tres superficies web, y fijó criterios de aceptación. Este manuscrito mide si las correcciones los cumplen. La hipótesis H1 (pocas causas explican la mayoría) se sostiene en lo medido: tres causas, el botón y las reglas de texto de Developers, el bloqueo de zoom y las imágenes de la App, y los metadatos de búsqueda, mueven casi todos los puntajes. La hipótesis H2 (un conjunto mínimo de reglas evita que reaparezcan) no se puede evaluar todavía: exige repetir la medición con el tiempo.

Método: las mismas 9 direcciones y los mismos formatos (móvil y escritorio) con Lighthouse 12 antes de los cambios y después de desplegarlos, y el mismo rastreador con navegador real de 70 páginas en tres anchos (375, 768 y 1366 píxeles). Las pruebas se repitieron en una máquina sin otras tareas pesadas. Las pantallas de Developers con sesión se probaron en un servidor local con una sesión de prueba, en 36 combinaciones de pantalla, experiencia y ancho.

Resultados: accesibilidad de Lighthouse de 96 o más en las 9 direcciones (antes entre 89 y 100); SEO de Developers de 82 a 83 a 92 a 100; cero fallas de zoom bloqueado, de contraste, de robots.txt inválido y de campos sin etiqueta en Lighthouse; cero desbordamiento horizontal en el rastreo; rendimiento de Solutions de 83 a 95 en móvil. Quedan pendientes el CSS bloqueante y el JavaScript sin usar de la App, los objetivos táctiles menores de 24 píxeles en enlaces sueltos, un error 401 en una página privada abierta sin sesión y la validación con personas.

Palabras clave: Lighthouse, accesibilidad, rendimiento, replicación, mediciones antes y después.

## 2. Mediciones

Lighthouse, rendimiento, accesibilidad, buenas prácticas y SEO, antes y después:

| Dirección | Formato | Antes | Después |
|---|---|---|---|
| developers /  | móvil | 99, 96, 96, 83 | 99, 100, 100, 100 |
| developers /login | móvil | 99, 100, 96, 83 | 99, 100, 100, 92 |
| developers /docs | móvil | 99, 94, 96, 82 | 99, 100, 100, 92 |
| app / | móvil | 90, 89, 100, 69 | 94, 96, 100, 69 |
| app inicio de sesión | móvil | 92, 89, 100, 69 | 93, 96, 100, 69 |
| app Solutions | móvil | 83, 95, 100, 100 | 95, 100, 100, 100 |
| app Employees | móvil | 78, 94, 100, 100 | 82, 100, 100, 100 |
| app EmployeesSignup | móvil | 92, 89, 100, 54 | 94, 100, 100, 63 |
| tienda / | móvil | sin dato (la herramienta falló) | 92, 100, 100, 100 |

En escritorio los resultados van en la misma dirección (por ejemplo Employees de 76 a 85 en rendimiento y de 94 a 100 en accesibilidad). El SEO de 69 y 63 de la App corresponde a páginas de ingreso y registro marcadas a propósito para no indexarse.

Fallas por tipo, en ejecuciones de página y formato: zoom bloqueado de 10 a 0; contraste insuficiente de 2 a 0; robots.txt inválido de 6 a 0; errores de consola de 6 a 0 en Lighthouse; campos sin etiqueta de 2 a 0; páginas sin descripción de 8 a 0; objetivos táctiles de 4 a 2. Sin cambio: CSS bloqueante (16), JavaScript sin usar (10) y entrega de imágenes (13).

Rastreo con navegador real (70 páginas, tres anchos): desbordamiento horizontal en móvil de 1 a 0 páginas; zoom bloqueado de 1 a 0; páginas sin descripción de 8 a 1 (la restante es la página de Microsoft a la que redirige el acceso); campos sin etiqueta de 144 a 2; páginas con texto menor de 11 píxeles de 54 a 7; páginas con objetivos táctiles menores de 24 píxeles de 66 a 56 (184 a 156 elementos); errores de consola de 8 a 2 (queda un 401 de una página privada abierta sin sesión, y un 404 del icono de Microsoft, ajeno). Enlaces con error: 9 de 10 restantes son 403 de editoriales científicas que bloquean a los robots, no enlaces rotos; el único enlace roto real (SoundCloud) se retiró.

Developers con sesión, pantalla de 375 píxeles: antes la barra lateral quedaba fuera de pantalla sin forma de abrirla y el encabezado medía 540 píxeles; después el ancho del documento coincide con la pantalla en las pantallas probadas y el menú abre, cierra con Escape, al navegar y al cambiar de espacio. Una cuenta de empresa real abrió su espacio personal en producción.

Una medición intermedia mostró una caída aparente de rendimiento en Employees (de 78 a 31). Se descartó como efecto de los cambios con una comparación local de la versión anterior y la nueva sobre las mismas condiciones (LCP de 10,4 y 10,2 segundos, puntaje de 70 a 74 en ambas). La causa real del rendimiento bajo eran cinco imágenes de 2,1 MB incrustadas en archivos SVG; al recomprimirlas a 570 KB, en la prueba local el LCP de Employees bajó de 10,4 a 4,5 segundos.

## 3. Aceptación frente a DEV-09, pendientes y referencias

Criterios de DEV-09: ninguna falla de contraste ni de zoom bloqueado, cumplido. Cero desbordamiento horizontal en 375 píxeles, cumplido en las páginas rastreadas y en las pantallas de Developers probadas. Accesibilidad de Lighthouse de al menos 95, cumplido (mínimo 96). SEO de al menos 90 en las páginas indexables, cumplido en Developers (92 a 100) y en las páginas públicas de Business (100); las de ingreso y registro no deben indexarse. Aviso de consentimiento de no más de un tercio de la pantalla, cumplido (App 17 %, antes 21 %, con botones de 44 píxeles; tienda 31 %). Cero errores de consola en páginas públicas, parcial: queda un 401 al abrir Configuración sin sesión.

Pendientes: (1) CSS bloqueante, JavaScript sin usar y entrega de imágenes en las páginas de la App; (2) objetivos táctiles menores de 24 píxeles en enlaces sueltos y texto menor de 11 píxeles en 7 páginas; (3) la página Configuración abierta sin sesión debería redirigir al ingreso en vez de pedir datos que responden 401; (4) las pantallas con sesión de la App y de la tienda no se auditaron de forma automática; (5) la tienda mantiene un aviso de cookies de 31 % del alto móvil; (6) no hay pruebas con personas, que es el estudio de DEV-08.

Limitaciones: Lighthouse varía entre ejecuciones (de unos 3 a 10 puntos de rendimiento, y más con caché fría), por lo que un cambio pequeño no es concluyente; un puntaje alto no equivale a buena experiencia; la gravedad es juicio experto; no se midió con lectores de pantalla.

Referencias: las de DEV-06, DEV-07 y DEV-09; Google, Lighthouse y Core Web Vitals (LCP de 2,5 segundos o menos como umbral bueno); W3C, WCAG 2.2. Internas: DEV-09 y DEV-08.
