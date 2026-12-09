import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import type { SocialPlatform } from '@/lib/studio-types';
import { getServerControlConfig } from '@/lib/server-store';
import type { BrowserContext as PlaywrightBrowserContext } from 'playwright';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const urls: Record<SocialPlatform, string> = {
  Instagram: 'https://www.instagram.com/',
  TikTok: 'https://www.tiktok.com/upload',
  YouTube: 'https://studio.youtube.com/',
  X: 'https://x.com/compose/post',
  LinkedIn: 'https://www.linkedin.com/feed/',
  Facebook: 'https://www.facebook.com/',
  Threads: 'https://www.threads.net/',
  Pinterest: 'https://www.pinterest.com/pin-creation-tool/',
  Snapchat: 'https://my.snapchat.com/',
  Reddit: 'https://www.reddit.com/submit',
};

type BrowserContext = PlaywrightBrowserContext;
const browserGlobal = globalThis as typeof globalThis & { __pulsecraftBrowserContext?: BrowserContext };

function enabled() {
  return process.env.PULSECRAFT_BROWSER_AUTOMATION_ENABLED === 'true' && getServerControlConfig().browserAssistanceRequested;
}

function isLocalRequest(req: NextRequest) {
  const host = req.nextUrl.hostname.toLowerCase();
  const loopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
  const origin = req.headers.get('origin');
  return loopback && !!origin && new URL(origin).origin === req.nextUrl.origin;
}

export async function GET(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  if (!enabled()) return NextResponse.json({ enabled: false, status: 'disabled' });
  try {
    await import('playwright');
    return NextResponse.json({
      enabled: true,
      status: browserGlobal.__pulsecraftBrowserContext ? 'running' : 'ready',
      mode: 'creator-assisted',
      finalSubmitRequiresCreator: true,
    });
  } catch {
    return NextResponse.json({
      enabled: true,
      status: 'playwright-not-installed',
      installCommand: 'npm install && npx playwright install chromium',
    }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  if (!isLocalRequest(req)) return NextResponse.json({ error: 'Browser assistance is restricted to same-origin localhost requests.' }, { status: 403 });
  if (!enabled()) return NextResponse.json({ error: 'Browser assistance is disabled. Enable it in the local server environment first.' }, { status: 403 });

  try {
    const body = (await req.json()) as { platform?: SocialPlatform };
    const platform = body.platform;
    if (!platform || !Object.hasOwn(urls, platform)) {
      return NextResponse.json({ error: 'A supported platform is required.' }, { status: 400 });
    }

    const { chromium } = await import('playwright');
    if (!browserGlobal.__pulsecraftBrowserContext) {
      const profileDir = resolve(process.env.PULSECRAFT_BROWSER_PROFILE_DIR || join(homedir(), '.pulsecraft', 'browser-profile'));
      mkdirSync(profileDir, { recursive: true, mode: 0o700 });
      browserGlobal.__pulsecraftBrowserContext = await chromium.launchPersistentContext(profileDir, {
        headless: false,
        viewport: { width: 1365, height: 900 },
        args: ['--no-first-run'],
      });
    }

    const context = browserGlobal.__pulsecraftBrowserContext;
    const page = context.pages()[0] || await context.newPage();
    await page.goto(urls[platform], { waitUntil: 'domcontentloaded', timeout: 45000 });
    return NextResponse.json({
      success: true,
      platform,
      opened: true,
      message: 'Platform opened in your local assisted browser. Sign in normally if needed, review the post, and submit it yourself.',
      finalSubmitRequiresCreator: true,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to open the assisted browser.' },
      { status: 503 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  if (!isLocalRequest(req)) {
    return NextResponse.json({ error: 'Browser assistance is restricted to same-origin localhost requests.' }, { status: 403 });
  }
  try {
    await browserGlobal.__pulsecraftBrowserContext?.close();
    delete browserGlobal.__pulsecraftBrowserContext;
    return NextResponse.json({ success: true, status: 'closed' });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to close assisted browser.' },
      { status: 500 }
    );
  }
}
