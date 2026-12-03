# DEV-02 — Mercado B2C, B2B y economía de plataforma

Propuesta de valor, segmentación, monetización y validación comercial

03 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y oportunidad

La extensión de inteligencia permite que un usuario utilice capacidades GoToGym desde otro asistente o aplicación, y que una empresa consulte información agregada desde un ERP o sistema de RRHH. El tercer participante es el integrador, que reduce costos de conexión al disponer de documentación y contratos estables. H1: una integración útil aumenta la recurrencia de uso respecto a un portal exclusivamente consultivo. H2: la disponibilidad de un entorno de prueba y documentación reduce el tiempo hasta la primera llamada válida. Ninguna hipótesis ha sido validada con clientes.

Método: diseño de propuesta de valor y experimentos de mercado, con análisis de las capacidades reales y simuladas del repositorio. Rochet y Tirole (2003) ofrecen un marco de mercados de dos lados; su aplicación aquí es conceptual: el valor para usuarios puede aumentar cuando hay más integraciones útiles y viceversa. No se infiere un efecto de red ya existente ni un tamaño de mercado.

B2C: persona que quiere acceder a su progreso, recomendaciones, experiencias y conexiones desde su propio entorno de IA. B2B: responsable de RRHH o gerencia que quiere interpretar indicadores organizacionales; TI necesita integrar sistemas sin copiar información sensible. Integradores: desarrolladores internos y aliados que quieren una especificación clara, credenciales limitadas y soporte.

Posicionamiento: una capa de interoperabilidad de bienestar y conocimiento, complementaria a la App y Shop. No comercializarla como diagnóstico clínico ni como sistema de vigilancia laboral. No vender acceso a datos personales.

## 2. Diseño de ofertas y journeys

Oferta Personal: documentación pública, conexión y revocación desde Mi cuenta, acceso a datos propios según plan, consentimiento y disponibilidad. El usuario puede vincular un cliente MCP compatible y consultar un resumen permitido. No se exige una empresa. La inteligencia personal permanece en Appdesplegada; el portal gestiona permisos.

Oferta Business: workspace verificado, Coach RRHH, lectura de bienestar agregado, reportes y conexiones corporativas; las funciones dependen de membresía y contrato. TI puede configurar una aplicación y usar un entorno sintético. La empresa no recibe información privada individual de los empleados por comprar un plan.

Oferta Integradores: guías de inicio, catálogo de operaciones, OpenAPI, ejemplos de OAuth y MCP, pruebas de compatibilidad, estado del servicio y soporte. Registro de aplicaciones sujeto a revisión proporcional al riesgo. No prometer conectores SAP, Odoo u otros hasta certificar uno por uno.

Hipótesis de empaquetado: incluir conexiones básicas en planes vigentes cuando el costo lo permita; ofrecer cuotas de uso y soporte empresarial como opciones, sin cambiar precios existentes. Un modelo de cobro por consumo debe mostrar unidades y límites antes de contratar; nunca incentivar la exportación de datos sensibles.

Journey: descubrir documentación -> autenticar -> elegir contexto -> autorizar scopes -> ejecutar consulta verificable -> observar valor -> renovar o revocar. En B2B, añadir autorización del responsable y registro de la organización. En B2C, evitar pedir credenciales técnicas si solo se conecta un asistente.

## 3. Modelo cuantitativo y experimento comercial

Variables: N usuarios elegibles, a activación, r retención mensual, q llamadas mensuales por activo, p ingreso incremental por activo, c costo variable por llamada y F costo fijo incremental. Margen mensual simplificado M = N*a*r*(p - q*c) - F. No incluye impuestos, adquisición, facturación ni otros costos; no es una proyección contable. Debe sustituirse por costos observados por proveedor y contexto.

Ejercicio hipotético, moneda COP: N=1000, a=0.20, r=0.75, p=12000, q=20, c=100, F=1000000. Activos retenidos=150; margen unitario=10000; M=500000. Punto de equilibrio=100 activos retenidos. Si c=300, M=-100000; si a=0.10 con c=100, M=-250000. Los números son supuestos aritméticos, no ventas, precios aprobados ni demanda medida.

Piloto de 4 semanas: reclutar voluntarios B2C y empresas con responsables autorizados; separar cohortes por segmento. Comparar documentación actual vs guía paso a paso, y portal sin consulta conversacional vs experiencia Coach si ambas son seguras. Medir activación, tiempo hasta primer éxito, repetición a 7/30 días, costo por resultado, CSAT y abandono. Predefinir eventos y consentimientos; evitar atribuir causalidad con muestras pequeñas.

Embudo: elegibles -> interesados -> autorizan -> primera llamada válida -> segunda semana activa -> retienen. Denominadores explícitos y eventos deduplicados. Una conexión fallida no se registra como activa. Para mercado, construir TAM/SAM/SOM con fuentes externas y entrevistas, no con un porcentaje arbitrario de población.

## 4. Validación de mercado y bibliografía

Criterios piloto sugeridos, no metas aprobadas: 80% de participantes autorizados completa una consulta válida sin soporte; mediana de tiempo hasta primer éxito menor a 15 minutos; cero accesos fuera de alcance; al menos 50% de quienes completan el primer uso repiten en 7 días. Reportar intervalos de incertidumbre y causas de abandono; ajustar umbrales tras línea base. No extrapolar los resultados a todo el mercado.

Experimentos cualitativos: entrevistar a 5 usuarios personales, 5 responsables RRHH y 5 integradores como primera muestra intencional; preguntar por tareas reales, barreras, frecuencia y disposición a pagar sin inducir respuestas. Recoger evidencia de tareas completadas, no solo satisfacción declarada. Realizar pruebas de precio solo con autorización comercial.

Riesgos: dependencia de compatibilidad de hosts MCP, costos de IA imprevisibles, fricción de consentimiento y expectativas excesivas sobre reportes. Mitigaciones: catálogo de disponibilidad, cuotas, observabilidad y explicación clara de fuentes. Si la integración no genera valor medible, simplificar o detener; no invertir en múltiples conectores antes de certificar uno.

Referencias: Rochet y Tirole (2003), doi:10.1162/154247603322493212; Ghazawneh y Henfridsson (2013), doi:10.1111/j.1365-2575.2012.00406.x; NIST AI RMF (2023), doi:10.6028/NIST.AI.100-1. Fuente de requisitos: diagnóstico de Santiago, 1 dic 2026, pp. 2-4 y 7-9; Developers docs/INTEGRACIONES_ESCENARIO_REAL_2026-06-27.md. Colombia, Ley 1581 de 2012, arts. 5-6 y 9 (validar aplicación jurídica antes de producción).
