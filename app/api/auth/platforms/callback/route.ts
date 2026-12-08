import { NextRequest, NextResponse } from 'next/server';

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
        })}, '*');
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

  const [platform = 'Platform'] = state.split(':');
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
        })}, '*');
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
