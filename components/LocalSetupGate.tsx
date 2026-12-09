'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clipboard, KeyRound, LockKeyhole, RefreshCw, ShieldCheck, WifiOff } from 'lucide-react';

interface LocalSetupGateProps {
  adminToken: string;
  onAuthenticated: (token: string) => void;
}

type SetupStatus = {
  setupRequired: boolean;
  localOrigin: boolean;
  mode: string;
};

const SESSION_KEY = 'pulsecraft_local_admin_session_v1';

export default function LocalSetupGate({
  adminToken,
  onAuthenticated,
}: LocalSetupGateProps) {
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [tokenInput, setTokenInput] = useState('');
  const [generatedToken, setGeneratedToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const verifyToken = useCallback(async (token: string) => {
    if (!token.trim()) return false;
    const response = await fetch('/api/server/control', {
      headers: { Authorization: `Bearer ${token.trim()}` },
      cache: 'no-store',
    });
    if (!response.ok) return false;
    try { sessionStorage.setItem(SESSION_KEY, token.trim()); } catch { /* private browsing may disable storage */ }
    onAuthenticated(token.trim());
    return true;
  }, [onAuthenticated]);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      try {
        const response = await fetch('/api/local-config/status', { cache: 'no-store' });
        const payload = await response.json() as SetupStatus;
        if (!response.ok) throw new Error('Unable to inspect local setup status.');
        if (!active) return;
        setStatus(payload);

        let saved = adminToken;
        if (!saved) {
          try { saved = sessionStorage.getItem(SESSION_KEY) || ''; } catch { /* storage unavailable */ }
        }
        if (saved) {
          try { await verifyToken(saved); } catch { /* show local unlock form below */ }
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Local setup check failed.');
      } finally {
        if (active) setChecking(false);
      }
    };
    void initialize();
    return () => { active = false; };
  }, [adminToken, verifyToken]);

  const createAdmin = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const token = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
      const response = await fetch('/api/local-config/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminToken: token }),
      });
      const payload = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(payload.error || 'Unable to create the local administrator.');
      setGeneratedToken(token);
      setTokenInput(token);
      setNotice('Administrator created. Copy this key into your password manager before continuing.');
      setStatus((current) => current ? { ...current, setupRequired: false } : current);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Local setup failed.');
    } finally {
      setBusy(false);
    }
  };

  const unlock = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const ok = await verifyToken(tokenInput);
      if (!ok) throw new Error('Administrator token was not accepted. Check the token and try again.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock local settings.');
    } finally {
      setBusy(false);
    }
  };

  const copyToken = async () => {
    try {
      await navigator.clipboard.writeText(generatedToken);
      setNotice('Administrator token copied. Store it securely; it is not recoverable from the vault.');
    } catch {
      setNotice('Clipboard is unavailable. Select and copy the token manually.');
    }
  };

  if (checking || !status) {
    return (
      <div className="fixed inset-0 z-[1000] grid place-items-center bg-[#07101f] text-white">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Preparing local PulseCraft…
        </div>
      </div>
    );
  }

  const unlocked = Boolean(adminToken) || Boolean(tokenInput && !status.setupRequired && generatedToken);

  if (!status.setupRequired && !generatedToken) {
    return (
      <div className="fixed inset-0 z-[1000] flex items-center justify-center overflow-y-auto bg-slate-950/95 p-4">
        <section className="w-full max-w-md rounded-3xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-300">
            <LockKeyhole className="h-6 w-6" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">Local workspace</p>
          <h1 className="mt-2 text-2xl font-bold">Unlock PulseCraft</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            This installation belongs to this computer. Enter its local administrator token to manage credentials, connectors and server settings.
          </p>
          <label className="mt-6 block text-xs font-semibold text-slate-300">Administrator token</label>
          <textarea
            value={tokenInput}
            onChange={(event) => setTokenInput(event.target.value)}
            rows={3}
            autoComplete="off"
            spellCheck={false}
            placeholder="Paste the local administrator token"
            className="mt-2 w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 font-mono text-xs text-white outline-none focus:border-indigo-400"
          />
          {error && <p role="alert" className="mt-3 text-xs text-rose-300">{error}</p>}
          <button
            type="button"
            onClick={unlock}
            disabled={busy || tokenInput.trim().length < 32}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 text-sm font-semibold text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            Unlock local workspace
          </button>
          <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
            Lost your token? Restore it from your password manager or follow the local administrator recovery instructions. PulseCraft never sends this token to a cloud service.
          </p>
        </section>
      </div>
    );
  }

  if (generatedToken && status.setupRequired === false && !adminToken) {
    return (
      <div className="fixed inset-0 z-[1000] flex items-center justify-center overflow-y-auto bg-slate-950/95 p-4">
        <section className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">Administrator created</p>
          <h1 className="mt-2 text-2xl font-bold">Save your recovery key</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            This token is shown once. Store it in a password manager. The local encrypted vault stores it for authentication but never reveals it again through the API.
          </p>
          <div className="mt-5 rounded-xl border border-slate-700 bg-slate-950 p-3">
            <code className="block break-all font-mono text-xs leading-relaxed text-emerald-200">{generatedToken}</code>
          </div>
          <button type="button" onClick={copyToken} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 text-sm font-semibold text-slate-200 hover:bg-slate-800">
            <Clipboard className="h-4 w-4" /> Copy recovery key
          </button>
          {notice && <p className="mt-3 text-xs text-emerald-300">{notice}</p>}
          {error && <p role="alert" className="mt-3 text-xs text-rose-300">{error}</p>}
          <button
            type="button"
            onClick={() => { void unlock(); }}
            disabled={busy || tokenInput.length < 32}
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" /> Continue to my local studio
          </button>
        </section>
      </div>
    );
  }

  if (!status.setupRequired) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center overflow-y-auto bg-slate-950/95 p-4">
      <section className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-300">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">First run · This computer</p>
        <h1 className="mt-2 text-2xl font-bold">Set up your local PulseCraft</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Create a local administrator key. Your Studio, scheduler and saved workspace run on this computer. AI and social connections are optional and can be configured later in Settings.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3">
            <WifiOff className="h-4 w-4 text-emerald-300" />
            <p className="mt-2 text-sm font-semibold">Local-first</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">The workspace opens without a cloud account or AI key.</p>
          </div>
          <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3">
            <LockKeyhole className="h-4 w-4 text-indigo-300" />
            <p className="mt-2 text-sm font-semibold">Private configuration</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">Credentials are encrypted in a local vault with a separate local key file.</p>
          </div>
        </div>
        {!status.localOrigin && (
          <p className="mt-4 rounded-xl border border-amber-700/50 bg-amber-500/10 p-3 text-xs text-amber-200">
            Open this app on the same computer with http://localhost:3000 or http://127.0.0.1:3000 to complete first-run setup.
          </p>
        )}
        {error && <p role="alert" className="mt-4 text-xs text-rose-300">{error}</p>}
        <button
          type="button"
          onClick={createAdmin}
          disabled={busy || !status.localOrigin}
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 text-sm font-semibold text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Create secure local administrator
        </button>
        <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
          Keep your administrator token private. Anyone with access to your signed-in computer account and the local vault key can access this installation. Use a separate OS account for stronger isolation.
        </p>
      </section>
    </div>
  );
}
