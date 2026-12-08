// Builds .vercel/output (Vercel's Build Output API) from the Vite site in dist/
// and the Express API, so one Vercel project serves both at the same address.
// Run after `pnpm build`: `node scripts/build-vercel.mjs`.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, '.vercel/output');
const fnDir = path.join(out, 'functions/api.func');

if (!fs.existsSync(path.join(root, 'dist/index.html'))) {
  throw new Error('dist/ is missing. Run `pnpm build` first.');
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(fnDir, { recursive: true });
fs.cpSync(path.join(root, 'dist'), path.join(out, 'static'), { recursive: true });

// The API, bundled with its dependencies into one CommonJS file.
await build({
  stdin: {
    contents: "module.exports = require('./server/src/index.ts').default;",
    resolveDir: root,
    loader: 'js',
  },
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: path.join(fnDir, 'index.cjs'),
  external: ['pg-native'],
  minify: false,
  legalComments: 'none',
});

fs.writeFileSync(
  path.join(fnDir, '.vc-config.json'),
  JSON.stringify(
    {
      runtime: 'nodejs22.x',
      handler: 'index.cjs',
      launcherType: 'Nodejs',
      shouldAddHelpers: false,
      maxDuration: 30,
      regions: ['bom1'],
    },
    null,
    2
  )
);

// Same headers the Express server sends, for the static pages Vercel serves itself.
const pageHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; '),
};

fs.writeFileSync(
  path.join(out, 'config.json'),
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '^/(?!api(?:/|$)).*', headers: pageHeaders, continue: true },
        { src: '^/assets/(.*)$', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
        { handle: 'filesystem' },
        { src: '^/api(?:/.*)?$', dest: '/api' },
        { src: '^/.*$', dest: '/index.html' },
      ],
    },
    null,
    2
  )
);

const size = fs.statSync(path.join(fnDir, 'index.cjs')).size;
console.log(`Vercel output ready: static site + API function (${(size / 1024).toFixed(0)} KB)`);
