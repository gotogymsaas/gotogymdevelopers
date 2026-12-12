# Sistema editorial GoToGym · Developers · v1
Fecha: 11 de diciembre de 2026. Alcance: portada, acceso, autorización, invitaciones, espacios personal y empresarial, documentación e interfaces compartidas.

## Diagnóstico
DEV-06 identifica jerga, mezcla de públicos y errores sin recuperación; DEV-07 separa experiencias y concentra vocabulario en experience.ts; DEV-09 incorpora ortografía, contraste y objetivos táctiles. HEURISTIC_EVALUATION_2026-12.md documenta el diagnóstico. Falta una guía editorial por estado y tarea. La revisión encontró textos técnicos (JWT, endpoint, payload), estados vacíos sin orientación, indicadores con lenguaje categórico y documentación que necesita distinguir disponibilidad, permiso y contratación.

## Propósito y voz
**Cada uno crea su bienestar.** La marca habla como un acompañante informado, cercano y respetuoso. La persona conserva la decisión. Quantum Coach puede hablar en primera persona en el diálogo; el resto usa segunda persona singular y voz activa. La empresa acompaña a su equipo; nunca juzga trabajadores. Motivación basada en hechos, no positividad forzada. Español colombiano, sin regionalismos que dificulten comprensión. Cero culpa, promesas clínicas, resultados garantizados o presión comercial. No afirmar que la IA recuerda datos que no ha consultado.

| Público | Necesidad | Tono |
|---|---|---|
| Personal | Entender hábitos, decidir el siguiente paso | Cálido, breve, no evaluativo |
| RR. HH. | Comprender participación y decidir acciones | Claro, profesional y colaborativo |
| Integrador | Configurar, diagnosticar y verificar | Preciso, neutral, técnico donde aporte |
| Visitante | Comprender la propuesta | Inspirador, concreto |
| Seguridad, pago, consentimiento | Decidir con información suficiente | Literal, sobrio, sin persuasión |

## Arquitectura de contenido
1. Título: qué puedo hacer aquí (objetivo 2–7 palabras).
2. Descripción: beneficio y alcance en una oración breve (ideal 12–24 palabras, flexible en seguridad).
3. Acción principal: verbo + objeto; secundaria solo si aporta.
4. Evidencia: número, unidad, periodo, fuente y limitación; cero es un dato real, no sustituto de ausencia.
5. Ayuda contextual: qué significa y qué puedo hacer. Detalle técnico en documentación o divulgación progresiva.
6. Confirmación: qué cambiará, quién queda afectado y qué no cambiará. No omitir consecuencias por brevedad.
7. Estado: texto visible, símbolo opcional con nombre accesible, foco visible; no depender del color.

## Contrato de estados
| Estado | Texto modelo | Acción |
|---|---|---|
| Cargando | Consultando información… | role=status |
| Vacío confirmado | Aún no hay registros para mostrar. | Siguiente paso si existe |
| Sin fuente | No pudimos consultar la información. | Reintentar lectura |
| Protegido | Protegemos la privacidad del equipo. Mostraremos este detalle cuando haya suficientes respuestas. | Explicar mínimo si se conoce |
| Sin permiso | Tu cuenta no tiene acceso a esta información. Revisa tus permisos. | Solicitar acceso por canal existente |
| Mutación sin confirmar | No pudimos confirmar el cambio. Actualiza antes de volver a intentarlo. | Verificar, no reenviar automáticamente |
| Guardado | Cambios guardados. | Solo tras confirmación del servidor |
| Servicio pendiente | La contratación de servicios adicionales aún no está disponible. | No iniciar cobros |
| IA parcial | Esta respuesta es parcial: no pude consultar toda la información. | Orientar sin inventar |

## Terminología
Quantum Coach, GoToGym, GoToGym for Business; RR. HH. en prosa. Mi memoria no equivale a historial completo ni uso efectivo por el Coach. Mi equipo, Bienestar, Pausas activas, Facturación, Marketplace, Mis integraciones, Seguridad y accesos. Aplicación para cliente técnico; OAuth/MCP/API en documentación y configuración. Conexión no equivale a reloj físico. Habilitado, autorizado, contratado y operativo son estados diferentes. Envío aceptado no equivale a entrega. Números y fechas es-CO; COP explícito; periodo real; denominador cuando se conoce. No cambiar contratos, scopes, rutas, estados, prompts, valores, denominadores, decisiones de acceso ni datos externos mediante reemplazo global. Mantener advertencias de salud, privacidad y contratación.

## Implementación y gobierno
editorial.ts centraliza promesa, estados comunes, acciones y títulos. experience.ts mantiene vocabulario por espacio. Textos específicos permanecen cerca del componente para preservar contexto. editorial-check.mjs verifica cobertura de rutas y expresiones heredadas concretas en CI; editorial.test.ts protege contrato de estados. Los wrappers protegidos reutilizan la consola. Revisión de texto estático; respuestas generadas, documentos históricos, textos de proveedores y App central quedan fuera.
Producto define tarea; UX redacta y prueba; responsable técnico verifica contratos y seguridad; privacidad revisa contenido sensible. Cada ruta nueva incluye título; cada acción sensible distingue intención, confirmación y resultado. Revisar mensualmente expresiones heredadas y pantallas nuevas.

## Validación empírica pendiente
Comparar antes/después en tareas: acceso, bienestar, permisos, invitaciones, pausas, aplicaciones. Al menos cinco personas por perfil para estudio formativo. Registrar tasa de éxito, tiempo, errores, comprensión de estados. Objetivos iniciales, no resultados: ≥90% éxito en tareas críticas, ≥90% comprensión de autorización/contratación, cero confusión personal/empresarial en la muestra y reducción de tiempo/errores. Pruebas automáticas no demuestran comprensión ni satisfacción.

## Referencias
DEV-06, DEV-07, DEV-09 (10 dic. 2026).
- https://www.nngroup.com/articles/error-message-guidelines/
- https://www.nngroup.com/articles/ux-writing-faqs/
- https://www.gov.uk/service-manual/design/writing-for-user-interfaces
- https://design-system.service.gov.uk/components/error-message/

## Evolución de marca
Aplicar también [BRAND_VOICE.md](BRAND_VOICE.md): Cuidador principal, Mago secundario, contexto humano → descubrimiento → acción voluntaria. Las reglas de seguridad y veracidad de este documento prevalecen.
