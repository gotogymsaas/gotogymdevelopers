import React from 'react';

interface DemoDataNoticeProps {
  scope: string;
}

export const DemoDataNotice: React.FC<DemoDataNoticeProps> = ({ scope }) => (
  <div
    role="note"
    style={{
      border: '1px solid rgba(227, 194, 105, 0.6)',
      background: 'rgba(227, 194, 105, 0.08)',
      color: '#e3c269',
      borderRadius: '10px',
      padding: '10px 14px',
      margin: '0 0 16px',
      fontSize: '0.88rem',
    }}
  >
    <strong>Datos de demostración.</strong> {scope} No representan información real de tu organización.
  </div>
);
