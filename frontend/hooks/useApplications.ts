import { useEffect, useMemo, useState } from 'react';
import type {
  ApplicationFormInput,
  ApplicationScope,
  DeveloperApplication,
} from '../types/types';
import {
  createApplication,
  disableApplication,
  listApplications,
  regenerateClientSecret,
  updateApplication,
} from '../src/services/applicationsService';

export const APPLICATION_SCOPE_OPTIONS: ApplicationScope[] = [
  'profile.read',
  'wellbeing.read',
  'metrics.read',
  'analytics.read',
  'organization.read',
  'devices.read',
  'documents.read',
];

export const emptyApplicationForm: ApplicationFormInput = {
  name: '',
  description: '',
  redirectUris: [''],
  authorizedScopes: ['profile.read'],
};

export function useApplications() {
  const [applications, setApplications] = useState<DeveloperApplication[]>([]);
  const [form, setForm] = useState<ApplicationFormInput>(emptyApplicationForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latestSecret, setLatestSecret] = useState<string | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey(key => key + 1);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    listApplications()
      .then(data => {
        if (mounted) {
          setApplications(data);
          setError(null);
        }
      })
      .catch(() => {
        if (mounted) {
          setError('No pudimos consultar tus aplicaciones. Reintenta la consulta.');
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [reloadKey]);

  const activeCount = useMemo(
    () => applications.filter(application => application.status === 'active').length,
    [applications],
  );

  const startEdit = (application: DeveloperApplication) => {
    setEditingId(application.id);
    setLatestSecret(null);
    setForm({
      name: application.name,
      description: application.description ?? '',
      redirectUris: [...application.redirectUris],
      authorizedScopes: [...application.authorizedScopes],
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setLatestSecret(null);
    setForm(emptyApplicationForm);
  };

  const setScope = (scope: ApplicationScope, enabled: boolean) => {
    setForm(current => {
      const nextScopes = enabled
        ? Array.from(new Set([...current.authorizedScopes, scope]))
        : current.authorizedScopes.filter(currentScope => currentScope !== scope);

      return {
        ...current,
        authorizedScopes: nextScopes.length > 0 ? nextScopes : current.authorizedScopes,
      };
    });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        const updated = await updateApplication(editingId, form);
        setApplications(current => current.map(application => application.id === editingId ? updated : application));
        resetForm();
        return;
      }

      const created = await createApplication(form);
      const { clientSecret, ...publicApplication } = created;
      setApplications(current => [publicApplication, ...current]);
      setLatestSecret(clientSecret);
      setEditingId(publicApplication.id);
    } catch {
      setError('No pudimos guardar la aplicación. Revisa el nombre, la dirección de retorno y los permisos.');
    } finally {
      setSaving(false);
    }
  };

  const disable = async (id: string) => {
    setSaving(true);setError(null);
    try{const updated = await disableApplication(id);
    setApplications(current => current.map(application => application.id === id ? updated : application));}catch{setError('No pudimos confirmar la desactivación. Actualiza antes de intentarlo de nuevo.');}finally{setSaving(false);}
  };

  const regenerateSecret = async (id: string) => {
    setSaving(true);setError(null);try{const updated = await regenerateClientSecret(id);
    const { clientSecret, ...publicApplication } = updated;
    setApplications(current => current.map(application => application.id === id ? publicApplication : application));
    setLatestSecret(clientSecret);
    setEditingId(id);}catch{setError('No pudimos confirmar la nueva clave. Actualiza antes de reintentar.');}finally{setSaving(false);}
  };

  return {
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
  };
}
