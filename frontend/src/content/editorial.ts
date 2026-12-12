/** GoToGym editorial v1: presentation only, never API values or authorization rules. */
export const EDITORIAL = {
  brand: { promise: 'Cada uno crea su bienestar.', coach: 'Quantum Coach', business: 'GoToGym for Business' },
  action: { retry: 'Reintentar', retrying: 'Reintentando…', refresh: 'Actualizar', cancel: 'Cancelar', save: 'Guardar cambios' },
  state: {
    loading: 'Consultando información…',
    unavailable: 'No disponible',
    empty: 'Aún no hay registros para mostrar.',
    protected: 'Protegemos la privacidad del equipo. Mostraremos este detalle cuando haya suficientes respuestas.',
    forbidden: 'Tu cuenta no tiene acceso a esta información. Revisa tus permisos.',
    unconfirmed: 'No pudimos confirmar el cambio. Actualiza antes de volver a intentarlo.',
    paidUnknown: 'La contratación de servicios adicionales aún no está disponible. No se realizará ningún cobro.',
  },
} as const;
export const PAGE_EDITORIAL = {
  '/': 'Bienestar a tu ritmo',
  '/login': 'Tu cuenta',
  '/dashboard': 'Inicio',
  '/smartwatch': 'Mis dispositivos',
  '/cards': 'Mis dispositivos',
  '/app-gotogym': 'Mi progreso',
  '/memory': 'Mi memoria',
  '/business-wellbeing': 'Bienestar de mi equipo',
  '/business-members': 'Mi equipo',
  '/business-active-breaks': 'Pausas activas',
  '/business-billing': 'Facturación',
  '/coach-rrhh': 'Quantum Coach RR. HH.',
  '/integrations': 'Conexiones e integraciones',
  '/applications': 'Mis integraciones',
  '/consents': 'Permisos y accesos',
  '/docs': 'Documentación',
  '/authorize': 'Revisar acceso',
  '/team-invitation': 'Invitación a mi organización',
} as const;
export function editorialPageTitle(pathname:string):string {
  const route=pathname.replace(/\/+$/,'')||'/';
  const title=Object.prototype.hasOwnProperty.call(PAGE_EDITORIAL,route)
    ? PAGE_EDITORIAL[route as keyof typeof PAGE_EDITORIAL] : 'GoToGym';
  return title==='GoToGym'?'GoToGym':title+' | GoToGym';
}
