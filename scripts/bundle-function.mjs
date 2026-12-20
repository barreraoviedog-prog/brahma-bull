// Builds ONE file for the Supabase dashboard editor (no CLI needed): supabase/analyze-body-pegar-en-dashboard.ts
import { readFileSync, writeFileSync } from 'node:fs';
const rd = (p) => readFileSync(p, 'utf8').split('\n').filter((l) => !/^import /.test(l) && !/^\/\/ GENERATED/.test(l)).join('\n');
const out = `// Edge Function analyze-body (archivo único para pegar en el editor del dashboard de Supabase). GENERADO por scripts/bundle-function.mjs
import { z } from 'npm:zod@4';
import { createClient } from 'npm:@supabase/supabase-js@2';
${rd('supabase/functions/_shared/report-core.ts')}
${rd('supabase/functions/_shared/handler-core.ts')}
${rd('supabase/functions/analyze-body/index.ts')}
`;
writeFileSync('supabase/analyze-body-pegar-en-dashboard.ts', out);
