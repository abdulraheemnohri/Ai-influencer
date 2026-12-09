import type { SocialPlatform } from './studio-types';

export type PlatformPublishMode =
  | 'official_text_api'
  | 'creator_manual'
  | 'media_upload_required';

export interface PlatformPublishCapability {
  mode: PlatformPublishMode;
  label: string;
  automated: boolean;
  requiresMedia: boolean;
  detail: string;
}

/**
 * These capabilities describe the adapters actually shipped in PulseCraft.
 * OAuth readiness and connector connectivity are deliberately separate:
 * having credentials does not imply that this application implements a
 * supported publication endpoint for that platform.
 */
export const PLATFORM_PUBLISH_CAPABILITIES: Record<
  SocialPlatform,
  PlatformPublishCapability
> = {
  X: {
    mode: 'official_text_api',
    label: 'Official text publishing',
    automated: true,
    requiresMedia: false,
    detail: 'The current adapter creates text posts through the X API. Image/video upload and multi-part thread orchestration are not part of this adapter yet.',
  },
  LinkedIn: {
    mode: 'official_text_api',
    label: 'Official text publishing',
    automated: true,
    requiresMedia: false,
    detail: 'The current adapter publishes text UGC posts. Image, video, and document upload adapters are not included yet.',
  },
  Threads: {
    mode: 'official_text_api',
    label: 'Official text publishing',
    automated: true,
    requiresMedia: false,
    detail: 'The current adapter creates and publishes text Threads posts. Media container workflows are not included yet.',
  },
  Instagram: {
    mode: 'media_upload_required',
    label: 'Creator-assisted · media adapter needed',
    automated: false,
    requiresMedia: true,
    detail: 'Photo, carousel, and Reels publishing needs the platform media-container and media-upload flow. PulseCraft prepares drafts; the creator completes native publishing.',
  },
  TikTok: {
    mode: 'media_upload_required',
    label: 'Creator-assisted · video adapter needed',
    automated: false,
    requiresMedia: true,
    detail: 'Video publishing needs a compliant Content Posting API upload flow and media transfer. PulseCraft prepares drafts; the creator completes native publishing.',
  },
  YouTube: {
    mode: 'media_upload_required',
    label: 'Creator-assisted · video upload needed',
    automated: false,
    requiresMedia: true,
    detail: 'Video uploads require the YouTube Data API upload flow and a media file. PulseCraft prepares titles and descriptions; the creator uploads and confirms.',
  },
  Facebook: {
    mode: 'media_upload_required',
    label: 'Creator-assisted · media adapter needed',
    automated: false,
    requiresMedia: true,
    detail: 'Page photo/video publishing requires a page-scoped media upload adapter. PulseCraft prepares drafts; the creator completes native publishing.',
  },
  Pinterest: {
    mode: 'media_upload_required',
    label: 'Creator-assisted · image adapter needed',
    automated: false,
    requiresMedia: true,
    detail: 'Pin creation requires an image/video asset and a Pin media adapter. PulseCraft prepares SEO copy; the creator completes native publishing.',
  },
  Snapchat: {
    mode: 'media_upload_required',
    label: 'Creator-assisted · media adapter needed',
    automated: false,
    requiresMedia: true,
    detail: 'Story and Spotlight publishing require a platform-specific media upload adapter. PulseCraft prepares drafts; the creator completes native publishing.',
  },
  Reddit: {
    mode: 'creator_manual',
    label: 'Creator-confirmed manual',
    automated: false,
    requiresMedia: false,
    detail: 'A subreddit-aware submission adapter is not included yet. PulseCraft prepares title and body drafts; the creator selects the subreddit and submits natively.',
  },
};
