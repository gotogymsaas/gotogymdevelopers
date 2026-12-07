import React from 'react';

type ServiceState = 'available' | 'pending';

interface ServiceRow { name: string; state: ServiceState; detail: string; }

const SERVICES: ServiceRow[] = [
  { name: 'Acceso con cuenta GoToGym', state: 'available', detail: 'Se activa cuando el administrador completa la configuración de identidad.' },
  { name: 'OAuth 2.0 y consentimientos', state: 'available', detail: 'Authorization Code con PKCE; cada persona consiente y puede revocar.' },
  { name: 'Bienestar corporativo', state: 'available', detail: 'Datos reales y agregados de la API central, para operadores de empresa.' },
  { name: 'Quantum Coach RRHH', state: 'available', detail: 'Consultas e informes PDF con información autorizada de tu organización.' },
  { name: 'Servidor MCP', state: 'available', detail: 'Herramientas de documentación, bienestar corporativo, coach e informes.' },
  { name: 'Coach y métricas agregadas con token OAuth', state: 'pending', detail: 'Aún no están conectados a datos reales y responden DATA_SOURCE_UNAVAILABLE. Los datos reales se consultan con tu sesión GoToGym (bienestar, felicidad, adopción, pausas activas y tu contexto).' },
  { name: 'Relojes y apps de salud', state: 'available', detail: 'Conexión real con los proveedores que la API central tenga habilitados (Google Health, WHOOP; Garmin cuando se configure). Apple Health requiere la app de iOS.' },
  { name: 'Conectores ERP certificados (SAP, Odoo, otros)', state: 'pending', detail: 'Hoy se integran por API REST o MCP; los conectores nativos están pendientes.' },
];

const LABEL: Record<ServiceState, { text: string; color: string }> = {
  available: { text: 'Disponible', color: '#00d6cb' },
  pending: { text: 'Pendiente', color: '#b8b8b8' },
};

export const ServiceStatusPanel: React.FC = () => (
  <section aria-labelledby="service-status-title" style={{ border: '1px solid rgba(0, 214, 203, 0.3)', borderRadius: '14px', padding: '16px', margin: '0 0 20px' }}>
    <h2 id="service-status-title" style={{ margin: '0 0 4px', fontSize: '1.05rem' }}>Estado de los servicios</h2>
    <p style={{ margin: '0 0 12px', color: '#b8b8b8', fontSize: '0.88rem' }}>Qué está disponible, y qué sigue pendiente.</p>
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '8px' }}>
      {SERVICES.map(service => (
        <li key={service.name} style={{ display: 'grid', gridTemplateColumns: '96px 1fr', gap: '12px', alignItems: 'start' }}>
          <strong style={{ color: LABEL[service.state].color }}>{LABEL[service.state].text}</strong>
          <span><b>{service.name}</b><br /><small style={{ color: '#b8b8b8' }}>{service.detail}</small></span>
        </li>
      ))}
    </ul>
  </section>
);
