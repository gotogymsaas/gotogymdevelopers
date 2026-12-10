import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RetryNotice } from '../../components/RetryNotice';
import { ConsentsSection } from '../../components/sections/ConsentsSection';

jest.mock('../services/consentsService', () => ({
  listConsents: jest.fn(),
  authorizeConsent: jest.fn(), rejectConsent: jest.fn(), revokeConsent: jest.fn(), getConsentHistory: jest.fn(),
}));
import * as consents from '../services/consentsService';

describe('errores con una acción para recuperarse', () => {
  it('RetryNotice muestra el mensaje, avisa como alerta y llama a reintentar', () => {
    const onRetry = jest.fn();
    render(<RetryNotice message="No se pudo cargar." onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar.');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('mientras reintenta el botón queda deshabilitado', () => {
    render(<RetryNotice message="Error" onRetry={jest.fn()} busy />);
    expect(screen.getByRole('button', { name: 'Reintentando…' })).toBeDisabled();
  });

  it('Permisos: si la carga falla ofrece Reintentar y se recupera', async () => {
    (consents.listConsents as jest.Mock).mockRejectedValueOnce(new Error('HTTP 500')).mockResolvedValueOnce([]);
    render(<ConsentsSection />);
    const retry = await screen.findByRole('button', { name: 'Reintentar' });
    fireEvent.click(retry);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull());
    expect(consents.listConsents).toHaveBeenCalledTimes(2);
  });
});
