import { describe, it, expect } from 'vitest';
import { readCloudConfig } from './config';
describe('readCloudConfig', () => {
  it('sin variables ⇒ null (modo solo local)', () => { expect(readCloudConfig({})).toBeNull(); expect(readCloudConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull(); });
  it('con URL https y clave ⇒ configuración', () => { expect(readCloudConfig({ VITE_SUPABASE_URL: ' https://x.supabase.co ', VITE_SUPABASE_ANON_KEY: 'k' })).toEqual({ url: 'https://x.supabase.co', anonKey: 'k' }); });
  it('URL no https o inválida ⇒ null', () => { expect(readCloudConfig({ VITE_SUPABASE_URL: 'http://x', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull(); expect(readCloudConfig({ VITE_SUPABASE_URL: 'nope', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull(); });
});
