import { describe, it, expect } from 'vitest';
import { receiverUrl, isReceiverHash, availabilityText, isSnapshot, RECEIVER_HASH } from './presentation';

describe('proyectar en la TV', () => {
  it('la TV abre la misma app en modo espejo, sin parámetros', () => {
    expect(receiverUrl('https://x.github.io/brahma-bull/?a=1#medir=memo')).toBe(`https://x.github.io/brahma-bull/${RECEIVER_HASH}`);
    expect(isReceiverHash(RECEIVER_HASH)).toBe(true); expect(isReceiverHash('#medir=memo')).toBe(false);
  });
  it('textos de disponibilidad', () => {
    for (const a of ['unsupported', 'checking', 'none', 'some'] as const) expect(availabilityText(a).length).toBeGreaterThan(10);
    expect(availabilityText('none')).toMatch(/misma red/);
  });
  it('valida los mensajes recibidos', () => {
    expect(isSnapshot({ html: '<p>', cls: '', theme: 'memo', w: null, h: null })).toBe(true);
    expect(isSnapshot(null)).toBe(false); expect(isSnapshot({ html: 3 })).toBe(false);
  });
});

import { castHints } from './presentation';
describe('diagnóstico de proyección', () => {
  it('sin TV: da pistas de red; con datos móviles lo dice primero', () => {
    const h = castHints({ supported: true, online: true, connType: 'cellular', chrome: true, avail: 'none' });
    expect(h[0]).toMatch(/datos móviles/); expect(h.join(' ')).toMatch(/aislamiento/);
  });
  it('con TV disponible no hay pistas', () => { expect(castHints({ supported: true, online: true, chrome: true, avail: 'some' })).toEqual([]); });
  it('navegador sin soporte', () => { expect(castHints({ supported: false, online: true, chrome: false, avail: 'unsupported' }).join(' ')).toMatch(/Chrome/); });
});
