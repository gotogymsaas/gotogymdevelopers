/**
 * Two separate experiences share one console: the person's own wellbeing (personal) and the company's
 * (business). Each one has its own vocabulary, navigation and visual identity, so nobody has to
 * translate a developer console into a wellbeing app, or the other way round.
 * See docs/inteligencia-artificial-extendida (DEV-06 y DEV-07) for the reasoning behind each choice.
 */
export type Experience = 'personal' | 'business';

export type SectionKey =
  | 'docs'
  | 'dashboard'
  | 'business-active-breaks'
  | 'business-billing'
  | 'business-wellbeing'
  | 'business-members'
  | 'coach-rrhh'
  | 'smartwatch'
  | 'app-gotogym'
  | 'memory'
  | 'cards'
  | 'integrations'
  | 'applications'
  | 'consents'
  | 'actions'
  | 'results'
  | 'notifications';

export interface SectionMeta { title: string; desc: string }

interface ExperienceCopy {
  brandTag: string;
  consoleName: string;
  roleLabel: string;
  navLabels: Record<string, string>;
  sections: Partial<Record<SectionKey, SectionMeta>>;
}

export const EXPERIENCE_COPY: Record<Experience, ExperienceCopy> = {
  personal: {
    brandTag: 'Mi bienestar',
    consoleName: 'Mi bienestar',
    roleLabel: 'Mi cuenta',
    navLabels: {
      dashboard: 'Inicio',
      'app-gotogym': 'Mi progreso',
      smartwatch: 'Mis dispositivos',
      memory: 'Mi memoria',
      integrations: 'Mis conexiones',
    },
    sections: {
      docs: { title:'Documentación', desc:'Encuentra la guía que necesitas para conectar tus herramientas con confianza' },
      dashboard: { title: 'Inicio', desc: 'Cuéntame cómo estás y encontremos tu siguiente paso' },
      memory: { title: 'Mi memoria', desc: 'Tu historia ayuda a dar contexto a tus conversaciones' },
      'app-gotogym': { title: 'Mi progreso', desc: 'Comprende tus hábitos y descubre qué puedes cuidar hoy' },
      smartwatch: { title: 'Mis dispositivos', desc: 'Descubre qué te cuentan tus registros de actividad y descanso' },
      integrations: { title: 'Mis conexiones', desc: 'Conecta tus herramientas sin perder el control de tu información' },
      applications: { title: 'Mis conexiones', desc: 'Conecta tus herramientas sin perder el control de tu información' },
      consents: { title: 'Mis conexiones', desc: 'Tú decides qué información compartir y cuándo retirar el acceso' },
      cards: { title: 'Mis dispositivos', desc: 'Descubre qué te cuentan tus registros de actividad y descanso' },
      notifications: { title: 'Avisos', desc: 'Revisa si alguna conexión necesita tu atención' },
    },
  },
  business: {
    brandTag: 'for Business',
    consoleName: 'Panel de empresa',
    roleLabel: 'Cuenta de empresa',
    navLabels: {
      dashboard: 'Inicio',
      'business-members': 'Mi organización',
      integrations: 'Integraciones y API',
      docs: 'Documentación',
    },
    sections: {
      docs: { title:'Documentación', desc:'Encuentra la guía que necesitas para conectar tus herramientas con confianza' },
      dashboard: { title: 'Inicio', desc: 'Acompaña a tu equipo con información que te ayuda a decidir' },
      'coach-rrhh': { title: 'Inicio', desc: 'Acompaña a tu equipo con información que te ayuda a decidir' },
      'business-active-breaks': { title:'Mi organización', desc:'Crea espacio para el bienestar durante la jornada' },
      'business-billing': { title:'Mi organización', desc:'Conoce los cargos de tu organización con claridad' },
      'business-wellbeing': { title: 'Mi organización', desc: 'Descubre oportunidades para cuidar al equipo sin exponer datos individuales' },
      'business-members': { title: 'Mi organización', desc: 'Cada incorporación abre una oportunidad para cuidar al equipo' },
      integrations: { title: 'Integraciones y API', desc: 'Acerca el bienestar a las herramientas de tu organización' },
      applications: { title: 'Integraciones y API', desc: 'Gestiona las aplicaciones que amplían tu espacio de trabajo' },
      consents: { title: 'Integraciones y API', desc: 'Conoce quién puede acceder y conserva el control' },
      actions: { title: 'Acciones', desc: 'Consulta y sincroniza tus conexiones' },
      results: { title: 'Resultados', desc: 'Revisa qué información llegó de tus conexiones' },
      notifications: { title: 'Avisos', desc: 'Revisa las conexiones que necesitan atención' },
    },
  },
};

export const sectionMetaFor = (experience: Experience, section: SectionKey): SectionMeta =>
  EXPERIENCE_COPY[experience].sections[section]
  ?? EXPERIENCE_COPY.business.sections[section]
  ?? EXPERIENCE_COPY.personal.sections[section]
  ?? { title: 'Inicio', desc: '' };

export const navLabelFor = (experience: Experience, id: string, fallback: string): string =>
  EXPERIENCE_COPY[experience].navLabels[id] ?? fallback;
