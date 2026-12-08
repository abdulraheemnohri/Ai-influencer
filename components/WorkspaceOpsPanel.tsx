'use client';

import React, { useState, useEffect } from 'react';
import type { User } from 'firebase/auth';
import {
  Table2,
  Mail,
  CalendarDays,
  CheckSquare,
  FileSpreadsheet,
  StickyNote,
  LogOut,
  Plus,
  Trash2,
  RefreshCw,
  Check,
} from 'lucide-react';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import ConfirmActionModal from '@/components/ConfirmActionModal';
import {
  initWorkspaceAuth,
  signInWorkspaceGoogle,
  signOutWorkspace,
  getWorkspaceAccessToken,
} from '@/lib/workspace-auth';
import type {
  CreatorNote,
  SocialPlatform,
  WorkspaceConfirmState,
} from '@/lib/studio-types';

interface WorkspaceOpsPanelProps {
  platform: SocialPlatform;
  notes: CreatorNote[];
  onAddNote: (note: CreatorNote) => void;
  onDeleteNote: (id: string) => void;
}

type WsSubTab = 'sheets' | 'gmail' | 'calendar' | 'tasks' | 'forms' | 'keep';

export default function WorkspaceOpsPanel({
  platform,
  notes,
  onAddNote,
  onDeleteNote,
}: WorkspaceOpsPanelProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<WsSubTab>('sheets');
  const [confirmState, setConfirmState] =
    useState<WorkspaceConfirmState | null>(null);

  // Sheets state
  const [spreadsheetId, setSpreadsheetId] = useState('');
  const [sheetData, setSheetData] = useState<{
    title: string;
    sheetTitles: string[];
    values: string[][];
  } | null>(null);
  const [newRowCampaign, setNewRowCampaign] = useState('');
  const [newRowHook, setNewRowHook] = useState('');
  const [sheetsMsg, setSheetsMsg] = useState<string | null>(null);

  // Gmail state
  const [emails, setEmails] = useState<
    Array<{
      id: string;
      from: string;
      subject: string;
      date: string;
      snippet: string;
    }>
  >([]);
  const [mailTo, setMailTo] = useState('');
  const [mailSubject, setMailSubject] = useState(
    `${platform} Creator Partnership Proposal`
  );
  const [mailBody, setMailBody] = useState('');
  const [mailMsg, setMailMsg] = useState<string | null>(null);

  // Calendar state
  const [events, setEvents] = useState<
    Array<{
      id: string;
      summary: string;
      start?: { dateTime?: string; date?: string };
    }>
  >([]);
  const [eventSummary, setEventSummary] = useState(
    `${platform} Studio Shoot & Publish`
  );
  const [eventDate, setEventDate] = useState('2026-12-12T10:00');
  const [calMsg, setCalMsg] = useState<string | null>(null);

  // Tasks state
  const [taskLists, setTaskLists] = useState<Array<{ id: string; title: string }>>([]);
  const [activeTaskListId, setActiveTaskListId] = useState('');
  const [tasks, setTasks] = useState<
    Array<{ id: string; title: string; status: 'completed' | 'needsAction' }>
  >([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [tasksMsg, setTasksMsg] = useState<string | null>(null);

  // Forms state
  const [formIdInput, setFormIdInput] = useState('');
  const [formDetail, setFormDetail] = useState<{
    form?: { info?: { title?: string }; responderUri?: string };
    responses?: Array<{ responseId: string; createTime: string }>;
  } | null>(null);
  const [newFormTitle, setNewFormTitle] = useState(
    'Brand Sponsorship Brief Intake'
  );
  const [newFormQuestion, setNewFormQuestion] = useState(
    'What is your target launch window and deliverable mix (Reels, TikTok, Shorts)?'
  );
  const [formsMsg, setFormsMsg] = useState<string | null>(null);

  // Notes / Keep state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [keepMsg, setKeepMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (u, t) => {
        setUser(u);
        setToken(t);
      },
      (u) => {
        setUser(u);
        setToken(getWorkspaceAccessToken());
      }
    );
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await signInWorkspaceGoogle();
      setUser(res.user);
      setToken(res.accessToken);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutWorkspace();
    setUser(null);
    setToken(null);
  };

  const authHeaders = () => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  });

  // Sheets handlers
  const handleLoadSheet = async () => {
    if (!token || !spreadsheetId.trim()) return;
    setSheetsMsg(null);
    const res = await fetch(
      `/api/workspace/sheets?spreadsheetId=${encodeURIComponent(
        spreadsheetId.trim()
      )}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = await res.json();
    if (!res.ok) {
      setSheetsMsg(data.error || 'Failed to read spreadsheet');
      return;
    }
    setSheetData(data);
  };

  const confirmCreateSheet = () => {
    setConfirmState({
      open: true,
      title: 'Create Campaign Tracker in Google Sheets?',
      description:
        'This will create a new Google Spreadsheet titled "PulseCraft Creator Campaign Tracker" in your Google Drive.',
      confirmLabel: 'Create Spreadsheet',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/sheets', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            action: 'create',
            title: 'PulseCraft Creator Campaign Tracker',
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSheetsMsg(data.error || 'Create failed');
          return;
        }
        setSpreadsheetId(data.spreadsheetId);
        setSheetsMsg(`Created "${data.title}" (${data.spreadsheetId})`);
        await handleLoadSheet();
      },
    });
  };

  const confirmAppendSheetRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!spreadsheetId.trim() || !newRowCampaign.trim()) return;
    const targetSheet = sheetData?.sheetTitles?.[0] || 'Campaigns';
    setConfirmState({
      open: true,
      title: 'Append Row to Google Sheets?',
      description: `Add "${newRowCampaign}" (${platform}) to tab "${targetSheet}" in spreadsheet ${spreadsheetId}.`,
      confirmLabel: 'Append Row',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/sheets', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            action: 'append',
            spreadsheetId: spreadsheetId.trim(),
            sheetName: targetSheet,
            row: [
              platform,
              newRowCampaign.trim(),
              newRowHook.trim() || 'Pending hook',
              new Date().toISOString().slice(0, 10),
              'Scheduled',
            ],
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSheetsMsg(data.error || 'Append failed');
          return;
        }
        setNewRowCampaign('');
        setNewRowHook('');
        setSheetsMsg('Campaign row appended.');
        await handleLoadSheet();
      },
    });
  };

  // Gmail handlers
  const handleFetchEmails = async () => {
    if (!token) return;
    setMailMsg(null);
    const res = await fetch('/api/workspace/gmail', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setMailMsg(data.error || 'Failed to read Gmail');
      return;
    }
    setEmails(data.messages || []);
  };

  const confirmSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mailTo.trim() || !mailSubject.trim() || !mailBody.trim()) return;
    setConfirmState({
      open: true,
      title: 'Send Email via Gmail?',
      description: `Send email to "${mailTo.trim()}" with subject "${mailSubject.trim()}".`,
      confirmLabel: 'Send Email',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/gmail', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            to: mailTo,
            subject: mailSubject,
            bodyText: mailBody,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setMailMsg(data.error || 'Send failed');
          return;
        }
        setMailMsg(`Email sent to ${mailTo}.`);
        setMailBody('');
      },
    });
  };

  // Calendar handlers
  const handleFetchEvents = async () => {
    if (!token) return;
    setCalMsg(null);
    const res = await fetch('/api/workspace/calendar', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setCalMsg(data.error || 'Failed to load Calendar');
      return;
    }
    setEvents(data.items || []);
  };

  const confirmCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventSummary.trim() || !eventDate) return;
    const startDt = new Date(eventDate);
    const endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
    setConfirmState({
      open: true,
      title: 'Schedule Event on Google Calendar?',
      description: `Create "${eventSummary}" on ${startDt.toLocaleString()}.`,
      confirmLabel: 'Create Event',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/calendar', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            summary: eventSummary,
            description: `Scheduled from PulseCraft (${platform})`,
            startDateTime: startDt.toISOString(),
            endDateTime: endDt.toISOString(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setCalMsg(data.error || 'Failed to create event');
          return;
        }
        setCalMsg('Event added to your primary calendar.');
        await handleFetchEvents();
      },
    });
  };

  const confirmDeleteEvent = (eventId: string, summary: string) => {
    setConfirmState({
      open: true,
      title: 'Delete Google Calendar Event?',
      description: `Permanently delete "${summary}" from your primary Google Calendar?`,
      confirmLabel: 'Delete Event',
      onConfirm: async () => {
        const res = await fetch(
          `/api/workspace/calendar?eventId=${encodeURIComponent(eventId)}`,
          { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setCalMsg(data.error || 'Delete failed');
          return;
        }
        setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
      },
    });
  };

  // Tasks handlers
  const handleFetchTasks = async (listId?: string) => {
    if (!token) return;
    setTasksMsg(null);
    const qs = listId ? `?taskListId=${encodeURIComponent(listId)}` : '';
    const res = await fetch(`/api/workspace/tasks${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setTasksMsg(data.error || 'Failed to load tasks');
      return;
    }
    setTaskLists(data.lists || []);
    setActiveTaskListId(data.activeListId || '');
    setTasks(data.tasks || []);
  };

  const confirmCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTaskListId || !newTaskTitle.trim()) return;
    setConfirmState({
      open: true,
      title: 'Add Task to Google Tasks?',
      description: `Create production task "${newTaskTitle.trim()}".`,
      confirmLabel: 'Create Task',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/tasks', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            taskListId: activeTaskListId,
            title: newTaskTitle.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setTasksMsg(data.error || 'Create failed');
          return;
        }
        setNewTaskTitle('');
        await handleFetchTasks(activeTaskListId);
      },
    });
  };

  const confirmToggleTask = (
    taskId: string,
    title: string,
    currentStatus: 'completed' | 'needsAction'
  ) => {
    const nextStatus =
      currentStatus === 'completed' ? 'needsAction' : 'completed';
    setConfirmState({
      open: true,
      title: 'Update Task Status?',
      description: `Mark "${title}" as ${
        nextStatus === 'completed' ? 'completed' : 'needs action'
      } in Google Tasks?`,
      confirmLabel: 'Update Task',
      onConfirm: async () => {
        await fetch('/api/workspace/tasks', {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({
            taskListId: activeTaskListId,
            taskId,
            status: nextStatus,
          }),
        });
        await handleFetchTasks(activeTaskListId);
      },
    });
  };

  const confirmDeleteTask = (taskId: string, title: string) => {
    setConfirmState({
      open: true,
      title: 'Delete Google Task?',
      description: `Remove "${title}" from Google Tasks?`,
      confirmLabel: 'Delete Task',
      onConfirm: async () => {
        await fetch(
          `/api/workspace/tasks?taskListId=${encodeURIComponent(
            activeTaskListId
          )}&taskId=${encodeURIComponent(taskId)}`,
          { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
        );
        await handleFetchTasks(activeTaskListId);
      },
    });
  };

  // Forms handlers
  const handleLoadForm = async () => {
    if (!token || !formIdInput.trim()) return;
    setFormsMsg(null);
    const res = await fetch(
      `/api/workspace/forms?formId=${encodeURIComponent(formIdInput.trim())}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = await res.json();
    if (!res.ok) {
      setFormsMsg(data.error || 'Failed to load form');
      return;
    }
    setFormDetail(data);
  };

  const confirmCreateForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFormTitle.trim()) return;
    setConfirmState({
      open: true,
      title: 'Create Sponsor Intake Form in Google Forms?',
      description: `Create a new Google Form titled "${newFormTitle.trim()}" with your brief intake question.`,
      confirmLabel: 'Create Form',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/forms', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            title: newFormTitle,
            questionTitle: newFormQuestion,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormsMsg(data.error || 'Create form failed');
          return;
        }
        setFormIdInput(data.formId);
        setFormsMsg(
          `Form created (${data.formId}). Responder link ready.`
        );
        await handleLoadForm();
      },
    });
  };

  // Keep / Notes handlers
  const confirmSyncNoteToKeep = (note: CreatorNote) => {
    setConfirmState({
      open: true,
      title: 'Sync Note to Google Keep?',
      description: `Create a Google Keep note titled "${note.title}" in your Google Workspace account.`,
      confirmLabel: 'Sync to Keep',
      onConfirm: async () => {
        const res = await fetch('/api/workspace/keep', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ title: note.title, text: note.body }),
        });
        const data = await res.json();
        if (!res.ok) {
          setKeepMsg(data.error || 'Keep sync unavailable on consumer Gmail accounts.');
          return;
        }
        setKeepMsg(`Synced "${note.title}" to Google Keep.`);
      },
    });
  };

  const SUBTABS: Array<{ id: WsSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'sheets', label: 'Google Sheets', icon: <Table2 className="h-3.5 w-3.5" /> },
    { id: 'gmail', label: 'Gmail', icon: <Mail className="h-3.5 w-3.5" /> },
    { id: 'calendar', label: 'Calendar', icon: <CalendarDays className="h-3.5 w-3.5" /> },
    { id: 'tasks', label: 'Tasks', icon: <CheckSquare className="h-3.5 w-3.5" /> },
    { id: 'forms', label: 'Forms', icon: <FileSpreadsheet className="h-3.5 w-3.5" /> },
    { id: 'keep', label: 'Keep & Notes', icon: <StickyNote className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Connection Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Google Workspace Creator Operations
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {token && user
              ? `Connected as ${user.email || user.displayName} · In-memory session active`
              : 'Sign in with Google to sync Sheets, Gmail, Calendar, Tasks, and Forms'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!token ? (
            <GoogleSignInButton
              onClick={handleSignIn}
              disabled={authLoading}
              label={authLoading ? 'Signing in...' : 'Sign in with Google'}
            />
          ) : (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Disconnect</span>
            </button>
          )}
        </div>
      </section>

      {authError && (
        <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-4 py-2.5 text-xs text-red-700 dark:text-red-400">
          {authError}
        </div>
      )}

      {/* Workspace Sub-Navigation */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 overflow-x-auto">
        {SUBTABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveSubTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeSubTab === t.id
                ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Require Auth Banner for Google APIs except local notes */}
      {!token && activeSubTab !== 'keep' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-8 text-center space-y-4">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Connect your Google account to read and update {SUBTABS.find((s) => s.id === activeSubTab)?.label}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            All mutating actions (sending emails, creating events, appending spreadsheet rows, or updating tasks) always prompt for your explicit confirmation first.
          </p>
          <div className="pt-1">
            <GoogleSignInButton onClick={handleSignIn} disabled={authLoading} />
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
          {/* SHEETS */}
          {activeSubTab === 'sheets' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Campaign Tracker (Google Sheets)
                </h3>
                <button
                  type="button"
                  onClick={confirmCreateSheet}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Campaign Sheet</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={spreadsheetId}
                  onChange={(e) => setSpreadsheetId(e.target.value)}
                  placeholder="Paste Google Spreadsheet ID..."
                  className="w-full sm:w-auto sm:flex-1 sm:min-w-[220px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono"
                />
                <button
                  type="button"
                  onClick={handleLoadSheet}
                  disabled={!spreadsheetId.trim()}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50"
                >
                  Load Sheet
                </button>
              </div>

              {sheetsMsg && (
                <p className="text-xs text-indigo-700 dark:text-indigo-300">{sheetsMsg}</p>
              )}

              {sheetData && (
                <div className="space-y-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {sheetData.title}
                    </span>{' '}
                    · Tabs: {sheetData.sheetTitles.join(', ')}
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {sheetData.values.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className={rIdx === 0 ? 'bg-slate-50 dark:bg-slate-900/75 font-semibold text-slate-700 dark:text-slate-300' : ''}
                          >
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-2">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <form
                    onSubmit={confirmAppendSheetRow}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2"
                  >
                    <input
                      type="text"
                      value={newRowCampaign}
                      onChange={(e) => setNewRowCampaign(e.target.value)}
                      placeholder="Campaign title"
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                      required
                    />
                    <input
                      type="text"
                      value={newRowHook}
                      onChange={(e) => setNewRowHook(e.target.value)}
                      placeholder="Opening hook"
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      Append {platform} Row
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* GMAIL */}
          {activeSubTab === 'gmail' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Recent Brand Inbox
                  </h3>
                  <button
                    type="button"
                    onClick={handleFetchEmails}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Load Inbox</span>
                  </button>
                </div>
                {emails.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
                    Click Load Inbox to view recent sponsor threads.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {emails.map((em) => (
                      <div key={em.id} className="py-3 space-y-1">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {em.subject}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {em.from}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {em.snippet}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={confirmSendEmail}
                className="lg:col-span-6 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-6"
              >
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Compose Brand Pitch
                </h3>
                <input
                  type="email"
                  value={mailTo}
                  onChange={(e) => setMailTo(e.target.value)}
                  placeholder="brand-partnerships@company.com"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                  required
                />
                <input
                  type="text"
                  value={mailSubject}
                  onChange={(e) => setMailSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                  required
                />
                <textarea
                  rows={5}
                  value={mailBody}
                  onChange={(e) => setMailBody(e.target.value)}
                  placeholder="Write your sponsorship outreach or campaign deliverable summary..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                  required
                />
                {mailMsg && (
                  <p className="text-xs text-indigo-700 dark:text-indigo-300">{mailMsg}</p>
                )}
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Review & Send Email
                </button>
              </form>
            </div>
          )}

          {/* CALENDAR */}
          {activeSubTab === 'calendar' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Upcoming Content Shoots & Launches
                  </h3>
                  <button
                    type="button"
                    onClick={handleFetchEvents}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Sync Calendar</span>
                  </button>
                </div>
                {events.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
                    Click Sync Calendar to list upcoming events.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {ev.summary}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {ev.start?.dateTime
                              ? new Date(ev.start.dateTime).toLocaleString()
                              : ev.start?.date}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => confirmDeleteEvent(ev.id, ev.summary)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                          aria-label={`Delete ${ev.summary}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={confirmCreateEvent}
                className="lg:col-span-5 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-6"
              >
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Schedule Shoot / Publish Slot
                </h3>
                <input
                  type="text"
                  value={eventSummary}
                  onChange={(e) => setEventSummary(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                  required
                />
                <input
                  type="datetime-local"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs tabular-nums"
                  required
                />
                {calMsg && <p className="text-xs text-indigo-700 dark:text-indigo-300">{calMsg}</p>}
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Schedule Event
                </button>
              </form>
            </div>
          )}

          {/* TASKS */}
          {activeSubTab === 'tasks' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    Creator Production Tasks
                  </h3>
                  {taskLists.length > 0 && (
                    <select
                      value={activeTaskListId}
                      onChange={(e) => handleFetchTasks(e.target.value)}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1 text-xs"
                    >
                      {taskLists.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleFetchTasks()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Load Tasks</span>
                </button>
              </div>

              {tasksMsg && (
                <p className="text-xs text-red-600 dark:text-red-400">{tasksMsg}</p>
              )}

              {activeTaskListId && (
                <form onSubmit={confirmCreateTask} className="flex gap-2">
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder={`Add ${platform} deliverable task...`}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!newTaskTitle.trim()}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Add Task
                  </button>
                </form>
              )}

              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        confirmToggleTask(task.id, task.title, task.status)
                      }
                      className="flex items-center gap-2.5 text-left"
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          task.status === 'completed'
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1424]'
                        }`}
                      >
                        {task.status === 'completed' && (
                          <Check className="h-3 w-3" />
                        )}
                      </span>
                      <span
                        className={`text-sm ${
                          task.status === 'completed'
                            ? 'line-through text-slate-400'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {task.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => confirmDeleteTask(task.id, task.title)}
                      className="p-1 text-slate-400 hover:text-red-600"
                      aria-label={`Delete ${task.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FORMS */}
          {activeSubTab === 'forms' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 space-y-4">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Inspect Sponsor Form & Responses
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={formIdInput}
                    onChange={(e) => setFormIdInput(e.target.value)}
                    placeholder="Paste Google Form ID..."
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleLoadForm}
                    disabled={!formIdInput.trim()}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50"
                  >
                    Load Form
                  </button>
                </div>

                {formsMsg && (
                  <p className="text-xs text-indigo-700 dark:text-indigo-300">{formsMsg}</p>
                )}

                {formDetail?.form && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 space-y-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {formDetail.form.info?.title || 'Untitled Form'}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      Responses recorded: {formDetail.responses?.length ?? 0}
                    </p>
                    {formDetail.form.responderUri && (
                      <a
                        href={formDetail.form.responderUri}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Open Responder Link
                      </a>
                    )}
                  </div>
                )}
              </div>

              <form
                onSubmit={confirmCreateForm}
                className="lg:col-span-6 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-6"
              >
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Create Brand Collab Intake Form
                </h3>
                <input
                  type="text"
                  value={newFormTitle}
                  onChange={(e) => setNewFormTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                  required
                />
                <textarea
                  rows={3}
                  value={newFormQuestion}
                  onChange={(e) => setNewFormQuestion(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Create Google Form
                </button>
              </form>
            </div>
          )}

          {/* KEEP & CREATOR NOTES */}
          {activeSubTab === 'keep' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Creator Notes & Google Keep Sync
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Scratchpad notes saved locally with optional Google Keep Enterprise Workspace sync
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!noteTitle.trim() || !noteBody.trim()) return;
                  onAddNote({
                    id: `note-${Date.now()}`,
                    title: noteTitle.trim(),
                    body: noteBody.trim(),
                    platform,
                    updatedAt: new Date().toISOString(),
                  });
                  setNoteTitle('');
                  setNoteBody('');
                }}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2"
              >
                <input
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title (e.g., Sponsor deliverables)"
                  className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                  required
                />
                <input
                  type="text"
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Note details..."
                  className="sm:col-span-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs"
                  required
                />
                <button
                  type="submit"
                  className="sm:col-span-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Save Note
                </button>
              </form>

              {keepMsg && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 px-3 py-2 text-xs text-amber-800">
                  {keepMsg}
                </div>
              )}

              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="py-3.5 flex flex-wrap items-start justify-between gap-3"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {n.title}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{n.platform}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {n.body}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {token && (
                        <button
                          type="button"
                          onClick={() => confirmSyncNoteToKeep(n)}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                        >
                          Sync to Keep
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                        aria-label={`Delete ${n.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmActionModal
        state={confirmState}
        onClose={() => setConfirmState(null)}
      />
    </div>
  );
}
