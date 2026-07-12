/**
 * Generates js/config.js from environment variables.
 * Used during Vercel deploy: set SUPABASE_URL and SUPABASE_ANON_KEY in Vercel project settings.
 */
const fs = require('fs');
const path = require('path');

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;

if (!url || !key) {
  console.warn('SUPABASE_URL or SUPABASE_ANON_KEY not set — skipping config generation.');
  process.exit(0);
}

const content = `// Auto-generated at build time — do not edit
const SUPABASE_URL = '${url}';
const SUPABASE_ANON_KEY = '${key}';
`;

const outPath = path.join(__dirname, '..', 'js', 'config.js');
fs.writeFileSync(outPath, content, 'utf8');
console.log('Generated js/config.js');
