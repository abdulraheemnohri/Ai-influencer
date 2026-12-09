import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
await build({
  entryPoints: ['server.ts'],
  outfile: 'dist/server.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  packages: 'external',
  sourcemap: false,
  minify: false,
  tsconfig: 'tsconfig.json',
  logLevel: 'info',
});
console.log('Bundled local PulseCraft server to dist/server.cjs');
