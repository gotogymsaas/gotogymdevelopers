import {DocsLink} from '../layout/DocsLink';
import { RetryNotice } from '../RetryNotice';
import React,{useState} from 'react';
import type { ApplicationScope, DeveloperApplication } from '../../types/types';
import { APPLICATION_SCOPE_OPTIONS, useApplications } from '../../hooks/useApplications';

const scopeLabels: Record<ApplicationScope, string> = {
  'profile.read': 'Perfil',
  'wellbeing.read': 'Bienestar',
  'metrics.read': 'Métricas',
  'analytics.read': 'Analítica',
  'organization.read': 'Organización',
  'devices.read': 'Dispositivos',
  'documents.read': 'Documentos',
};

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('es-CO', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

interface ApplicationRowProps {
  application: DeveloperApplication;
  onEdit: (application: DeveloperApplication) => void;
  onDisable: (id: string) => void;
  onRegenerateSecret: (id: string) => void;
}

const ApplicationRow: React.FC<ApplicationRowProps> = ({
  application,
  onEdit,
  onDisable,
  onRegenerateSecret,
}) => (
  <article className={`gtg-application-row ${application.status}`}>
    <div className="gtg-application-main">
      <div>
        <div className="gtg-application-title-row">
          <h3>{application.name}</h3>
          <span className={`gtg-badge ${application.status === 'active' ? 'connected' : 'disconnected'}`}>
            {application.status === 'active' ? 'Habilitada' : 'Desactivada'}
          </span>
        </div>
        <p>{application.description || 'Sin descripción'}</p>
      </div>
      <div className="gtg-application-client">
        <span>Identificador (Client ID)</span>
        <code>{application.clientId}</code>
      </div>
      <div className="gtg-application-client">
        <span>Redirect URI</span>
        <code>{application.redirectUris[0] ?? 'Sin dirección de retorno'}</code>
      </div>
    </div>

    <div className="gtg-application-scopes">
      {application.authorizedScopes.map(scope => (
        <span key={scope}>{scopeLabels[scope]}</span>
      ))}
    </div>

    <div className="gtg-application-footer">
      <span>Creada: {formatDate(application.createdAt)}</span>
      <div className="gtg-application-actions">
        <button className="gtg-btn gtg-btn-secondary" onClick={() => onEdit(application)}>
          Editar
        </button>
        <button className="gtg-btn gtg-btn-secondary" onClick={() => onRegenerateSecret(application.id)}>
          Generar nueva clave
        </button>
        <button
          className="gtg-btn gtg-btn-danger"
          disabled={application.status === 'disabled'}
          onClick={() => onDisable(application.id)}
        >
          Desactivar
        </button>
      </div>
    </div>
  </article>
);

export const ApplicationsSection: React.FC = () => {
  const {
    activeCount,
    applications,
    editingId,
    error,
    reload,
    form,
    latestSecret,
    loading,
    saving,
    resetForm,
    save,
    setForm,
    setScope,
    startEdit,
    disable,
    regenerateSecret,
  } = useApplications();

  const [showForm,setShowForm]=useState(false);
  return (
    <section className="gtg-applications-section">
      <div className="gtg-section-header gtg-applications-header">
        <div>
          <p className="gtg-section-kicker">Integraciones empresariales</p>
          <h2 className="gtg-section-title">Mis integraciones</h2>
          <p className="gtg-section-desc">
            Lleva GoToGym a tus sistemas con aplicaciones registradas en tu espacio. Una aplicación habilitada no significa conectada ni pagada.
          </p>
        </div>
        <div className="gtg-integrations-summary">
          <span>{loading||error?'—':activeCount} habilitadas</span>
          <span>{loading||error?'—':applications.length} registradas</span>
        </div>
      </div>

      <div className="gtg-team-actions"><button className="gtg-btn gtg-btn-primary" onClick={()=>{resetForm();setShowForm(v=>!v);}}>{showForm?'Cerrar configuración':'Registrar integración técnica'}</button><DocsLink>Guía para desarrolladores</DocsLink><button className="gtg-btn gtg-btn-secondary" onClick={reload} disabled={loading}>Actualizar</button></div>
      {error&&<RetryNotice message={error} onRetry={reload} busy={loading}/>}
      <div className="gtg-applications-layout">
        {(showForm||editingId||latestSecret)&&<div className="gtg-application-form">
          <div className="gtg-application-form-head">
            <h3>{editingId ? 'Editar aplicación' : 'Crear aplicación'}</h3>
            {editingId && (
              <button className="gtg-table-action-btn" onClick={resetForm}>
                Nueva
              </button>
            )}
          </div>

          <label className="gtg-field">
            <span>Nombre</span>
            <input
              value={form.name}
              maxLength={80}
              onChange={event => setForm(current => ({ ...current, name: event.target.value }))}
              placeholder="Mi app corporativa"
            />
          </label>

          <label className="gtg-field">
            <span>Descripción</span>
            <textarea
              value={form.description}
              maxLength={240}
              onChange={event => setForm(current => ({ ...current, description: event.target.value }))}
              placeholder="¿Para qué utilizarás esta aplicación?"
            />
          </label>

          <label className="gtg-field">
            <span>Dirección de retorno (Redirect URI OAuth)</span>
            <input
              value={form.redirectUris[0] ?? ''}
              onChange={event => setForm(current => ({ ...current, redirectUris: [event.target.value] }))}
              placeholder="https://miapp.com/oauth/callback"
            />
          </label>

          <div className="gtg-scope-picker">
            <span>Permisos de la aplicación</span>
            {APPLICATION_SCOPE_OPTIONS.map(scope => (
              <label key={scope} className="gtg-scope-option">
                <input
                  type="checkbox"
                  checked={form.authorizedScopes.includes(scope)}
                  onChange={event => setScope(scope, event.target.checked)}
                />
                <span>{scopeLabels[scope]}</span>
              </label>
            ))}
          </div>

          {latestSecret && (
            <div className="gtg-secret-box">
              <span>Nueva clave privada (Client Secret)</span>
              <code>{latestSecret}</code>
            </div>
          )}

          {error && <RetryNotice message={error} onRetry={reload} busy={loading} />}

          <button
            className="gtg-btn gtg-btn-primary"
            disabled={saving || form.name.trim().length < 3 || form.authorizedScopes.length === 0}
            onClick={save}
          >
            {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear aplicación'}
          </button>
        </div>}

        <div className="gtg-applications-list">
          {loading && <p className="gtg-cell-muted">Consultando aplicaciones…</p>}
          {!loading&&!error&&!applications.length&&<p>Aún no hay aplicaciones registradas. Puedes registrar una integración técnica. Tus permisos personales de asistentes MCP están en Personal.</p>}
          {!loading&&!error && applications.map(application => (
            <ApplicationRow
              key={application.id}
              application={application}
              onEdit={app=>{startEdit(app);setShowForm(true);}}
              onDisable={id=>{if(window.confirm('¿Retirar el acceso de este cliente y sus tokens?'))void disable(id);}}
              onRegenerateSecret={id=>{if(window.confirm('¿Generar una nueva credencial? Actualiza el sistema que utiliza la anterior.'))void regenerateSecret(id);}}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
