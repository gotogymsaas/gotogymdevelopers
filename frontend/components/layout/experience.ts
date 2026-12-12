/**
 * Two separate experiences share one console: the person's own wellbeing (personal) and the company's
 * (business). Each one has its own vocabulary, navigation and visual identity, so nobody has to
 * translate a developer console into a wellbeing app, or the other way round.
 * See docs/inteligencia-artificial-extendida (DEV-06 y DEV-07) for the reasoning behind each choice.
 */
export type Experience = 'personal' | 'business';

export type SectionKey =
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
      dashboard: { title: 'Inicio', desc: 'Conversemos sobre tu bienestar' },
      memory: { title: 'Mi memoria', desc: 'Consulta y controla lo que has compartido con Quantum Coach' },
      'app-gotogym': { title: 'Mi progreso', desc: 'Reconoce tus avances y encuentra tu siguiente paso' },
      smartwatch: { title: 'Mis dispositivos', desc: 'Comprende tu actividad y descanso con tus conexiones' },
      integrations: { title: 'Mis conexiones', desc: 'Elige qué información compartes y con quién' },
      applications: { title: 'Mis conexiones', desc: 'Elige qué información compartes y con quién' },
      consents: { title: 'Mis conexiones', desc: 'Autoriza o revoca el acceso a tu información cuando quieras' },
      cards: { title: 'Mis dispositivos', desc: 'Comprende tu actividad y descanso con tus conexiones' },
      notifications: { title: 'Avisos', desc: 'Lo que necesita tu atención' },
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
      dashboard: { title: 'Inicio', desc: 'Comprende el bienestar de tu equipo con Quantum Coach' },
      'coach-rrhh': { title: 'Inicio', desc: 'Comprende el bienestar de tu equipo con Quantum Coach' },
      'business-active-breaks': { title:'Mi organización', desc:'Acompaña la participación en las pausas activas' },
      'business-billing': { title:'Mi organización', desc:'Comprende los cargos de tu organización' },
      'business-wellbeing': { title: 'Mi organización', desc: 'Comprende el bienestar del equipo sin exponer datos individuales' },
      'business-members': { title: 'Mi organización', desc: 'Organiza tu equipo y acompaña su bienestar' },
      integrations: { title: 'Integraciones y API', desc: 'Amplía las capacidades de GoToGym con tus herramientas' },
      applications: { title: 'Integraciones y API', desc: 'Administra las aplicaciones registradas de tu organización' },
      consents: { title: 'Integraciones y API', desc: 'Revisa y controla los accesos de las aplicaciones registradas' },
      actions: { title: 'Acciones', desc: 'Ejecuta operaciones y gestiona conexiones manualmente' },
      results: { title: 'Resultados', desc: 'Respuestas del sistema y datos sincronizados' },
      notifications: { title: 'Avisos', desc: 'Conexiones caídas y eventos críticos' },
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
