import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const timeMin = new Date().toISOString();
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=12&singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(
        timeMin
      )}`,
      { headers: { Authorization: authHeader } }
    );
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Failed to fetch calendar events.' },
        { status: res.status }
      );
    }

    return NextResponse.json({ items: data.items || [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Calendar fetch failed' },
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
      summary: string;
      description?: string;
      startDateTime: string;
      endDateTime: string;
    };

    if (!body.summary?.trim() || !body.startDateTime || !body.endDateTime) {
      return NextResponse.json(
        { error: 'Summary, startDateTime, and endDateTime are required.' },
        { status: 400 }
      );
    }

    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: body.summary.trim(),
          description: body.description?.trim() || '',
          start: { dateTime: new Date(body.startDateTime).toISOString() },
          end: { dateTime: new Date(body.endDateTime).toISOString() },
        }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Failed to schedule calendar event.' },
        { status: res.status }
      );
    }

    return NextResponse.json({ event: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Calendar create failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const eventId = (searchParams.get('eventId') || '').trim();
  if (!eventId) {
    return NextResponse.json({ error: 'eventId is required.' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
        eventId
      )}`,
      {
        method: 'DELETE',
        headers: { Authorization: authHeader },
      }
    );
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return NextResponse.json(
        { error: data?.error?.message || 'Failed to delete event.' },
        { status: res.status }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Calendar delete failed' },
      { status: 500 }
    );
  }
}
