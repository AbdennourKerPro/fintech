import { frenchAuthError } from './auth';

describe('frenchAuthError', () => {
  it('signale une adresse non autorisée', () => {
    expect(frenchAuthError('Signups not allowed for otp')).toMatch(/pas autorisée/);
  });
  it('signale un code expiré', () => {
    expect(frenchAuthError('Token has expired or is invalid')).toMatch(/Code incorrect/);
  });
  it('signale trop de demandes', () => {
    expect(frenchAuthError('For security purposes, you can only request this after 42 seconds.')).toMatch(
      /Trop de demandes/,
    );
  });
  it('a un message par défaut', () => {
    expect(frenchAuthError('boom')).toMatch(/erreur est survenue/);
  });
});
