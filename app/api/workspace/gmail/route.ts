import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const listRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10',
      { headers: { Authorization: authHeader } }
    );
    const listData = await listRes.json();
    if (!listRes.ok) {
      return NextResponse.json(
        { error: listData?.error?.message || 'Failed to load Gmail messages.' },
        { status: listRes.status }
      );
    }

    const messageRefs: Array<{ id: string }> = listData.messages || [];
    const details = await Promise.all(
      messageRefs.slice(0, 8).map(async (m) => {
        const msgRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
            m.id
          )}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
          { headers: { Authorization: authHeader } }
        );
        const msg = await msgRes.json();
        const headers: Array<{ name: string; value: string }> =
          msg?.payload?.headers || [];
        const getHeader = (name: string) =>
          headers.find((h) => h.name.toLowerCase() === name.toLowerCase())
            ?.value || '';

        return {
          id: m.id,
          from: getHeader('From'),
          subject: getHeader('Subject') || '(No subject)',
          date: getHeader('Date'),
          snippet: msg.snippet || '',
        };
      })
    );

    return NextResponse.json({ messages: details });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gmail fetch failed' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      to: string;
      subject: string;
      bodyText: string;
    };

    const to = (body.to || '').trim();
    const subject = (body.subject || '').trim();
    const bodyText = (body.bodyText || '').trim();

    if (!to || !subject || !bodyText) {
      return NextResponse.json(
        { error: 'Recipient, subject, and message body are required.' },
        { status: 400 }
      );
    }

    // Sanitize header values against CRLF injection
    const safeTo = to.replace(/[\r\n]+/g, ' ');
    const safeSubject = subject.replace(/[\r\n]+/g, ' ');

    const rawMessage = [
      `To: ${safeTo}`,
      `Subject: ${safeSubject}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'MIME-Version: 1.0',
      '',
      bodyText,
    ].join('\r\n');

    const encoded = Buffer.from(rawMessage, 'utf-8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const sendRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: encoded }),
      }
    );
    const sendData = await sendRes.json();
    if (!sendRes.ok) {
      return NextResponse.json(
        { error: sendData?.error?.message || 'Failed to send email.' },
        { status: sendRes.status }
      );
    }

    return NextResponse.json({ ok: true, id: sendData.id });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gmail send failed' },
      { status: 500 }
    );
  }
}
