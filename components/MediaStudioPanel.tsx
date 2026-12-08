'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Markdown from 'react-markdown';
import {
  Image as ImageIcon,
  Film,
  ScanEye,
  Upload,
  Loader2,
  Download,
  Globe,
} from 'lucide-react';
import { STUDIO_IMAGES } from '@/lib/studio-assets';
import type { SocialPlatform } from '@/lib/studio-types';

interface MediaStudioPanelProps {
  platform: SocialPlatform;
  initialPrompt?: string;
}

const ASPECT_RATIOS = [
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '9:16',
  '16:9',
  '21:9',
] as const;

const IMAGE_SIZES = ['1K', '2K', '4K'] as const;

function fileToBase64(file: File): Promise<{ data: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve({
        data: commaIdx >= 0 ? result.slice(commaIdx + 1) : result,
        mimeType: file.type || 'image/png',
        previewUrl: result,
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function MediaStudioPanel({
  platform,
  initialPrompt,
}: MediaStudioPanelProps) {
  // Image Generation & Editing
  const [imgPrompt, setImgPrompt] = useState(
    initialPrompt ||
      `Editorial ${platform} creator campaign photo in modern daylight gallery, crisp natural window shadows, Leica 35mm aesthetic`
  );
  const [imgModel, setImgModel] = useState<
    'gemini-nano-banana-2.1' | 'gemini-3-pro-image'
  >('gemini-nano-banana-2.1');
  const [aspectRatio, setAspectRatio] = useState<string>('4:3');
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [editSourceImg, setEditSourceImg] = useState<{
    name: string;
    data: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(
    null
  );
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  // Video Generation (Text-to-Video & Image-to-Video)
  const [vidPrompt, setVidPrompt] = useState(
    'Slow cinematic push-in across a sunlit creator desk as coffee steam rises beside a mirrorless camera rig.'
  );
  const [vidRatio, setVidRatio] = useState<'16:9' | '9:16'>('9:16');
  const [vidDuration, setVidDuration] = useState('6s');
  const [vidSourceImg, setVidSourceImg] = useState<{
    name: string;
    data: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(
    null
  );
  const [vidLoading, setVidLoading] = useState(false);
  const [vidError, setVidError] = useState<string | null>(null);

  // Vision & Video Understanding (gemini-4-neon)
  const [analyzeGoal, setAnalyzeGoal] = useState('');
  const [analyzeFile, setAnalyzeFile] = useState<{
    name: string;
    data: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [analysisText, setAnalysisText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgPrompt.trim() || imgLoading) return;
    setImgError(null);
    setImgLoading(true);
    try {
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imgPrompt,
          model: imgModel,
          aspectRatio,
          imageSize,
          useWebSearch,
          sourceImage: editSourceImg
            ? { data: editSourceImg.data, mimeType: editSourceImg.mimeType }
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image generation failed.');
      setGeneratedImageUrl(data.imageUrl);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Image error');
    } finally {
      setImgLoading(false);
    }
  };

  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidPrompt.trim() || vidLoading) return;
    setVidError(null);
    setVidLoading(true);
    try {
      const res = await fetch('/api/ai/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: vidPrompt,
          aspectRatio: vidRatio,
          duration: vidDuration,
          resolution: '720p',
          sourceImage: vidSourceImg
            ? { data: vidSourceImg.data, mimeType: vidSourceImg.mimeType }
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Video generation failed.');
      setGeneratedVideoUrl(data.videoUrl);
    } catch (err) {
      setVidError(err instanceof Error ? err.message : 'Video error');
    } finally {
      setVidLoading(false);
    }
  };

  const handleAnalyzeMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!analyzeFile || analyzing) return;
    setAnalyzeError(null);
    setAnalyzing(true);
    try {
      const res = await fetch('/api/ai/analyze-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: analyzeFile.data,
          mimeType: analyzeFile.mimeType,
          platform,
          goal: analyzeGoal,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Media analysis failed.');
      setAnalysisText(data.analysis || '');
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Analysis error');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Studio Reference Presets */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Editorial Campaign Reference Library
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any studio frame to load its prompt style into the generator
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <button
            type="button"
            onClick={() => {
              setImgPrompt(
                'High-contrast editorial portrait of a modern lifestyle creator in minimalist concrete gallery, crisp natural window shadows, Leica 50mm'
              );
              setAspectRatio('3:4');
            }}
            className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-900/75 hover:border-indigo-400 transition-colors"
          >
            <div className="relative h-48 w-full bg-slate-100 dark:bg-slate-800/80">
              <Image
                src={STUDIO_IMAGES.lookbook}
                alt="Editorial fashion lookbook portrait in architectural gallery"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="p-3.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Architectural Lookbook (3:4)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Instagram Carousel · Editorial Fashion & Lifestyle
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setImgPrompt(
                'Studio overhead flatlay photography of sleek matte wireless mic, aluminum phone stand, and skincare serum on cool travertine stone surface'
              );
              setAspectRatio('4:3');
            }}
            className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-900/75 hover:border-indigo-400 transition-colors"
          >
            <div className="relative h-48 w-full bg-slate-100 dark:bg-slate-800/80">
              <Image
                src={STUDIO_IMAGES.unboxing}
                alt="Minimalist product unboxing flatlay on travertine stone"
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="p-3.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Sponsor Product Flatlay (4:3)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                YouTube Thumbnail · Brand Unboxing & Tech Gear
              </p>
            </div>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Image Creation & Editing */}
        <section className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Image Creation & Editing
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Generate thumbnails, carousels, or upload a photo to edit
              </p>
            </div>
            <select
              aria-label="Image generation model"
              value={imgModel}
              onChange={(e) =>
                setImgModel(
                  e.target.value as
                    | 'gemini-nano-banana-2.1'
                    | 'gemini-3-pro-image'
                )
              }
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <option value="gemini-nano-banana-2.1">
                Nano Banana 2.1 (Paid Key · Create & Edit)
              </option>
              <option value="gemini-3-pro-image">
                Gemini 3 Pro Image (Paid Key · Studio)
              </option>
            </select>
          </div>

          <form onSubmit={handleGenerateImage} className="space-y-4">
            <textarea
              rows={3}
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
              placeholder="Describe your scene or edit instruction..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span className="font-medium">Aspect Ratio</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">{aspectRatio}</span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setAspectRatio(ratio)}
                    className={`rounded-md border py-1.5 text-xs font-mono transition-colors ${
                      aspectRatio === ratio
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                {IMAGE_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setImageSize(sz)}
                    className={`px-3 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
                      imageSize === sz
                        ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setUseWebSearch((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  useWebSearch
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Search Grounded</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span className="truncate max-w-[170px]">
                  {editSourceImg ? `Edit: ${editSourceImg.name}` : 'Upload Photo to Edit'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const enc = await fileToBase64(f);
                    setEditSourceImg({ name: f.name, ...enc });
                  }}
                  className="sr-only"
                />
              </label>

              <div className="flex items-center gap-2">
                {editSourceImg && (
                  <button
                    type="button"
                    onClick={() => setEditSourceImg(null)}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Clear photo
                  </button>
                )}
                <button
                  type="submit"
                  disabled={imgLoading || !imgPrompt.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {imgLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageIcon className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {imgLoading
                      ? 'Rendering...'
                      : editSourceImg
                      ? 'Edit Image'
                      : 'Generate Image'}
                  </span>
                </button>
              </div>
            </div>
          </form>

          {imgError && (
            <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
              {imgError}
            </div>
          )}

          {generatedImageUrl && (
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={generatedImageUrl}
                alt="Generated creator campaign visual"
                referrerPolicy="no-referrer"
                className="w-full max-h-[380px] rounded-lg border border-slate-200 dark:border-slate-800 object-contain bg-slate-50 dark:bg-slate-900/75"
              />
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono">
                  {imgModel} · {aspectRatio} · {imageSize}
                </span>
                <a
                  href={generatedImageUrl}
                  download="pulsecraft-studio-asset.png"
                  className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
              </div>
            </div>
          )}
        </section>

        {/* Video Generation (Text-to-Video & Image-to-Video) */}
        <section className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Video & Photo Animation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Generate Reels/Shorts or animate a still image via{' '}
                <span className="font-mono">gemini-omni-1.2-flash</span> (Paid Key)
              </p>
            </div>
          </div>

          <form onSubmit={handleGenerateVideo} className="space-y-4">
            <textarea
              rows={3}
              value={vidPrompt}
              onChange={(e) => setVidPrompt(e.target.value)}
              placeholder="Describe the motion, camera movement, and scene..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                {(['9:16', '16:9'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setVidRatio(r)}
                    className={`px-3 py-1 text-xs font-mono font-medium rounded-md transition-colors ${
                      vidRatio === r
                        ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {r === '9:16' ? '9:16 Portrait' : '16:9 Landscape'}
                  </button>
                ))}
              </div>

              <select
                aria-label="Video duration"
                value={vidDuration}
                onChange={(e) => setVidDuration(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-200"
              >
                <option value="4s">4s clip</option>
                <option value="6s">6s clip</option>
                <option value="10s">10s clip</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span className="truncate max-w-[180px]">
                  {vidSourceImg ? `Animate: ${vidSourceImg.name}` : 'Animate Uploaded Photo'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const enc = await fileToBase64(f);
                    setVidSourceImg({ name: f.name, ...enc });
                  }}
                  className="sr-only"
                />
              </label>

              <div className="flex items-center gap-2">
                {vidSourceImg && (
                  <button
                    type="button"
                    onClick={() => setVidSourceImg(null)}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Clear frame
                  </button>
                )}
                <button
                  type="submit"
                  disabled={vidLoading || !vidPrompt.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {vidLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Film className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {vidLoading
                      ? 'Generating Video...'
                      : vidSourceImg
                      ? 'Animate Photo'
                      : 'Generate Video'}
                  </span>
                </button>
              </div>
            </div>
          </form>

          {vidError && (
            <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
              {vidError}
            </div>
          )}

          {generatedVideoUrl && (
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <video
                src={generatedVideoUrl}
                controls
                className="w-full max-h-[380px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950"
              />
            </div>
          )}
        </section>
      </div>

      {/* Multimodal Image & Video Analyzer (gemini-4-neon) */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Creative Vision & Video Hook Audit
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Upload any photo, thumbnail, or video clip for a retention & conversion critique via{' '}
              <span className="font-mono">gemini-4-neon</span> (Paid Key)
            </p>
          </div>
        </div>

        <form onSubmit={handleAnalyzeMedia} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 space-y-3">
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/75 p-6 text-center cursor-pointer hover:border-indigo-400 transition-colors">
              <Upload className="h-5 w-5 text-slate-500 dark:text-slate-400 mb-2" />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {analyzeFile
                  ? analyzeFile.name
                  : 'Upload Image or Short Video (MP4, WebM, PNG, JPG)'}
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const enc = await fileToBase64(f);
                  setAnalyzeFile({ name: f.name, ...enc });
                }}
                className="sr-only"
              />
            </label>

            {analyzeFile && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950">
                {analyzeFile.mimeType.startsWith('video/') ? (
                  <video
                    src={analyzeFile.previewUrl}
                    controls
                    className="w-full max-h-52"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={analyzeFile.previewUrl}
                    alt="Uploaded media preview"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-52 object-contain bg-slate-50 dark:bg-slate-900/75"
                  />
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-3">
            <textarea
              rows={3}
              value={analyzeGoal}
              onChange={(e) => setAnalyzeGoal(e.target.value)}
              placeholder={`Optional focus (e.g., Audit first 3 seconds for ${platform} retention, check brand logo visibility, and write 3 captions)`}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!analyzeFile || analyzing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {analyzing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ScanEye className="h-3.5 w-3.5" />
              )}
              <span>{analyzing ? 'Analyzing Media...' : 'Analyze Media'}</span>
            </button>

            {analyzeError && (
              <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
                {analyzeError}
              </div>
            )}

            {analysisText && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 prose prose-sm prose-slate dark:prose-invert max-w-none">
                <Markdown>{analysisText}</Markdown>
              </div>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
