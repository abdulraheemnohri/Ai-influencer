import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const res = await fetch('https://keep.googleapis.com/v1/notes', {
      headers: { Authorization: authHeader },
    });
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            data?.error?.message ||
            'Google Keep API requires an enterprise Google Workspace account with domain-wide delegation.',
        },
        { status: res.status }
      );
    }
    return NextResponse.json({ notes: data.notes || [] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Keep fetch failed' },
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
    const body = (await req.json()) as { title: string; text: string };
    const res = await fetch('https://keep.googleapis.com/v1/notes', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: (body.title || '').trim(),
        body: {
          text: {
            text: (body.text || '').trim(),
          },
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            data?.error?.message ||
            'Google Keep API requires an enterprise Google Workspace account with domain-wide delegation.',
        },
        { status: res.status }
      );
    }
    return NextResponse.json({ note: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Keep create failed' },
      { status: 500 }
    );
  }
}
