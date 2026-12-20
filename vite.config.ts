import { defineConfig } from 'vitest/config';
import { execSync } from 'node:child_process';
const build = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'dev'; } })();
export default defineConfig({ base: './', define: { __BUILD__: JSON.stringify(build) }, worker: { format: 'iife' }, test: { include: ['src/**/*.test.ts'], environment: 'node' } });
