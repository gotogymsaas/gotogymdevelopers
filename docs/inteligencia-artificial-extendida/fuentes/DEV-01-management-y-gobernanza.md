# DEV-01 — Management y gobernanza de la inteligencia artificial extendida

Modelo de plataforma, decisiones de inversión y control de capacidades

03 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y pregunta de investigación

GoToGym Developers debe ser la plataforma de gestión e interoperabilidad tecnológica de todo el ecosistema GoToGym: personas, organizaciones e integradores. Su propósito no es replicar la App, sino extender la inteligencia existente a otras superficies con autorización verificable. Se propone una arquitectura de plataforma con recursos de frontera: contratos, documentación, SDK, API y MCP. La hipótesis H1 sostiene que una capa común de capacidades reduce duplicación y tiempo de integración sin deteriorar el aislamiento de datos. No se ha medido ese efecto en producción.

Método: estudio de caso de diseño de sistemas, inspección de repositorios y contraste con literatura de plataformas y gestión de riesgos. El diagnóstico de Santiago Aguilar (1 dic 2026) se toma como línea de partida: 126 horas, tres entregas, integración del Coach RRHH y una empresa piloto. Se amplía el alcance estratégico B2C/B2B sin imponer todo el programa en ese plazo. No se publica el documento interno ni datos de personas.

Hallazgos: Developers tiene frontend React, backend Node, OAuth, consentimientos y servicios de bienestar corporativo; Appdesplegada es la fuente de información y razonamiento; Shop ya tiene un contrato de integración comercial versionado. Hay datos simulados y activación OIDC no probada. Un catálogo de herramientas compartido debe preceder a la expansión de canales.

Palabras clave: plataforma, boundary resources, interoperabilidad, gobernanza, QAF, gestión de producto.

## 2. Modelo conceptual y decisión de arquitectura

El sistema se organiza en cuatro planos. Experiencia: Developers, App, Shop y clientes externos. Control: identidad, contexto activo, permisos, consentimiento y auditoría. Capacidades: catálogo de herramientas personales y Business, reportes, documentación y adaptadores. Evidencia: datos de Appdesplegada y fuentes autorizadas. Developers es el gestor de conexiones, no el dueño de un duplicado de la historia de bienestar.

Ghazawneh y Henfridsson (2013) describen la tensión entre contribución externa y control mediante recursos de frontera. Aplicación: habilitar API y MCP estables mientras cada acceso se decide en el servidor. NIST AI RMF aporta el ciclo govern/map/measure/manage. La separación de planos no sustituye pruebas de autorización.

Decisión de producto: un sujeto universal puede operar en contexto PERSONAL o BUSINESS; ser integrador es una capacidad concedida y no una identidad distinta. Un administrador de plataforma no debe heredar acceso a salud personal ni a todas las empresas. Appdesplegada conserva la decisión de acceso a datos y el runtime del Coach; Developers publica contratos y orquesta.

Modelo propuesto: U = 0.35V + 0.25R + 0.20A + 0.20E - 0.30C, con V valor percibido, R reutilización, A adopción, E evidencia y C costo/riesgo residual, todos normalizados [0,1]. Los pesos son una hipótesis de management, no parámetros aprendidos. Toda opción queda descartada si falla un control crítico; la utilidad no compensa exposición de datos. Sensibilidad: variar cada peso ±20% y registrar si cambia la decisión.

## 3. Management, cartera y operación

Gobernanza propuesta: Product Owner define valor y alcance; responsable de App custodia fuentes y runtime; responsable Developers administra contratos y UX; seguridad y privacidad revisan permisos y exposición; QA independiente certifica pruebas. Santiago puede liderar el portal piloto con un revisor técnico y una empresa de prueba. Las decisiones de activación, costos y acceso productivo requieren aprobación explícita.

Backlog P0: identidad universal, mapeo del sujeto, remediación de hallazgos sensibles reportados y validación de autorización. P1: experiencia adaptativa, catálogo documentado, lectura corporativa y Coach RRHH de solo consulta. P2: conexión personal OAuth, API de integración real, MCP piloto. P3: reportes avanzados, conectores ERP específicos, observabilidad y escalamiento.

Métricas de cartera: tiempo hasta primera consulta real, tasa de activación de conexiones, reutilización de capacidades, costo por llamada exitosa, errores por contexto, revocaciones efectivas y satisfacción. Cada métrica tiene denominador, periodo y fuente; no se acepta 100% de madurez basado en número de archivos.

Revisión semanal: demo con evidencia, riesgos abiertos y decisión continuar/ajustar/detener. RACI por cambio: Product Owner aprueba alcance; equipo técnico ejecuta; seguridad consulta y puede bloquear por riesgo crítico; QA aporta evidencia; comercial recibe estado verificable. No enviar datos sensibles a terceros por defecto ni permitir decisiones laborales automatizadas a partir del bienestar.

## 4. Validación, entregas y bibliografía

Diseño de evaluación: comparar una integración duplicada (baseline) y un adaptador común con el mismo caso sintético. Medir horas de desarrollo, rutas duplicadas, p95 de respuesta y exactitud de permisos. Registrar al menos dos implementaciones independientes antes de estimar beneficios. Criterios propuestos: ninguna fuga en el conjunto de pruebas, reducción de duplicación, trazabilidad de cada respuesta y rollback probado. Cero fallos observados no demuestra ausencia de vulnerabilidades.

Plan de diciembre: semana 1 diagnóstico y preflight (28 h); semana 2 UX y catálogo (32 h); semana 3 Coach RRHH lectura (40 h); semana 4 pruebas y documentación (26 h). Dependencias de Azure o seguridad escalan al responsable; no se fuerza el plazo sacrificando controles. El servidor MCP completo se separa en un hito posterior con estimación propia.

Limitaciones: estudio documental y de código, sin entrevistas, pruebas autenticadas ni métricas de producción. La utilidad y los umbrales son propuestas falsables. Conclusión: se recomienda una plataforma de gestión de capacidades y conexiones, no una cuarta réplica de inteligencia.

Referencias: Ghazawneh, A. y Henfridsson, O. (2013). Boundary resources model. doi:10.1111/j.1365-2575.2012.00406.x.
NIST (2023). AI RMF 1.0. doi:10.6028/NIST.AI.100-1.
Rochet, J.-C. y Tirole, J. (2003). Platform competition. doi:10.1162/154247603322493212.
Fuentes internas: Developers, rama main, d982e50; docs/identity/DEPLOYMENT_IDENTITY.md; diagnóstico de Santiago (1 dic 2026, pp. 2, 7-11); Prime COGNITIVE_COMMERCE_BRIDGE_RUNBOOK.md (14 nov 2026).
