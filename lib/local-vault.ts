import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';

export type LocalConfigGroup = 'Security' | 'AI provider' | 'Social OAuth' | 'Runtime';

export interface LocalConfigField {
  key: string;
  label: string;
  group: LocalConfigGroup;
  description: string;
  secret: boolean;
}

export const LOCAL_CONFIG_FIELDS: LocalConfigField[] = [
  { key: 'PULSECRAFT_ADMIN_TOKEN', label: 'Local administrator token', group: 'Security', description: 'Required to protect local server settings and publishing actions.', secret: true },
  { key: 'GEMINI_API_KEY', label: 'Google Gemini API key', group: 'AI provider', description: 'Optional online AI. Core local workspace remains available without it.', secret: true },
  { key: 'OPENAI_API_KEY', label: 'OpenAI API key', group: 'AI provider', description: 'Optional OpenAI provider credential.', secret: true },
  { key: 'ANTHROPIC_API_KEY', label: 'Anthropic API key', group: 'AI provider', description: 'Optional Anthropic provider credential.', secret: true },
  { key: 'GROQ_API_KEY', label: 'Groq API key', group: 'AI provider', description: 'Optional Groq inference credential.', secret: true },
  { key: 'OPENROUTER_API_KEY', label: 'OpenRouter API key', group: 'AI provider', description: 'Optional OpenRouter credential.', secret: true },
  { key: 'MISTRAL_API_KEY', label: 'Mistral API key', group: 'AI provider', description: 'Optional Mistral provider credential.', secret: true },
  { key: 'INSTAGRAM_CLIENT_ID', label: 'Instagram App ID', group: 'Social OAuth', description: 'Optional Meta developer application ID.', secret: true },
  { key: 'INSTAGRAM_CLIENT_SECRET', label: 'Instagram App Secret', group: 'Social OAuth', description: 'Optional Meta developer application secret.', secret: true },
  { key: 'TIKTOK_CLIENT_KEY', label: 'TikTok Client Key', group: 'Social OAuth', description: 'Optional TikTok developer app key.', secret: true },
  { key: 'TIKTOK_CLIENT_SECRET', label: 'TikTok Client Secret', group: 'Social OAuth', description: 'Optional TikTok developer app secret.', secret: true },
  { key: 'YOUTUBE_CLIENT_ID', label: 'YouTube OAuth Client ID', group: 'Social OAuth', description: 'Optional Google OAuth client ID for YouTube.', secret: true },
  { key: 'YOUTUBE_CLIENT_SECRET', label: 'YouTube OAuth Client Secret', group: 'Social OAuth', description: 'Optional Google OAuth client secret.', secret: true },
  { key: 'X_CLIENT_ID', label: 'X OAuth Client ID', group: 'Social OAuth', description: 'Optional X developer application ID.', secret: true },
  { key: 'X_CLIENT_SECRET', label: 'X OAuth Client Secret', group: 'Social OAuth', description: 'Optional X developer application secret.', secret: true },
  { key: 'LINKEDIN_CLIENT_ID', label: 'LinkedIn Client ID', group: 'Social OAuth', description: 'Optional LinkedIn developer app ID.', secret: true },
  { key: 'LINKEDIN_CLIENT_SECRET', label: 'LinkedIn Client Secret', group: 'Social OAuth', description: 'Optional LinkedIn developer app secret.', secret: true },
  { key: 'FACEBOOK_APP_ID', label: 'Facebook App ID', group: 'Social OAuth', description: 'Optional Meta developer application ID.', secret: true },
  { key: 'FACEBOOK_APP_SECRET', label: 'Facebook App Secret', group: 'Social OAuth', description: 'Optional Meta developer application secret.', secret: true },
  { key: 'THREADS_APP_ID', label: 'Threads App ID', group: 'Social OAuth', description: 'Optional Meta Threads application ID.', secret: true },
  { key: 'THREADS_APP_SECRET', label: 'Threads App Secret', group: 'Social OAuth', description: 'Optional Meta Threads application secret.', secret: true },
  { key: 'PINTEREST_APP_ID', label: 'Pinterest App ID', group: 'Social OAuth', description: 'Optional Pinterest developer app ID.', secret: true },
  { key: 'PINTEREST_APP_SECRET', label: 'Pinterest App Secret', group: 'Social OAuth', description: 'Optional Pinterest developer app secret.', secret: true },
  { key: 'SNAPCHAT_CLIENT_ID', label: 'Snapchat Client ID', group: 'Social OAuth', description: 'Optional Snap developer app ID.', secret: true },
  { key: 'SNAPCHAT_CLIENT_SECRET', label: 'Snapchat Client Secret', group: 'Social OAuth', description: 'Optional Snap developer app secret.', secret: true },
  { key: 'REDDIT_CLIENT_ID', label: 'Reddit Client ID', group: 'Social OAuth', description: 'Optional Reddit application ID.', secret: true },
  { key: 'REDDIT_CLIENT_SECRET', label: 'Reddit Client Secret', group: 'Social OAuth', description: 'Optional Reddit application secret.', secret: true },
  { key: 'LINKEDIN_API_VERSION', label: 'LinkedIn API version', group: 'Runtime', description: 'Optional YYYYMM version override. Default: 202611.', secret: false },
];

type VaultPayload = Record<string, string>;
interface EncryptedVault {
  version: 1;
  algorithm: 'aes-256-gcm';
  iv: string;
  tag: string;
  ciphertext: string;
}

const INTERNAL_VAULT_KEYS = [
  'PULSECRAFT_OAUTH_SESSIONS',
  'PULSECRAFT_DIRECT_CONNECTOR_SESSIONS',
];
const ALLOWED_KEYS = new Set([
  ...LOCAL_CONFIG_FIELDS.map((field) => field.key),
  ...INTERNAL_VAULT_KEYS,
]);
const initialEnvironment = new Map<string, string>();

function paths(): { vaultFile: string; keyFile: string } {
  const stateFile = process.env.PULSECRAFT_DATA_FILE || join(process.cwd(), 'data', 'scheduler-state.json');
  const vaultFile = process.env.PULSECRAFT_CONFIG_FILE || join(dirname(stateFile), 'local-config.enc.json');
  return { vaultFile, keyFile: `${vaultFile}.key` };
}

function readKey(keyFile: string, create: boolean): Buffer {
  if (existsSync(keyFile)) {
    const key = readFileSync(keyFile);
    if (key.length !== 32) throw new Error('Local configuration encryption key is invalid. Restore it from backup.');
    return key;
  }
  if (!create) throw new Error('Local configuration key is missing. Restore the matching .key file from backup.');
  mkdirSync(dirname(keyFile), { recursive: true });
  const key = randomBytes(32);
  try {
    writeFileSync(keyFile, key, { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return readKey(keyFile, false);
    throw error;
  }
  try { chmodSync(keyFile, 0o600); } catch { /* Windows ACLs are controlled by the signed-in OS user. */ }
  return key;
}

function readVault(): VaultPayload {
  const { vaultFile, keyFile } = paths();
  if (!existsSync(vaultFile)) return {};
  const envelope = JSON.parse(readFileSync(vaultFile, 'utf8')) as EncryptedVault;
  if (envelope.version !== 1 || envelope.algorithm !== 'aes-256-gcm') {
    throw new Error('Unsupported local configuration vault format.');
  }
  const key = readKey(keyFile, false);
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  const parsed = JSON.parse(plaintext) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Local configuration vault payload is invalid.');
  }
  return parsed as VaultPayload;
}

function writeVault(payload: VaultPayload): void {
  const { vaultFile, keyFile } = paths();
  mkdirSync(dirname(vaultFile), { recursive: true });
  const key = readKey(keyFile, true);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);
  const envelope: EncryptedVault = {
    version: 1,
    algorithm: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
  const temporaryFile = `${vaultFile}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(envelope), { encoding: 'utf8', mode: 0o600 });
  try { chmodSync(temporaryFile, 0o600); } catch { /* Windows ACLs are controlled by the signed-in OS user. */ }
  renameSync(temporaryFile, vaultFile);
}

export function getLocalConfigValue(key: string): string | undefined {
  if (!ALLOWED_KEYS.has(key)) return undefined;
  const stored = readVault()[key];
  if (typeof stored === 'string' && stored.length > 0) return stored;
  return process.env[key]?.trim() || undefined;
}

export function getLocalVaultValue(key: string): string | undefined {
  if (!ALLOWED_KEYS.has(key)) return undefined;
  const value = readVault()[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function setLocalConfigValues(
  values: Record<string, string | null>,
): { saved: string[]; cleared: string[] } {
  const vault = readVault();
  const saved: string[] = [];
  const cleared: string[] = [];
  for (const [key, raw] of Object.entries(values)) {
    if (!ALLOWED_KEYS.has(key)) throw new Error(`Unsupported local configuration field: ${key}`);
    if (raw === null || raw === '') {
      delete vault[key];
      const initial = initialEnvironment.get(key);
      if (initial) process.env[key] = initial;
      else if (LOCAL_CONFIG_FIELDS.some((field) => field.key === key)) delete process.env[key];
      cleared.push(key);
      continue;
    }
    if (typeof raw !== 'string' || raw.length > 8192) {
      throw new Error(`Invalid value for ${key}; values must be text no longer than 8192 characters.`);
    }
    const value = raw.trim();
    if (!value) {
      delete vault[key];
      const initial = initialEnvironment.get(key);
      if (initial) process.env[key] = initial;
      else if (LOCAL_CONFIG_FIELDS.some((field) => field.key === key)) delete process.env[key];
      cleared.push(key);
      continue;
    }
    if (key === 'PULSECRAFT_ADMIN_TOKEN' && value.length < 32) {
      throw new Error('The local administrator token must contain at least 32 characters.');
    }
    if (key === 'LINKEDIN_API_VERSION' && !/^20\d{2}(0[1-9]|1[0-2])$/.test(value)) {
      throw new Error('LinkedIn API version must use a valid YYYYMM value.');
    }
    vault[key] = value;
    process.env[key] = value;
    saved.push(key);
  }
  writeVault(vault);
  return { saved, cleared };
}

export function hydrateLocalConfigIntoProcessEnv(): void {
  for (const field of LOCAL_CONFIG_FIELDS) {
    if (!initialEnvironment.has(field.key) && process.env[field.key]) {
      initialEnvironment.set(field.key, process.env[field.key] as string);
    }
  }
  const vault = readVault();
  for (const [key, value] of Object.entries(vault)) {
    if (ALLOWED_KEYS.has(key) && typeof value === 'string' && value.length > 0) {
      process.env[key] = value;
    }
  }
}

export function getLocalConfigStatuses(): Array<{
  key: string;
  label: string;
  group: LocalConfigGroup;
  description: string;
  secret: boolean;
  configured: boolean;
  source: 'local-vault' | 'environment' | 'missing';
}> {
  const vault = readVault();
  return LOCAL_CONFIG_FIELDS.map((field) => ({
    key: field.key,
    label: field.label,
    group: field.group,
    description: field.description,
    secret: field.secret,
    configured: Boolean(vault[field.key] || process.env[field.key]?.trim()),
    source: vault[field.key] ? 'local-vault' : process.env[field.key]?.trim() ? 'environment' : 'missing',
  }));
}

export function getLocalAdminConfigured(): boolean {
  return Boolean(getLocalConfigValue('PULSECRAFT_ADMIN_TOKEN'));
}

export function isLocalLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1';
}
