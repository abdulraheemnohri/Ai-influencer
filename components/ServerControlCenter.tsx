'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, CheckCircle2, Clock3,
  RefreshCw, Save, Server, ShieldCheck, SlidersHorizontal, Workflow,
} from 'lucide-react';
import type { ServerControlConfig } from '@/lib/server-control';

interface ServerSnapshot {
  ok: boolean;
  runtime: string;
  nodeVersion: string;
  platform: string;
  serverTime: string;
  uptimeSeconds: number;
  schedulerWorker: { enabled: boolean; running: boolean; intervalSeconds: number; startedAt: string | null; lastTickAt: string | null; lastSuccessAt: string | null; lastError: string | null; totalPromoted: number; lastPromotedCount: number };
  memory: { rss: number; heapUsed: number; heapTotal: number };
  storage: { configured: boolean; pathLabel: string; writable: boolean | null };
  browser: { envEnabled: boolean; requested: boolean; effective: boolean; status: string };
  queue: { total: number; ready: number; queued: number; published: number };
  logs: number;
  recentLogs?: Array<{ id: string; platform: string; title: string; outcome: string; detail: string; timestamp: string }>;
  environment?: { nodeEnv: string; port: string; customDataFile: boolean; browserFlag: boolean; adminTokenConfigured: boolean };
  config: ServerControlConfig;
}

const panel = 'rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/65';
const field = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value < 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let amount = value;
  let unit = 0;
  while (amount >= 1024 && unit < units.length - 1) { amount /= 1024; unit += 1; }
  return `${amount.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function Toggle({ label, description, checked, disabled, onChange }: {
  label: string; description: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 dark:text-slate-400">{description}</span>
      </span>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 shrink-0 accent-indigo-600 disabled:opacity-50" />
    </label>
  );
}

interface ServerControlCenterProps {
  adminToken: string;
  onAdminTokenChange: (value: string) => void;
}

export default function ServerControlCenter({ adminToken, onAdminTokenChange }: ServerControlCenterProps) {
  const [snapshot, setSnapshot] = useState<ServerSnapshot | null>(null);
  const [draft, setDraft] = useState<ServerControlConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/server/control', { cache: 'no-store', headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined });
      const data = await response.json() as ServerSnapshot & { error?: string };
      if (!response.ok) throw new Error(data.error || 'Unable to read server configuration.');
      setSnapshot(data);
      setDraft(data.config);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Server status unavailable.');
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => { if (active) void load(); });
    return () => { active = false; };
  }, [load]);

  const dirty = useMemo(() => Boolean(snapshot && draft && JSON.stringify(snapshot.config) !== JSON.stringify(draft)), [snapshot, draft]);

  const save = async () => {
    if (!draft || saving) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const response = await fetch('/api/server/control', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}) },
        body: JSON.stringify(draft),
      });
      const data = await response.json() as ServerSnapshot & { error?: string };
      if (!response.ok) throw new Error(data.error || 'Configuration save failed.');
      setSnapshot(data);
      setDraft(data.config);
      setNotice('Server configuration saved.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Configuration save failed.');
    } finally {
      setSaving(false);
    }
  };

  const update = (patch: Partial<ServerControlConfig>) => setDraft((current) => current ? { ...current, ...patch } : current);

  return (
    <div className="space-y-5 pb-4">
      <div className="relative overflow-hidden rounded-2xl border border-indigo-200/70 bg-gradient-to-br from-indigo-600 via-violet-600 to-slate-900 p-5 text-white shadow-lg shadow-indigo-950/10 dark:border-indigo-400/20">
        <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-100"><Server className="h-4 w-4" /> PulseCraft Control Plane</div>
            <h3 className="mt-2 text-2xl font-bold tracking-tight">Server Control Center</h3>
            <p className="mt-1 max-w-xl text-sm text-indigo-100">Monitor runtime health and manage server-backed automation policies from one workspace.</p>
          </div>
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold backdrop-blur hover:bg-white/15 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
        <div className="relative mt-5 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5"><span className="h-2 w-2 rounded-full bg-emerald-300" /> {snapshot?.ok ? 'Server responding' : loading ? 'Checking runtime' : 'Status unavailable'}</span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">Node {snapshot?.nodeVersion || '—'}</span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">{snapshot?.platform || 'Runtime'}</span>
        </div>
      </div>

      {error && <div role="alert" className="flex gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"><AlertTriangle className="h-4 w-4 shrink-0" />{error}</div>}
      {notice && <div role="status" className="flex gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"><CheckCircle2 className="h-4 w-4 shrink-0" />{notice}</div>}

      <section className={panel}>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Server admin access token <span className="font-normal text-rose-500">(required)</span></label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input type="password" autoComplete="off" value={adminToken} onChange={(event) => onAdminTokenChange(event.target.value)} placeholder="Enter PULSECRAFT_ADMIN_TOKEN for remote control" className={field + ' min-w-0 flex-1'} />
          <button type="button" onClick={() => void load()} disabled={loading} className="min-h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Connect / Refresh</button>
        </div>
        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">Token stays in app memory only and is not persisted by the browser or returned by the server. Generate it on the host with `openssl rand -hex 32`.</p>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Queue items', value: snapshot?.queue.total ?? '—', icon: Workflow },
          { label: 'Ready to publish', value: snapshot?.queue.ready ?? '—', icon: CheckCircle2 },
          { label: 'Publish logs', value: snapshot?.logs ?? '—', icon: Activity },
          { label: 'Process uptime', value: snapshot ? `${Math.floor(snapshot.uptimeSeconds / 3600)}h ${Math.floor((snapshot.uptimeSeconds % 3600) / 60)}m` : '—', icon: Clock3 },
        ].map((item) => {
          const Icon = item.icon;
          return <div key={item.label} className={panel}><Icon className="h-4 w-4 text-indigo-500" /><p className="mt-3 text-xl font-bold tabular-nums text-slate-900 dark:text-white">{item.value}</p><p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.label}</p></div>;
        })}
      </section>

      <section className={panel}>
        <div className="mb-4 flex items-center gap-2"><Server className="h-4 w-4 text-indigo-500" /><div><h4 className="text-sm font-bold text-slate-900 dark:text-white">Environment configuration</h4><p className="text-xs text-slate-500 dark:text-slate-400">Safe readiness indicators only; secret values are never returned.</p></div></div>
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-slate-500">Runtime mode</p><strong className="mt-1 block">{snapshot?.environment?.nodeEnv || '—'}</strong></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-slate-500">Listen port</p><strong className="mt-1 block tabular-nums">{snapshot?.environment?.port || '—'}</strong></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-slate-500">Admin token</p><strong className="mt-1 block">{snapshot?.environment?.adminTokenConfigured ? 'Configured' : 'Missing'}</strong></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-slate-500">Custom data file</p><strong className="mt-1 block">{snapshot?.environment?.customDataFile ? 'Configured' : 'Default path'}</strong></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-slate-500">Browser env flag</p><strong className="mt-1 block">{snapshot?.environment?.browserFlag ? 'Enabled' : 'Disabled'}</strong></div>
        </div>
      </section>

      <section className={panel}>
        <div className="mb-4 flex items-center gap-2"><Activity className="h-4 w-4 text-indigo-500" /><div><h4 className="text-sm font-bold text-slate-900 dark:text-white">Runtime diagnostics</h4><p className="text-xs text-slate-500 dark:text-slate-400">Live process telemetry; no secrets are returned.</p></div></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-xs text-slate-500">Memory RSS</p><p className="mt-1 font-semibold tabular-nums">{formatBytes(snapshot?.memory.rss ?? NaN)}</p></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-xs text-slate-500">Heap used / total</p><p className="mt-1 font-semibold tabular-nums">{formatBytes(snapshot?.memory.heapUsed ?? NaN)} / {formatBytes(snapshot?.memory.heapTotal ?? NaN)}</p></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-xs text-slate-500">Server clock</p><p className="mt-1 truncate font-semibold text-xs">{snapshot?.serverTime ? new Date(snapshot.serverTime).toLocaleString() : '—'}</p></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-xs text-slate-500">Storage</p><p className="mt-1 truncate font-semibold text-xs">{snapshot?.storage.pathLabel || '—'}</p><p className="text-[11px] text-slate-500">{snapshot?.storage.writable === true ? 'Writable' : snapshot?.storage.writable === false ? 'Not writable' : 'Not checked'}</p></div>
        </div>
      </section>

      <section className={panel}>
        <div className="mb-4 flex items-center gap-2"><Workflow className="h-4 w-4 text-indigo-500" /><div><h4 className="text-sm font-bold text-slate-900 dark:text-white">Background scheduler worker</h4><p className="text-xs text-slate-500 dark:text-slate-400">Server-side due reminders; publication still requires creator confirmation.</p></div></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-xs text-slate-500">Worker state</p><p className="mt-1 font-semibold">{snapshot?.schedulerWorker.running ? 'Running' : snapshot?.schedulerWorker.enabled ? 'Enabled · not running' : 'Disabled · opt-in required'}</p></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-xs text-slate-500">Check interval</p><p className="mt-1 font-semibold tabular-nums">{snapshot?.schedulerWorker.intervalSeconds ?? '—'} sec</p></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-xs text-slate-500">Promoted this tick</p><p className="mt-1 font-semibold tabular-nums">{snapshot?.schedulerWorker.lastPromotedCount ?? '—'}</p></div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"><p className="text-xs text-slate-500">Total promoted</p><p className="mt-1 font-semibold tabular-nums">{snapshot?.schedulerWorker.totalPromoted ?? '—'}</p></div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950"><p className="text-slate-500">Last worker tick</p><strong className="mt-1 block">{snapshot?.schedulerWorker.lastTickAt ? new Date(snapshot.schedulerWorker.lastTickAt).toLocaleString() : 'Not run yet'}</strong></div>
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950"><p className="text-slate-500">Last successful tick</p><strong className="mt-1 block">{snapshot?.schedulerWorker.lastSuccessAt ? new Date(snapshot.schedulerWorker.lastSuccessAt).toLocaleString() : 'Not successful yet'}</strong></div>
        </div>
        {snapshot?.schedulerWorker.lastError ? <p role="alert" className="mt-3 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">Latest worker error: {snapshot.schedulerWorker.lastError}</p> : <p className="mt-3 text-xs text-slate-500">No worker errors reported by this process.</p>}
        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">Enable `PULSECRAFT_SCHEDULER_WORKER_ENABLED=true` on exactly one long-running server instance. Leave it false on other replicas. Metrics are process-local and reset after restart; multi-instance queue processing requires shared transactional storage and leader coordination.</p>
      </section>

      <section className={panel}>
        <div className="mb-4 flex items-center gap-2"><Activity className="h-4 w-4 text-indigo-500" /><div><h4 className="text-sm font-bold text-slate-900 dark:text-white">Recent server activity</h4><p className="text-xs text-slate-500 dark:text-slate-400">Latest publishing outcomes from the server audit log.</p></div></div>
        {snapshot?.recentLogs?.length ? <div className="space-y-2">{snapshot.recentLogs.map((entry) => <div key={entry.id} className="rounded-xl border border-slate-200/80 p-3 dark:border-slate-800"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-xs text-slate-800 dark:text-slate-100">{entry.platform} · {entry.title}</strong><span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">{entry.outcome}</span></div><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{entry.detail}</p><p className="mt-1 text-[10px] text-slate-400">{new Date(entry.timestamp).toLocaleString()}</p></div>)}</div> : <p className="text-xs text-slate-500">No publish activity recorded yet.</p>}
      </section>

      <section className={panel}>
        <div className="mb-4 flex items-center gap-2"><SlidersHorizontal className="h-4 w-4 text-indigo-500" /><div><h4 className="text-sm font-bold text-slate-900 dark:text-white">Server operations</h4><p className="text-xs text-slate-500 dark:text-slate-400">These settings are stored on the server and applied by server APIs.</p></div></div>
        {draft ? <div className="space-y-3">
          <Toggle label="Scheduler enabled" description="Allow the server scheduler and publish dispatch routes to operate." checked={draft.schedulerEnabled} onChange={(value) => update({ schedulerEnabled: value })} />
          <Toggle label="Due-time reminders" description="Allow due Ready posts to enter the creator confirmation queue." checked={draft.dueRemindersEnabled} onChange={(value) => update({ dueRemindersEnabled: value })} />
          <Toggle label="Request local browser assistance" description="UI preference only. The server environment flag must also be enabled; browser automation never submits posts." checked={draft.browserAssistanceRequested} onChange={(value) => update({ browserAssistanceRequested: value })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Maximum queue items<input className={field + ' mt-1'} type="number" min={10} max={5000} value={draft.maxQueueItems} onChange={(event) => update({ maxQueueItems: Number(event.target.value) })} /></label>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Publish log retention<input className={field + ' mt-1'} type="number" min={10} max={1000} value={draft.publishLogRetention} onChange={(event) => update({ publishLogRetention: Number(event.target.value) })} /></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <span className="text-xs text-slate-500">{dirty ? 'Unsaved changes' : 'Configuration is synchronized'}</span>
            <button type="button" onClick={() => void save()} disabled={!dirty || saving} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"><Save className="h-4 w-4" />{saving ? 'Saving…' : 'Save server settings'}</button>
          </div>
        </div> : <p className="text-sm text-slate-500">Loading server configuration…</p>}
      </section>

      <section className={panel}>
        <div className="mb-3 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-500" /><div><h4 className="text-sm font-bold text-slate-900 dark:text-white">Security & capability gates</h4><p className="text-xs text-slate-500 dark:text-slate-400">Requested features are shown separately from effective server capabilities.</p></div></div>
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-950"><span>Local browser environment flag</span><strong>{snapshot?.browser.envEnabled ? 'Enabled' : 'Disabled'}</strong></div>
          <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-950"><span>Browser assistance effective state</span><strong>{snapshot?.browser.effective ? 'Enabled' : 'Off'}</strong></div>
          <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-950"><span>Storage access</span><strong>{snapshot?.storage.writable === true ? 'Writable' : 'Check deployment permissions'}</strong></div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">Secrets, OAuth tokens, cookies, and browser profile paths are never displayed. To change environment-level switches or restart the Node process, use the self-hosted server terminal or service manager.</p>
      </section>
    </div>
  );
}
