import { spawnSync } from 'node:child_process';

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const pack = spawnSync(npmCommand, ['pack', '--dry-run', '--json'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
  env: { ...process.env, npm_config_loglevel: 'silent' },
});

if (pack.error) throw pack.error;
if (pack.status !== 0) {
  process.stderr.write(pack.stderr || '');
  throw new Error(`npm pack --dry-run failed with exit code ${pack.status}.`);
}

let report;
try {
  report = JSON.parse(pack.stdout);
} catch {
  throw new Error('npm pack did not return valid JSON. Raw output: ' + pack.stdout.slice(0, 1000));
}

const files = Array.isArray(report?.[0]?.files)
  ? report[0].files.map((file) => String(file.path))
  : [];
if (files.length === 0) throw new Error('The npm package contains no files.');

const required = [
  'app/page.tsx',
  'components/InfluencerStudioApp.tsx',
  'lib/studio-types.ts',
  'server.ts',
  'scripts/start.mjs',
  'scripts/smoke-server.mjs',
  'scripts/verify-package.mjs',
  'next.config.ts',
  'postcss.config.mjs',
  '.env.example',
  'README.md',
];
const missing = required.filter((path) => !files.includes(path));

const forbidden = files.filter((path) =>
  path === '.env' ||
  (/^\.env\./.test(path) && path !== '.env.example') ||
  /(^|\/)data\//.test(path) ||
  /(^|\/)\.playwright\//.test(path) ||
  /(^|\/)\.next\//.test(path) ||
  /(^|\/)coverage\//.test(path) ||
  /(^|\/)tests\//.test(path) ||
  /(^|\/)\.github\//.test(path) ||
  /(^|\/)node_modules\//.test(path) ||
  /(^|\/)\.git\//.test(path) ||
  /(^|\/)release\//.test(path)
);

if (missing.length || forbidden.length) {
  if (missing.length) process.stderr.write(`Missing required package files: ${missing.join(', ')}\n`);
  if (forbidden.length) process.stderr.write(`Unsafe/unwanted package files: ${forbidden.join(', ')}\n`);
  process.exitCode = 1;
} else {
  const size = report[0].size || 0;
  console.info(`Package contents verified: ${files.length} files, ${(size / 1024 / 1024).toFixed(2)} MiB compressed.`);
  console.info('Required application files are present; secrets, local data, test files, and CI configuration are excluded.');
}
