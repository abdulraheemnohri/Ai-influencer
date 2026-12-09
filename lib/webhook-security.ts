import { lookup as dnsLookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import type { IncomingMessage, RequestOptions } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP } from 'node:net';

const blockedIpv4 = new BlockList();
for (const [subnet, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blockedIpv4.addSubnet(subnet, prefix, 'ipv4');
}

const allowedPrivateIpv4 = new BlockList();
for (const [subnet, prefix] of [
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
] as const) {
  allowedPrivateIpv4.addSubnet(subnet, prefix, 'ipv4');
}

const globalIpv6 = new BlockList();
globalIpv6.addSubnet('2000::', 3, 'ipv6');

const allowedPrivateIpv6 = new BlockList();
allowedPrivateIpv6.addSubnet('::1', 128, 'ipv6');
allowedPrivateIpv6.addSubnet('fc00::', 7, 'ipv6');

const blockedIpv6 = new BlockList();
for (const [subnet, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['::ffff:0:0', 96],
  ['64:ff9b::', 96],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
] as const) {
  blockedIpv6.addSubnet(subnet, prefix, 'ipv6');
}

const DEFAULT_RESPONSE_LIMIT = 64 * 1024;
const DEFAULT_TIMEOUT_MS = 10_000;

export interface WebhookHttpResult {
  status: number;
  body: string;
  contentType: string;
  ok: boolean;
}

export class WebhookValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WebhookValidationError';
  }
}

function normalizeHostname(url: URL): string {
  return url.hostname.replace(/^\[/, '').replace(/\]$/, '').replace(/\.$/, '').toLowerCase();
}

export function isExplicitPrivateWebhookAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return allowedPrivateIpv4.check(address, 'ipv4');
  if (family === 6) return allowedPrivateIpv6.check(address, 'ipv6');
  return false;
}

export function isAllowedWebhookAddress(
  address: string,
  allowPrivateNetwork = false,
): boolean {
  const family = isIP(address);
  if (family === 4) {
    const isPublic = !blockedIpv4.check(address, 'ipv4');
    return isPublic || (allowPrivateNetwork && isExplicitPrivateWebhookAddress(address));
  }
  if (family === 6) {
    const isGlobal = globalIpv6.check(address, 'ipv6') &&
      !blockedIpv6.check(address, 'ipv6');
    return isGlobal || (allowPrivateNetwork && isExplicitPrivateWebhookAddress(address));
  }
  return false;
}

export function parseWebhookUrl(
  raw: string,
  allowPrivateNetwork = process.env.PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK === 'true',
): URL {
  if (typeof raw !== 'string' || raw.trim().length === 0 || raw.length > 2048) {
    throw new WebhookValidationError('Webhook URL must be a non-empty URL up to 2048 characters.');
  }

  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new WebhookValidationError('Webhook URL is not a valid absolute URL.');
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new WebhookValidationError('Webhook URL must use HTTPS or explicitly enabled private HTTP.');
  }
  if (url.username || url.password || url.hash) {
    throw new WebhookValidationError('Webhook URLs must not contain credentials or fragments.');
  }

  if (!allowPrivateNetwork) {
    if (url.protocol !== 'https:') {
      throw new WebhookValidationError('Public webhook endpoints must use HTTPS. Private HTTP targets require PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK=true.');
    }
    if (url.port && url.port !== '443') {
      throw new WebhookValidationError('Public webhook endpoints must use HTTPS port 443. Custom ports require the private-network opt-in.');
    }
  }

  const host = normalizeHostname(url);
  if (!host || host === 'localhost' || host.endsWith('.localhost') ||
      host.endsWith('.local') || host.endsWith('.internal') ||
      host.endsWith('.lan') || host.endsWith('.test') ||
      host.endsWith('.invalid') || host.endsWith('.example')) {
    if (!allowPrivateNetwork) {
      throw new WebhookValidationError('Local and reserved hostnames are blocked for webhooks by default.');
    }
  }

  if (isIP(host) && !isAllowedWebhookAddress(host, allowPrivateNetwork)) {
    throw new WebhookValidationError('Private, loopback, link-local, or reserved IP addresses are blocked for webhooks.');
  }

  return url;
}

interface ResolvedWebhookTarget {
  url: URL;
  hostname: string;
  address: string;
  family: 4 | 6;
}

async function resolveWebhookTarget(rawUrl: string): Promise<ResolvedWebhookTarget> {
  const allowPrivateNetwork = process.env.PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK === 'true';
  const url = parseWebhookUrl(rawUrl, allowPrivateNetwork);
  const hostname = normalizeHostname(url);

  const records = isIP(hostname)
    ? [{ address: hostname, family: isIP(hostname) }]
    : await dnsLookup(hostname, { all: true, verbatim: true });

  if (!records.length) {
    throw new WebhookValidationError('Webhook hostname did not resolve to an IP address.');
  }
  if (records.some((record) => !isAllowedWebhookAddress(record.address, allowPrivateNetwork))) {
    throw new WebhookValidationError('Webhook hostname resolves to a private, loopback, link-local, or reserved address and was blocked.');
  }

  const needsPrivateTransport = url.protocol !== 'https:' || Boolean(url.port && url.port !== '443');
  if (
    needsPrivateTransport &&
    (!allowPrivateNetwork || !records.every((record) => isExplicitPrivateWebhookAddress(record.address)))
  ) {
    throw new WebhookValidationError('HTTP and non-standard ports are allowed only for explicitly enabled private/LAN webhook destinations. Public targets must use HTTPS port 443.');
  }

  const selected = records[0];
  return {
    url,
    hostname,
    address: selected.address,
    family: selected.family as 4 | 6,
  };
}

/**
 * Send one JSON webhook request to a DNS-validated, pinned destination.
 * Redirects are never followed, preventing a public endpoint from redirecting
 * the server to an internal address after validation.
 */
export async function validateWebhookUrl(rawUrl: string): Promise<URL> {
  return (await resolveWebhookTarget(rawUrl)).url;
}

export async function postWebhookJson(
  rawUrl: string,
  payload: unknown,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  responseLimit = DEFAULT_RESPONSE_LIMIT,
): Promise<WebhookHttpResult> {
  const target = await resolveWebhookTarget(rawUrl);
  const serialized = JSON.stringify(payload);
  if (typeof serialized !== 'string') {
    throw new Error('Webhook payload must be JSON-serializable.');
  }
  if (Buffer.byteLength(serialized, 'utf8') > 1024 * 1024) {
    throw new Error('Webhook request payload exceeds the 1 MiB safety limit.');
  }

  const pinnedLookup: NonNullable<RequestOptions['lookup']> = (
    _hostname,
    options,
    callback,
  ) => {
    if (typeof options === 'object' && options !== null && options.all) {
      callback(null, [{ address: target.address, family: target.family }]);
    } else {
      callback(null, target.address, target.family);
    }
  };

  const requestOptions: RequestOptions = {
    protocol: target.url.protocol,
    hostname: target.hostname,
    port: target.url.port ? Number(target.url.port) : undefined,
    method: 'POST',
    path: `${target.url.pathname}${target.url.search}`,
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(serialized, 'utf8'),
      Accept: 'application/json, text/plain, */*',
      Host: target.url.host,
    },
    lookup: pinnedLookup,
  };

  return await new Promise<WebhookHttpResult>((resolve, reject) => {
    let absoluteTimeout: ReturnType<typeof setTimeout> | undefined;
    let destroyRequest: ((error: Error) => void) | undefined;
    let responseAbortReason: Error | undefined;
    const clearDeadline = () => {
      if (absoluteTimeout) clearTimeout(absoluteTimeout);
    };

    const onResponse = (response: IncomingMessage) => {
      const chunks: Buffer[] = [];
      let received = 0;
      response.on('data', (chunk: Buffer | string) => {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        received += buffer.length;
        if (received > responseLimit) {
          const error = new Error('Webhook response exceeded the configured size limit.');
          // Destroy both the readable response and its request/socket so the
          // peer cannot keep streaming discarded bytes after the limit.
          responseAbortReason = error;
          clearDeadline();
          destroyRequest?.(error);
          response.destroy();
          return;
        }
        chunks.push(buffer);
      });
      response.on('end', () => {
        clearDeadline();
        const body = Buffer.concat(chunks).toString('utf8');
        const status = response.statusCode || 0;
        resolve({
          status,
          body,
          contentType: String(response.headers['content-type'] || ''),
          ok: status >= 200 && status < 300,
        });
      });
      response.on('aborted', () => {
        clearDeadline();
        reject(responseAbortReason || new Error('Webhook response was aborted before completion.'));
      });
      response.on('error', (error) => {
        clearDeadline();
        reject(responseAbortReason || error);
      });
    };

    const req = target.url.protocol === 'https:'
      ? httpsRequest({
          ...requestOptions,
          servername: isIP(target.hostname) ? undefined : target.hostname,
        }, onResponse)
      : httpRequest(requestOptions, onResponse);
    destroyRequest = (error) => req.destroy(error);

    // This is a true wall-clock deadline. It is cleared only after the entire
    // response ends (or the request errors), not when the request object closes.
    absoluteTimeout = setTimeout(() => {
      req.destroy(new Error('Webhook request exceeded the total time limit.'));
    }, timeoutMs);
    absoluteTimeout.unref?.();
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('Webhook request timed out while waiting for activity.'));
    });
    req.on('error', (error) => {
      clearDeadline();
      reject(error);
    });
    req.end(serialized);
  });
}


/**
 * A generic 2xx means the webhook accepted the request, not that the social
 * post is live. Only an explicit JSON publication receipt may mark it Published.
 */
export function hasVerifiedWebhookPublication(
  response: WebhookHttpResult,
): boolean {
  if (!response.ok || !response.contentType.toLowerCase().includes('application/json')) {
    return false;
  }
  try {
    const receipt = JSON.parse(response.body) as {
      published?: unknown;
      platformPostId?: unknown;
    };
    return receipt.published === true &&
      typeof receipt.platformPostId === 'string' &&
      receipt.platformPostId.trim().length > 0 &&
      receipt.platformPostId.trim().length <= 256;
  } catch {
    return false;
  }
}
