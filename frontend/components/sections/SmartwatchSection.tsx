import React from 'react';
import type { SmartwatchMetric, SmartwatchMetricId } from '../../types/types';
import { SmartwatchGrid } from './SmartwatchGrid';

interface SmartwatchSectionProps {
  metrics: SmartwatchMetric[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  preferredMetricId?: SmartwatchMetricId | null;
}

export const SmartwatchSection: React.FC<SmartwatchSectionProps> = ({
  metrics,
  loading = false,
  error = null,
  onRetry,
  preferredMetricId = null,
}) => {
  return (
    <section className="gtg-smartwatch-section">
      <div className="gtg-section-header">
        <h2 className="gtg-section-title">
          <span className="gtg-section-title-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="7" y="2" width="10" height="20" rx="3" />
              <line x1="9" y1="6" x2="15" y2="6" />
            </svg>
          </span>
          Smartwatch
        </h2>
        <p className="gtg-section-desc">Tus métricas de salud y actividad, tal como las reporta tu dispositivo conectado.</p>
        <div className="gtg-smartwatch-status-row">
          {loading && <span className="gtg-smartwatch-loading">Actualizando metricas...</span>}
          {!loading && onRetry && (
            <button type="button" className="gtg-table-action-btn" onClick={onRetry}>
              Actualizar
            </button>
          )}
        </div>
        {error && <p className="gtg-smartwatch-error">{error}</p>}
      </div>

      {!loading && !error && metrics.length === 0 ? (
        <p className="gtg-smartwatch-empty" role="status">
          Aún no hay un dispositivo conectado a tu cuenta. Cuando conectes uno desde Integraciones, tus métricas reales aparecerán aquí.
        </p>
      ) : (
        <SmartwatchGrid metrics={metrics} detailsByMetric={{}} preferredMetricId={preferredMetricId} />
      )}
    </section>
  );
};