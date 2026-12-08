'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import Markdown from 'react-markdown';
import {
  Send,
  Globe,
  MapPin,
  BrainCircuit,
  Zap,
  Plus,
  Trash2,
  BookmarkPlus,
  ExternalLink,
  Link2,
} from 'lucide-react';
import { STUDIO_IMAGES } from '@/lib/studio-assets';
import {
  PLATFORMS,
  type CampaignDraft,
  type ChatTurn,
  type SocialPlatform,
} from '@/lib/studio-types';

interface StrategyCopilotPanelProps {
  platform: SocialPlatform;
  campaigns: CampaignDraft[];
  brandVoice: string;
  onChangeBrandVoice: (voice: string) => void;
  onAddCampaign: (draft: CampaignDraft) => void;
  onUpdateCampaignStatus: (id: string, status: CampaignDraft['status']) => void;
  onDeleteCampaign: (id: string) => void;
  onJumpToMedia: (prompt: string) => void;
}

const MODEL_OPTIONS = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Free Tier)',
    note: 'Balanced & Grounded',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash-Lite (Free Tier)',
    note: 'Instant Hooks',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon (Paid Key)',
    note: 'Creative Strategy',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon (Paid Key · High Thinking)',
    note: 'Deep Campaign Reasoning',
  },
] as const;

export default function StrategyCopilotPanel({
  platform,
  campaigns,
  brandVoice,
  onChangeBrandVoice,
  onAddCampaign,
  onUpdateCampaignStatus,
  onDeleteCampaign,
  onJumpToMedia,
}: StrategyCopilotPanelProps) {
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      model: 'gemini-4-hydrogen',
      content: `Ready to direct your **${platform}** growth pipeline. Ask for viral 3-second hooks, full short-form scripts, brand sponsorship rate pitches, or turn on **Search** / **Maps** grounding to pull live trends and local shoot spots.`,
      timestamp: 'Now',
    },
  ]);
  const [input, setInput] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>('gemini-4-hydrogen');
  const [useSearch, setUseSearch] = useState(false);
  const [useUrlContext, setUseUrlContext] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New draft quick-add state
  const [showNewDraft, setShowNewDraft] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftHook, setDraftHook] = useState('');
  const [draftCaption, setDraftCaption] = useState('');
  const [draftDate, setDraftDate] = useState('2026-12-18');
  const [filterPlatform, setFilterPlatform] = useState<string>('All');

  const threadEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const getBrowserLocation = async (): Promise<{
    latitude: number;
    longitude: number;
  } | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        () => resolve(null),
        { timeout: 4000 }
      );
    });
  };

  const handleSend = async (e?: React.FormEvent, overridePrompt?: string) => {
    e?.preventDefault();
    const promptText = (overridePrompt ?? input).trim();
    if (!promptText || loading) return;

    setError(null);
    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: promptText,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    if (!overridePrompt) setInput('');
    setLoading(true);

    try {
      let latLng: { latitude: number; longitude: number } | null = null;
      if (useMaps) {
        latLng = await getBrowserLocation();
      }

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          platform,
          model: selectedModel,
          useSearch,
          useUrlContext,
          useMaps,
          latLng,
          brandVoice,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get AI strategist response.');
      }

      const assistantTurn: ChatTurn = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.text || '(No text returned)',
        model: data.model,
        groundingWeb: data.groundingWeb || [],
        groundingMaps: data.groundingMaps || [],
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setMessages((prev) => [...prev, assistantTurn]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveReplyToDraft = (turn: ChatTurn) => {
    const firstLine = turn.content
      .split('\n')
      .find((line) => line.trim().length > 0)
      ?.replace(/[#*`]/g, '')
      .trim()
      .slice(0, 72);

    onAddCampaign({
      id: `camp-${turn.id}`,
      title: firstLine || `${platform} AI Strategy Concept`,
      platform,
      hook: firstLine || 'Generated hook from PulseCraft Copilot',
      caption: turn.content.slice(0, 600),
      hashtags: [`#${platform}`, '#CreatorStrategy', '#PulseCraft'],
      scheduledDate: draftDate,
      status: 'Draft',
      createdAt: draftDate,
    });
  };

  const handleCreateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) return;
    onAddCampaign({
      id: `camp-${Date.now()}`,
      title: draftTitle.trim(),
      platform,
      hook: draftHook.trim() || 'Visual hook in first 2 seconds',
      caption: draftCaption.trim(),
      hashtags: [`#${platform}`, '#CreatorOps'],
      scheduledDate: draftDate,
      status: 'Draft',
      createdAt: new Date().toISOString(),
    });
    setDraftTitle('');
    setDraftHook('');
    setDraftCaption('');
    setShowNewDraft(false);
  };

  const visibleCampaigns =
    filterPlatform === 'All'
      ? campaigns
      : campaigns.filter((c) => c.platform === filterPlatform);

  return (
    <div className="space-y-8">
      {/* Hero Banner Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Influencer Agent Studio</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Active Platform: {platform}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Direct multi-platform campaigns, creative shoots, and brand deals from one studio
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl">
              Switch effortlessly between fast low-latency hooks, high-thinking campaign planning, live web & location grounding, and visual production.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                handleSend(
                  undefined,
                  `Create a 7-day ${platform} content sprint with 3 viral hooks, filming notes, and one sponsor integration angle.`
                )
              }
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              Draft 7-Day {platform} Sprint
            </button>
            <button
              type="button"
              onClick={() =>
                onJumpToMedia(
                  `Editorial ${platform} thumbnail for creator gear review, studio window lighting`
                )
              }
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
            >
              Generate Visual Asset
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-slate-100 dark:bg-slate-800/80">
          <Image
            src={STUDIO_IMAGES.hero}
            alt="Modern editorial content creator desk with camera rig and studio microphone"
            fill
            sizes="(max-width: 1024px) 100vw, 42vw"
            className="object-cover"
            referrerPolicy="no-referrer"
            priority
          />
        </div>
      </section>

      {/* Main Split: Strategist Chat Thread + Campaign Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Strategist Chat Agent */}
        <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] flex flex-col">
          <div className="border-b border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Influencer Strategy Copilot
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Multi-turn agent tailored to {platform}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Select Gemini model"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  {MODEL_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setUseSearch((prev) => !prev);
                  if (!useSearch) setUseMaps(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  useSearch
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Google Search (Free)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setUseUrlContext((prev) => !prev);
                  if (!useUrlContext) setUseMaps(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  useUrlContext
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>URL Context (Free)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setUseMaps((prev) => !prev);
                  if (!useMaps) {
                    setUseSearch(false);
                    setUseUrlContext(false);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  useMaps
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Google Maps (Free)</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedModel('gemini-4-carbon')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedModel === 'gemini-4-carbon'
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                <BrainCircuit className="h-3.5 w-3.5" />
                <span>High Thinking</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedModel('gemini-3.1-flash-lite')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedModel === 'gemini-3.1-flash-lite'
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Fast Free Mode</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="brand-voice-input"
                className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                Voice:
              </label>
              <input
                id="brand-voice-input"
                type="text"
                value={brandVoice}
                onChange={(e) => onChangeBrandVoice(e.target.value)}
                className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                placeholder="Describe your creator tone and niche..."
              />
            </div>
          </div>

          {/* Scrollable Conversation Thread */}
          <div className="h-[420px] overflow-y-auto p-4 sm:p-5 space-y-5">
            {messages.map((turn) => (
              <div
                key={turn.id}
                className={`flex flex-col ${
                  turn.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div className="mb-1 flex items-center gap-2 text-xs text-slate-400">
                  <span>{turn.role === 'user' ? 'You' : 'PulseCraft Agent'}</span>
                  {turn.model && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{turn.model}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{turn.timestamp}</span>
                </div>

                <div
                  className={`max-w-[92%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {turn.role === 'assistant' ? (
                    <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
                      <Markdown>{turn.content}</Markdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{turn.content}</p>
                  )}

                  {/* Search Grounding Links */}
                  {turn.groundingWeb && turn.groundingWeb.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Live Web Sources
                      </p>
                      <div className="flex flex-col gap-1">
                        {turn.groundingWeb.map((src, i) => (
                          <a
                            key={`${src.uri}-${i}`}
                            href={src.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline truncate"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="truncate">{src.title}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Maps Grounding Links & Review Snippets */}
                  {turn.groundingMaps && turn.groundingMaps.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Google Maps Shoot & Event Locations
                      </p>
                      <div className="space-y-2">
                        {turn.groundingMaps.map((place, i) => (
                          <div
                            key={`${place.uri}-${i}`}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-2.5"
                          >
                            <a
                              href={place.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <MapPin className="h-3.5 w-3.5 shrink-0" />
                              <span>{place.title}</span>
                            </a>
                            {place.snippets && place.snippets.length > 0 && (
                              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                                {place.snippets[0]}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {turn.role === 'assistant' && turn.id !== 'welcome-1' && (
                  <button
                    type="button"
                    onClick={() => handleSaveReplyToDraft(turn)}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 transition-colors"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>Save to Campaign Queue</span>
                  </button>
                )}
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Synthesizing strategy with {selectedModel}...
              </div>
            )}
            <div ref={threadEndRef} />
          </div>

          {error && (
            <div className="mx-4 mb-3 rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Prompt Bar */}
          <form
            onSubmit={(e) => handleSend(e)}
            className="border-t border-slate-200 dark:border-slate-800 p-4 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                useMaps
                  ? `Find aesthetic cafes or studio spaces for a ${platform} shoot...`
                  : useSearch
                  ? `Search today's viral ${platform} trends and sound formats...`
                  : `Ask for ${platform} hooks, captions, scripts, or sponsor pitches...`
              }
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </button>
          </form>
        </section>

        {/* Saved Campaign Queue */}
        <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Campaign Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {visibleCampaigns.length} saved deliverables
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewDraft((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Draft</span>
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-x-auto">
            {['All', ...PLATFORMS].map(
              (p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setFilterPlatform(p)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filterPlatform === p
                      ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {p}
                </button>
              )
            )}
          </div>

          {showNewDraft && (
            <form
              onSubmit={handleCreateDraft}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 space-y-3"
            >
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Campaign title"
                className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                required
              />
              <input
                type="text"
                value={draftHook}
                onChange={(e) => setDraftHook(e.target.value)}
                placeholder="Opening 3-second hook"
                className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
              <textarea
                rows={2}
                value={draftCaption}
                onChange={(e) => setDraftCaption(e.target.value)}
                placeholder="Caption or script notes"
                className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <input
                  type="date"
                  value={draftDate}
                  onChange={(e) => setDraftDate(e.target.value)}
                  className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 tabular-nums"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
                >
                  Save Draft
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {visibleCampaigns.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No campaigns queued for {filterPlatform}. Generate a sprint or add a draft above.
              </div>
            ) : (
              visibleCampaigns.map((item) => (
                <div key={item.id} className="py-3.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {item.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onDeleteCampaign(item.id)}
                      className="text-slate-400 hover:text-red-600 p-1 transition-colors shrink-0"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{item.platform}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.scheduledDate}</span>
                    <span aria-hidden="true">·</span>
                    <select
                      aria-label={`Status for ${item.title}`}
                      value={item.status}
                      onChange={(e) =>
                        onUpdateCampaignStatus(
                          item.id,
                          e.target.value as CampaignDraft['status']
                        )
                      }
                      className="bg-transparent font-medium text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
                    >
                      <option value="Draft">Draft</option>
                      <option value="Scheduled">Scheduled</option>
                      <option value="Published">Published</option>
                    </select>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {item.hook}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
