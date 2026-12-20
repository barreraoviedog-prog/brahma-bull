import { describe, it, expect } from 'vitest';
import { buildQueue, type QFile } from './queue';

const f = (id: string, name: string, profile: 'memo' | 'jahziel'): QFile => ({ id, name, profile });
const memo = [f('m0', 'tema-entrada.mp3', 'memo'), f('m1', 'uno.mp3', 'memo'), f('m2', 'dos.m4a', 'memo')];
const jah = [f('j0', 'tema-entrada.mp3', 'jahziel'), f('j1', 'tres.mp3', 'jahziel'), f('j2', 'cuatro.mp3', 'jahziel')];
const all = [...memo, ...jah];
const ids = (q: { id: string }[]) => q.map((t) => t.id);
const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

describe('buildQueue', () => {
  it('perfil: tema primero y luego su playlist', () => {
    const q = buildQueue('memo', all);
    expect(q[0].id).toBe('m0');
    expect(q[0].isTheme).toBe(true);
    expect(ids(q.slice(1)).sort()).toEqual(['m1', 'm2']);
  });
  it('perfil sin tema-entrada: solo playlist', () => {
    const q = buildQueue('memo', [f('m1', 'uno.mp3', 'memo'), f('j0', 'tema-entrada.mp3', 'jahziel')]);
    expect(ids(q)).toEqual(['m1']);
    expect(q[0].isTheme).toBe(false);
  });
  it('varios tema-entrada: el primero alfabético es el tema, los demás van a la playlist', () => {
    const q = buildQueue('memo', [f('b', 'tema-entrada-2.mp3', 'memo'), f('a', 'tema-entrada-1.mp3', 'memo')]);
    expect(q[0].id).toBe('a');
    expect(ids(q.slice(1))).toEqual(['b']);
    expect(q[1].isTheme).toBe(false);
  });
  it('pareja: mezcla MEMO + JAHZIEL, jamás un tema-entrada', () => {
    const q = buildQueue('pair', all);
    expect(ids(q).sort()).toEqual(['j1', 'j2', 'm1', 'm2']);
    expect(q.some((t) => t.isTheme || /^tema-entrada/i.test(t.name))).toBe(false);
  });
  it('pareja con carpeta de JAHZIEL vacía usa lo disponible (sin tema)', () => {
    expect(ids(buildQueue('pair', memo)).sort()).toEqual(['m1', 'm2']);
  });
  it('pareja: excluye TODO nombre que empiece por tema-entrada (sin importar mayúsculas)', () => {
    const files = [...all, f('x1', 'Tema-Entrada-2.mp3', 'memo'), f('x2', 'TEMA-ENTRADA extra.m4a', 'jahziel')];
    for (let k = 0; k < 30; k++) {
      const q = buildQueue('pair', files, Math.random);
      expect(q.every((t) => !/^tema-entrada/i.test(t.name))).toBe(true);
      expect(q.length).toBe(4);
    }
  });
  it('pareja: solo hay temas ⇒ cola vacía (no suena nada)', () => {
    expect(buildQueue('pair', [f('m0', 'tema-entrada.mp3', 'memo'), f('j0', 'tema-entrada.mp3', 'jahziel')])).toEqual([]);
  });
  it('pareja: la primera canción es aleatoria (10 aperturas, no siempre la misma)', () => {
    const many = Array.from({ length: 8 }, (_, i) => f(`s${i}`, `s${i}.mp3`, i % 2 ? 'memo' : 'jahziel'));
    const firsts = new Set(Array.from({ length: 10 }, () => buildQueue('pair', [...many, ...all])[0].id));
    expect(firsts.size).toBeGreaterThan(1);
  });
  it('sin archivos: cola vacía', () => { expect(buildQueue('pair', [])).toEqual([]); });
  it('rng determinista; rng distinto cambia el orden', () => {
    const a = ids(buildQueue('memo', all, seq(0.1, 0.9, 0.5)));
    const b = ids(buildQueue('memo', all, seq(0.1, 0.9, 0.5)));
    expect(a).toEqual(b);
    const many = Array.from({ length: 12 }, (_, i) => f(`s${i}`, `s${i}.mp3`, 'memo'));
    expect(ids(buildQueue('memo', many, seq(0.01)))).not.toEqual(ids(buildQueue('memo', many, seq(0.99))));
  });
  it('ignora archivos que no son audio', () => {
    const q = buildQueue('memo', [...memo, f('x', 'foto.jpg', 'memo')]);
    expect(ids(q)).not.toContain('x');
  });
  it('título sin extensión ni prefijo tema-entrada', () => {
    const q = buildQueue('memo', [f('a', 'tema-entrada.mp3', 'memo'), f('b', 'Mi Canción.m4a', 'memo')]);
    expect(q[0].title).toBe('Tema de entrada');
    expect(q[1].title).toBe('Mi Canción');
  });
});
