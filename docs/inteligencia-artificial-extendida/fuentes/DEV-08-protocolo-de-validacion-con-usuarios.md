# DEV-08 — Protocolo de validación con usuarios de las dos experiencias

Tareas, métricas y criterios para decidir si la separación mejora la usabilidad

10 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y pregunta

La evaluación heurística de DEV-06 y el diseño de DEV-07 son juicio experto de un evaluador. Este manuscrito define el estudio que decide si las experiencias separadas mejoran de verdad la usabilidad. Pregunta: frente a la consola única anterior, ¿las dos experiencias reducen el tiempo, los errores y la carga percibida en las tareas centrales de cada público? Hipótesis H1: el éxito de tareas sube y el tiempo baja en ambas experiencias. H2: la puntuación SUS (Brooke, 1996) es al menos 68 en cada una. No hay resultados: el estudio no se ha ejecutado.

Método propuesto: prueba de usabilidad moderada, comparativa entre la versión anterior (commit previo al PR 34) y la nueva, con asignación al azar del orden. Cinco participantes por experiencia para detectar los problemas principales (Nielsen y Landauer, 1993; Nielsen, 2000), y más si se quiere comparar estadísticamente. Perfiles: personal, personas sin perfil técnico que usan apps de bienestar; empresa, responsables de RR. HH. o dirección de pequeñas empresas.

Palabras clave: prueba de usabilidad, SUS, tasa de éxito, tiempo en tarea, carga percibida.

## 2. Tareas y métricas

Personal: T1 preguntarle al Coach cómo va su semana; T2 conectar un reloj o app de salud; T3 revocar el acceso de una aplicación a su información; T4 encontrar dónde ver su progreso. Empresa: T5 pedir al Coach el reporte de pausas activas; T6 ver el equipo y el bienestar agregado; T7 registrar una aplicación y obtener sus credenciales; T8 revocar un permiso de un asistente de IA.

Métricas por tarea: éxito (sí, con ayuda, no), tiempo hasta completar, errores (clics fuera de ruta o regresos), y dos preguntas posteriores de dificultad percibida (1 a 7). Por sesión: SUS completo y una pregunta abierta sobre palabras que no entendió. Se registra además cuántas veces la persona dice una palabra técnica sin entenderla, como indicador de carga extrínseca.

Criterios de aceptación: éxito de tareas de al menos 80% sin ayuda; SUS medio de al menos 68 en cada experiencia; cero tareas en las que se exponga a una persona jerga de desarrollador sin explicación; cualquier problema de gravedad 3 o mayor detectado se corrige antes de ampliar la audiencia.

## 3. Procedimiento, ética y análisis

Procedimiento: consentimiento informado y explicación de que se prueba la interfaz, no a la persona; entorno de pruebas con datos ficticios o la organización de prueba, nunca datos reales de empleados; pensamiento en voz alta; sesión de 30 a 40 minutos; grabación solo de pantalla y con permiso. Datos personales: ninguno más allá del perfil general; los resultados se reportan agregados.

Análisis: comparar éxito, tiempo y SUS entre versiones por experiencia con estadística descriptiva; con cinco participantes no se pretende significancia, solo detección de problemas y dirección del efecto. Los problemas hallados se clasifican con la escala de Nielsen y se enlazan al hallazgo de DEV-06 al que corresponden.

## 4. Limitaciones y referencias

Limitaciones: muestra pequeña; sesgo por moderador; el entorno de prueba no replica el uso real prolongado; sin medición de adopción en producción. Una mejora percibida no implica mejora de resultados de bienestar.

Referencias: Brooke, J. (1996). SUS: a quick and dirty usability scale. En Jordan et al. (eds.), Usability Evaluation in Industry, Taylor y Francis, 189-194. Nielsen, J. y Landauer, T. K. (1993). A mathematical model of the finding of usability problems. ACM INTERCHI '93, 206-213. Nielsen, J. (2000). Why you only need to test with 5 users. Alertbox, 19 de marzo de 2000. Nielsen y Molich (1990), Nielsen (1994) y Sweller (1988), como en DEV-06. Internas: DEV-06 y DEV-07.
