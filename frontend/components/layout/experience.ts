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
      dashboard: { title: 'Inicio', desc: 'Habla con tu Quantum Coach' },
      memory: { title: 'Mi memoria', desc: 'Lo que Quantum Coach recuerda de ti, bajo tu control' },
      'app-gotogym': { title: 'Mi progreso', desc: 'Tu bienestar y tus hábitos en un solo lugar' },
      smartwatch: { title: 'Mis dispositivos', desc: 'Tus relojes y apps de salud conectados' },
      integrations: { title: 'Mis conexiones', desc: 'Qué conectas a tu cuenta y quién puede ver tu información' },
      applications: { title: 'Mis conexiones', desc: 'Qué conectas a tu cuenta y quién puede ver tu información' },
      consents: { title: 'Mis conexiones', desc: 'Autoriza o revoca el acceso a tu información cuando quieras' },
      cards: { title: 'Mis dispositivos', desc: 'Tus relojes y apps de salud conectados' },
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
      dashboard: { title: 'Inicio', desc: 'Consulta el bienestar de tu organización con Quantum Coach' },
      'coach-rrhh': { title: 'Inicio', desc: 'Consulta el bienestar de tu organización con Quantum Coach' },
      'business-active-breaks': { title:'Mi organización', desc:'Seguimiento agregado del programa de pausas activas' },
      'business-billing': { title:'Mi organización', desc:'Consulta la facturación central de tu organización' },
      'business-wellbeing': { title: 'Mi organización', desc: 'Bienestar agregado de tu equipo, sin datos individuales' },
      'business-members': { title: 'Mi organización', desc: 'Tu equipo y su bienestar agregado' },
      integrations: { title: 'Integraciones y API', desc: 'Conecta tus sistemas, ERP y asistentes de IA con GoToGym' },
      applications: { title: 'Integraciones y API', desc: 'Credenciales, permisos y auditoría de tus aplicaciones' },
      consents: { title: 'Integraciones y API', desc: 'Quién puede acceder a la información de tu organización' },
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
