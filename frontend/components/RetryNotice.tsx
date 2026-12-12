import React from 'react';
import { EDITORIAL } from '../src/content/editorial';

/** Error message that always offers a way forward (Nielsen H9: help users recover from errors). */
export const RetryNotice: React.FC<{ message: string; onRetry: () => void; busy?: boolean; className?: string }> = ({ message, onRetry, busy = false, className }) => (
  <div className={`gtg-retry${className ? ` ${className}` : ''}`} role="alert">
    <span>{message}</span>
    <button type="button" className="gtg-retry__button" onClick={onRetry} disabled={busy}>{busy ? EDITORIAL.action.retrying : EDITORIAL.action.retry}</button>
  </div>
);
