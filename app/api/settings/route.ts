import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import {
  getServerProjectConfig,
  resetServerProjectConfig,
  updateServerProjectConfig,
} from '@/lib/server-store';
import type { ProjectControlConfig, SchedulerCadence } from '@/lib/studio-types';

function sanitizeProjectConfigPatch(
  raw: Record<string, unknown>
): Partial<ProjectControlConfig> {
  const patch: Partial<ProjectControlConfig> = {};

  if (typeof raw.workspaceName === 'string' && raw.workspaceName.trim()) {
    patch.workspaceName = raw.workspaceName.trim().slice(0, 48);
  }
  if (typeof raw.creatorHandle === 'string' && raw.creatorHandle.trim()) {
    patch.creatorHandle = raw.creatorHandle.trim().slice(0, 48);
  }
  if (typeof raw.timezone === 'string' && raw.timezone.trim()) {
    patch.timezone = raw.timezone.trim().slice(0, 64);
  }
  if (
    raw.cadence === 'prime' ||
    raw.cadence === 'balanced' ||
    raw.cadence === 'high'
  ) {
    patch.cadence = raw.cadence as SchedulerCadence;
  }
  if (typeof raw.autoFlagCollisions === 'boolean') {
    patch.autoFlagCollisions = raw.autoFlagCollisions;
  }
  if (typeof raw.requireDecisionGate === 'boolean') {
    patch.requireDecisionGate = raw.requireDecisionGate;
  }
  if (typeof raw.enforceDailyCaps === 'boolean') {
    patch.enforceDailyCaps = raw.enforceDailyCaps;
  }
  if (typeof raw.autoSuggestHashtags === 'boolean') {
    patch.autoSuggestHashtags = raw.autoSuggestHashtags;
  }
  if (typeof raw.compactMode === 'boolean') {
    patch.compactMode = raw.compactMode;
  }
  if (typeof raw.minReadinessScore === 'number' && Number.isFinite(raw.minReadinessScore)) {
    patch.minReadinessScore = Math.max(40, Math.min(95, Math.round(raw.minReadinessScore)));
  }

  return patch;
}

export async function GET(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  return NextResponse.json({
    config: getServerProjectConfig(),
    updatedAt: new Date().toISOString(),
  });
}

export async function PUT(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  let sameOrigin = false;
  try { sameOrigin = !!origin && new URL(origin).origin === req.nextUrl.origin; }
  catch { sameOrigin = false; }
  if (!sameOrigin) return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const patch = sanitizeProjectConfigPatch(body);
    const config = updateServerProjectConfig(patch);
    return NextResponse.json({
      config,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Invalid project settings payload.',
      },
      { status: 400 }
    );
  }
}

export async function POST(req: NextRequest) {
  return PUT(req);
}

export async function DELETE(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  let sameOrigin = false;
  try { sameOrigin = !!origin && new URL(origin).origin === req.nextUrl.origin; }
  catch { sameOrigin = false; }
  if (!sameOrigin) return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  const config = resetServerProjectConfig();
  return NextResponse.json({
    config,
    reset: true,
    updatedAt: new Date().toISOString(),
  });
}
