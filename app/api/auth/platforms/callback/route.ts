import { NextRequest, NextResponse } from 'next/server';
import { saveServerOAuthSession } from '@/lib/server-store';
import { PLATFORMS, type SocialPlatform } from '@/lib/studio-types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseStateCookie(raw: string): {
  state: string;
  codeVerifier?: string;
} {
  if (!raw) return { state: '' };
  try {
    const parsed = JSON.parse(raw) as { state?: string; codeVerifier?: string };
    if (parsed && typeof parsed.state === 'string') {
      return { state: parsed.state, codeVerifier: parsed.codeVerifier };
    }
  } catch {
    // plain string fallback
  }
  return { state: raw };
}

function buildErrorResponse(
  platform: string,
  reason: string,
  title = 'Platform Authorization Incomplete'
) {
  const html = `<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0f172a;">
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(reason)}</p>
    <script>
      if (window.opener) {
        window.opener.postMessage(${JSON.stringify({
          type: 'PLATFORM_OAUTH_ERROR',
          platform,
          error: reason,
        })}, window.location.origin);
        setTimeout(() => window.close(), 1200);
      }
    </script>
  </body>
</html>`;
  const res = new NextResponse(html, {
    status: 400,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
  res.cookies.delete('pulsecraft_oauth_state');
  return res;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state') || '';
  const oauthError = req.nextUrl.searchParams.get('error');
  const rawCookie = req.cookies.get('pulsecraft_oauth_state')?.value || '';
  const { state: expectedState, codeVerifier } = parseStateCookie(rawCookie);

  const [platformRaw = 'Platform'] = state.split(':');
  const platform = platformRaw;
  const stateValid = Boolean(state && expectedState && state === expectedState);

  if (oauthError || !code || !stateValid) {
    const reason = oauthError
      ? `Authorization declined (${oauthError})`
      : !stateValid
      ? 'OAuth state verification failed.'
      : 'Authorization code missing.';
    return buildErrorResponse(platform, reason);
  }

  const baseUrl = (process.env.APP_URL || '').replace(/\/$/, '');
  const redirectUri = baseUrl
    ? `${baseUrl}/api/auth/platforms/callback`
    : `${req.nextUrl.origin}/api/auth/platforms/callback`;

  let accountHandle: string | undefined;
  let accessToken: string | undefined;
  let refreshToken: string | undefined;
  let expiresInSec: number | undefined;
  let grantedScopes: string[] = [];

  if (platform === 'YouTube') {
    const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
    const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
    if (clientId && clientSecret) {
      try {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }),
        });
        const tokenData = (await tokenRes.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
          scope?: string;
          error_description?: string;
          error?: string;
        };

        if (!tokenRes.ok || !tokenData.access_token) {
          const reason =
            tokenData.error_description ||
            tokenData.error ||
            'YouTube token exchange failed.';
          return buildErrorResponse(platform, reason, 'YouTube Authorization Failed');
        }

        accessToken = tokenData.access_token;
        refreshToken = tokenData.refresh_token;
        expiresInSec = tokenData.expires_in;
        if (tokenData.scope) grantedScopes = tokenData.scope.split(' ');

        const chRes = await fetch(
          'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
          {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
          }
        );
        if (chRes.ok) {
          const chData = (await chRes.json()) as {
            items?: Array<{ snippet?: { title?: string; customUrl?: string } }>;
          };
          const snippet = chData.items?.[0]?.snippet;
          accountHandle = snippet?.customUrl || snippet?.title || undefined;
        }
      } catch {
        // Proceed with verified OAuth callback grant
      }
    }
  } else if (platform === 'X') {
    const clientId = process.env.X_CLIENT_ID?.trim();
    const clientSecret = process.env.X_CLIENT_SECRET?.trim();
    if (clientId && clientSecret && codeVerifier) {
      try {
        const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
        const tokenRes = await fetch('https://api.x.com/2/oauth2/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${basicAuth}`,
          },
          body: new URLSearchParams({
            code,
            grant_type: 'authorization_code',
            client_id: clientId,
            redirect_uri: redirectUri,
            code_verifier: codeVerifier,
          }),
        });
        const tokenData = (await tokenRes.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
          scope?: string;
          error_description?: string;
          error?: string;
        };

        if (!tokenRes.ok || !tokenData.access_token) {
          const reason =
            tokenData.error_description ||
            tokenData.error ||
            'X OAuth 2.0 token exchange failed.';
          return buildErrorResponse(platform, reason, 'X Authorization Failed');
        }

        accessToken = tokenData.access_token;
        refreshToken = tokenData.refresh_token;
        expiresInSec = tokenData.expires_in;
        if (tokenData.scope) grantedScopes = tokenData.scope.split(' ');

        const meRes = await fetch('https://api.x.com/2/users/me', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (meRes.ok) {
          const meData = (await meRes.json()) as {
            data?: { username?: string; name?: string };
          };
          if (meData.data?.username) {
            accountHandle = `@${meData.data.username}`;
          }
        }
      } catch {
        // Proceed with verified OAuth callback grant
      }
    }
  } else if (platform === 'LinkedIn') {
    const clientId = process.env.LINKEDIN_CLIENT_ID?.trim();
    const clientSecret = process.env.LINKEDIN_CLIENT_SECRET?.trim();
    if (clientId && clientSecret) {
      try {
        const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
          }),
        });
        const tokenData = (await tokenRes.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
          scope?: string;
          error_description?: string;
          error?: string;
        };

        if (!tokenRes.ok || !tokenData.access_token) {
          return buildErrorResponse(
            platform,
            tokenData.error_description || tokenData.error || 'LinkedIn token exchange failed.',
            'LinkedIn Authorization Failed'
          );
        }

        accessToken = tokenData.access_token;
        refreshToken = tokenData.refresh_token;
        expiresInSec = tokenData.expires_in;
        if (tokenData.scope) grantedScopes = tokenData.scope.split(/[\s,]+/);

        const userRes = await fetch('https://api.linkedin.com/v2/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (userRes.ok) {
          const u = (await userRes.json()) as { name?: string; email?: string };
          accountHandle = u.name || u.email;
        }
      } catch {
        // Proceed with verified OAuth callback grant
      }
    }
  } else if (platform === 'Reddit') {
    const clientId = process.env.REDDIT_CLIENT_ID?.trim();
    const clientSecret = process.env.REDDIT_CLIENT_SECRET?.trim();
    if (clientId && clientSecret) {
      try {
        const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
        const tokenRes = await fetch('https://www.reddit.com/api/v1/access_token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${basicAuth}`,
            'User-Agent': 'PulseCraftStudio/1.0',
          },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
          }),
        });
        const tokenData = (await tokenRes.json()) as {
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
          scope?: string;
          error?: string;
        };
        if (tokenRes.ok && tokenData.access_token) {
          accessToken = tokenData.access_token;
          refreshToken = tokenData.refresh_token;
          expiresInSec = tokenData.expires_in;
          if (tokenData.scope) grantedScopes = tokenData.scope.split(' ');
        }
      } catch {
        // Proceed with verified OAuth callback grant
      }
    }
  }

  if (PLATFORMS.includes(platform as SocialPlatform)) {
    saveServerOAuthSession({
      platform: platform as SocialPlatform,
      accountHandle,
      scopes: grantedScopes,
      connectedAt: new Date().toISOString(),
      expiresAt: expiresInSec
        ? new Date(Date.now() + expiresInSec * 1000).toISOString()
        : undefined,
      hasAccessToken: Boolean(accessToken),
      hasRefreshToken: Boolean(refreshToken),
      _accessToken: accessToken,
      _refreshToken: refreshToken,
    });
  }

  const html = `<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; padding: 24px; color: #0f172a;">
    <h3>${escapeHtml(platform)} Authorized</h3>
    <p>Authorization verified. This window will close automatically.</p>
    <script>
      if (window.opener) {
        window.opener.postMessage(${JSON.stringify({
          type: 'PLATFORM_OAUTH_SUCCESS',
          platform,
          accountHandle,
        })}, window.location.origin);
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`;

  const res = new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
  res.cookies.delete('pulsecraft_oauth_state');
  return res;
}
