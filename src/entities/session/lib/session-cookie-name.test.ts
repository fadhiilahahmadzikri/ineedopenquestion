import { describe, expect, it } from 'vitest';
import { getSessionCookieName } from './session-cookie-name';

describe('getSessionCookieName', () => {
  it('isolates session cookies per interview slug', () => {
    expect(getSessionCookieName('patient-journey')).toBe('vi_session_patient-journey');
    expect(getSessionCookieName('riset-produk')).toBe('vi_session_riset-produk');
    expect(getSessionCookieName('survey-a')).not.toBe(getSessionCookieName('survey-b'));
  });
});
