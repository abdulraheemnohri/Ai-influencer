# Platform publishing capabilities

PulseCraft prepares creator content for ten social platforms. An account's OAuth or connector status is separate from the existence of a working automated publish adapter. The Platform Connectors screen now shows this distinction for each platform, and GET /api/auth/platforms returns the same structured capability metadata.

| Platform | Current publication path | Automated adapter |
| --- | --- | --- |
| X | Official text-post API | Yes |
| LinkedIn | Official versioned Posts API (text) | Yes |
| Threads | Official text-post create/publish API | Yes |
| Instagram | Creator-assisted; image/video upload adapter still required | No |
| TikTok | Creator-assisted; video upload adapter still required | No |
| YouTube | Creator-assisted; video upload adapter still required | No |
| Facebook | Creator-assisted; page media adapter still required | No |
| Pinterest | Creator-assisted; Pin media adapter still required | No |
| Snapchat | Creator-assisted; Story/Spotlight media adapter still required | No |
| Reddit | Creator-confirmed manual; subreddit-aware submission adapter not included | No |

## What “connected” means

Connected OAuth, local bridge, direct token, or webhook means that a credential/connector exists on the server. It does not prove the platform-specific publish adapter is implemented, that the account has the required permission scopes, or that media requirements are met.

Automated publication is only reported after the adapter returns a verifiable platform post identifier. Generic webhook 2xx responses are not publication proof; the webhook receipt contract is documented in the API reference.

## Why media-first platforms remain manual

Instagram, TikTok, YouTube, Facebook, Pinterest, and Snapchat rely on platform-specific media upload or container workflows. PulseCraft's current live OAuth dispatch adapter is text-only for X, LinkedIn, and Threads. The other platforms continue to support draft generation, scheduling, native platform opening, and creator confirmation. They are not falsely advertised as fully auto-publishing.

## Adding an adapter

Implement one platform at a time behind a typed capability declaration and server-side authorization gate. Each adapter must verify scopes, upload media through the official API, handle asynchronous processing and rate limits, return the platform post ID, and have mocked contract tests plus an integration test with a developer/test account before its capability is marked automated.

LinkedIn's implementation uses the versioned Posts API rather than the legacy UGC Posts endpoint. Set LINKEDIN_API_VERSION in the environment to override the default version when LinkedIn rolls a new supported Marketing API version.
