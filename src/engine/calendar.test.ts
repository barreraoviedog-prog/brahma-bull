import { describe, it, expect } from 'vitest';
import { todayISO, dayKey, mondayOf, programPosition, addDays } from './calendar';

describe('todayISO (America/Santiago)', () => {
  it('usa la fecha de Santiago, no la UTC', () => {
    // 2026-12-21 02:30 UTC = 2026-12-20 23:30 en Santiago (UTC-3 en verano)
    expect(todayISO(new Date('2026-12-21T02:30:00Z'))).toBe('2026-12-20');
    expect(todayISO(new Date('2026-12-21T03:30:00Z'))).toBe('2026-12-21');
  });
  it('invierno (UTC-4)', () => { expect(todayISO(new Date('2026-07-15T03:30:00Z'))).toBe('2026-07-14'); });
});
describe('dayKey', () => {
  it('lunes a domingo', () => {
    expect(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'].map(dayKey))
      .toEqual(['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']);
  });
});
describe('mondayOf / addDays', () => {
  it('lunes de la semana', () => {
    expect(mondayOf('2026-12-23')).toBe('2026-12-21');
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
    expect(mondayOf('2026-12-21')).toBe('2026-12-21');
  });
  it('addDays cruza mes y año', () => { expect(addDays('2026-12-30', 3)).toBe('2027-01-02'); });
});
describe('programPosition', () => {
  const start = '2026-12-23'; // miércoles: el programa parte el lunes de esa semana
  it('semana 1 desde su lunes', () => { expect(programPosition(start, '2026-12-21')).toEqual({ week: 0, day: 'lun', expired: false }); });
  it('el día cambia solo con la fecha; si se pierde un día no se corre el plan', () => {
    expect(programPosition(start, '2026-12-25')).toEqual({ week: 0, day: 'vie', expired: false });
    expect(programPosition(start, '2026-12-28')).toEqual({ week: 1, day: 'lun', expired: false });
  });
  it('semana 4 es la última', () => { expect(programPosition(start, '2027-01-17')).toEqual({ week: 3, day: 'dom', expired: false }); });
  it('pasadas 4 semanas: expirado y sigue mostrando la semana cíclica', () => {
    expect(programPosition(start, '2027-01-18')).toEqual({ week: 0, day: 'lun', expired: true });
  });
  it('antes del inicio: semana 1', () => { expect(programPosition(start, '2026-12-01').week).toBe(0); });
});
