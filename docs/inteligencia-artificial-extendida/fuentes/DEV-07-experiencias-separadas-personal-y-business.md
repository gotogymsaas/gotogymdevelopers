# DEV-07 — Diseño de experiencias separadas: personal y Business

Arquitectura de información, identidad visual y vocabulario por contexto

10 diciembre 2026 | Manuscrito de diseño, no revisado por pares.

## 1. Resumen y requisitos derivados

A partir del diagnóstico de DEV-06 se diseñan dos experiencias dentro de una misma consola: "Mi bienestar" (personal) y "for Business" (empresa). La hipótesis H1 sostiene que dar a cada público solo el vocabulario, el menú y la identidad visual que le corresponden reduce la carga cognitiva extrínseca (Sweller, 1988) y los problemas de correspondencia con el mundo real (Nielsen, 1994, H2) frente a una consola única. La hipótesis H2 sostiene que un menú de cuatro entradas por experiencia reduce el tiempo de decisión frente a seis entradas mezcladas (Hick, 1952). No se han medido; DEV-08 define cómo.

Requisitos derivados de DEV-06: R1 una persona nunca ve jerga de desarrollador (hallazgos 1, 6, 7, 8); R2 el espacio actual y la organización siempre son visibles (3, 5); R3 una sola identidad visual coherente dentro de cada experiencia (4, 13); R4 accesibilidad del menú y del selector (9); R5 todo error ofrece una acción para recuperarse (11); R6 una cuenta con empresa también puede abrir su espacio personal (12); R7 textos correctos en español (10); R8 navegación y encabezado usables en teléfonos (DEV-09, 13 y 14).

Método: diseño de la arquitectura de información a partir de las tareas reales de cada público; vocabulario revisado contra las heurísticas; decisión de contexto tomada del dominio (membresía), no de una elección manual.

Palabras clave: arquitectura de información, experiencia adaptativa, vocabulario por público, identidad visual, accesibilidad.

## 2. Diseño de las dos experiencias

Personal, "Mi bienestar". Tareas: hablar con el Quantum Coach, ver el progreso, conectar relojes y apps de salud, controlar quién ve su información. Menú: Inicio (Coach), Mi progreso, Mis dispositivos, Mis conexiones. Mis conexiones tiene dos pestañas, Conexiones y Permisos. Sin API, aplicaciones, documentación técnica ni la palabra "Developers". Identidad: oscura, cálida y tranquila, turquesa y dorado.

Empresa, "for Business". Tareas: consultar al Coach de RR. HH., ver el equipo y su bienestar agregado, conectar sistemas y asistentes, gestionar aplicaciones y permisos. Menú: Inicio (Coach RR. HH.), Mi organización (Equipo y Bienestar), Integraciones y API (Conexiones, Aplicaciones, Permisos), Documentación. Siempre visibles el nombre de la organización y la marca "Empresa". Identidad: sobria y profesional, azul marino y dorado. Mantiene el estado de los servicios.

Regla de contexto. La experiencia sale del dominio: sin membresía empresarial activa, solo la personal; con una organización activa, la de empresa; con ambas, un selector Personal/Empresarial en la barra lateral. Cada experiencia tiene su propio Coach (personal o de RR. HH.), conforme a DEV-04, y sus conversaciones no se mezclan.

## 3. Implementación técnica

Un módulo de configuración (frontend/components/layout/experience.ts) concentra vocabulario, títulos, descripciones y etiquetas por experiencia, y la consola (GoToGymDeveloperConsole.tsx) deriva la experiencia del contexto y la pasa a la barra lateral (AppSidebar.tsx), al encabezado (AppHeader.tsx), a las pestañas (SectionTabs.tsx) y a las secciones. Las dos identidades viven en styles/experiences.css con el atributo data-experience, sin duplicar componentes. Accesibilidad: aria-current en la entrada activa, foco visible, selector sin estilos en línea y respeto de prefers-reduced-motion (WCAG 2.2, criterios de foco visible y de movimiento). Recuperación de errores: acción "Reintentar" en los mensajes de carga fallida de Permisos, Aplicaciones y Equipo. Espacio personal para cuentas con empresa: el rol de empresa también habilita la experiencia personal mediante el selector. Teléfonos: la barra lateral pasa a ser un cajón.

Trazabilidad requisito, cambio y prueba: R1 en AppSidebar, SectionTabs e IntegrationsMarketplaceSection, probado en experiences.test.tsx y workspaceNav.test.tsx; R2 en AppHeader, probado en experiences.test.tsx; R3 en experiences.css y la regla de encabezado del Coach; R4 en AppSidebar y experiences.css; R5 en components/RetryNotice.tsx (Permisos, Aplicaciones y Equipo), probado en retry.test.tsx; R6 en GoToGymDeveloperConsole.tsx (la cuenta de empresa elige su espacio y en el personal se comporta como una persona) y AppSidebar.tsx (selector), probado en experiences.test.tsx y comprobado en producción con una cuenta de empresa real; R7 en los textos tocados y, en DEV-09, la ortografía de todo el texto visible de Developers; R8 (teléfonos, DEV-09 hallazgos 13 y 14) en styles/responsive.css y la consola: menú en cajón con fondo, cierre con Escape, al navegar y al cambiar de espacio, cierre de sesión dentro del menú y encabezado compacto, probado en experiences.test.tsx y en una pantalla de 375 píxeles.

## 4. Aceptación, riesgos y referencias

Aceptación: pruebas automáticas de vocabulario, menús, pestañas y marcas por experiencia; revisión visual de ambas en una versión local y en producción; y las tareas de usuario de DEV-08. No se declara mejora de usabilidad hasta contar con datos de DEV-08.

Riesgos: separar demasiado puede ocultar funciones que una persona sí necesita (mitigación: el selector y la regla de contexto); la identidad visual podría fragmentar la marca (mitigación: mismos componentes, color y tipografía de marca); los roles centrales ("gym", "user") no coinciden con las experiencias, por lo que la experiencia se deriva del contexto y no del rol.

Referencias: Nielsen (1994) y Sweller (1988), como en DEV-06; Hick (1952); Norman, D. A. (2013), The Design of Everyday Things, edición revisada, Basic Books (modelos conceptuales); Kurosu, M. y Kashimura, K. (1995), Apparent usability vs. inherent usability, ACM CHI '95 Companion, 292-293 (coherencia visual y usabilidad percibida); W3C, Web Content Accessibility Guidelines 2.2 (2023). Internas: DEV-03, DEV-04 y DEV-06; frontend/components/layout y frontend/styles/experiences.css.
