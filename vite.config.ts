import { defineConfig } from 'vitest/config';
export default defineConfig({ base: './', worker: { format: 'iife' }, test: { include: ['src/**/*.test.ts'], environment: 'node' } });
