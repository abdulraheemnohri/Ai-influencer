import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const spreadsheetId = (searchParams.get('spreadsheetId') || '').trim();
  const rangeParam = (searchParams.get('range') || '').trim();

  if (!spreadsheetId) {
    return NextResponse.json(
      { error: 'spreadsheetId is required.' },
      { status: 400 }
    );
  }

  const safeId = encodeURIComponent(spreadsheetId);
  try {
    // First fetch spreadsheet metadata so we never hardcode "Sheet1"
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=properties.title,sheets.properties`,
      { headers: { Authorization: authHeader } }
    );
    const meta = await metaRes.json();
    if (!metaRes.ok) {
      return NextResponse.json(
        { error: meta?.error?.message || 'Failed to read spreadsheet metadata.' },
        { status: metaRes.status }
      );
    }

    const sheetTitles: string[] = (meta.sheets || []).map(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (s: any) => s?.properties?.title || 'Sheet1'
    );
    const targetRange = rangeParam || `${sheetTitles[0] || 'Sheet1'}!A1:F30`;

    const valuesRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(
        targetRange
      )}`,
      { headers: { Authorization: authHeader } }
    );
    const valuesData = await valuesRes.json();
    if (!valuesRes.ok) {
      return NextResponse.json(
        { error: valuesData?.error?.message || 'Failed to read sheet values.' },
        { status: valuesRes.status }
      );
    }

    return NextResponse.json({
      title: meta.properties?.title || 'Campaign Sheet',
      sheetTitles,
      activeRange: targetRange,
      values: valuesData.values || [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Sheets request failed' },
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
      action: 'create' | 'append';
      title?: string;
      spreadsheetId?: string;
      sheetName?: string;
      row?: string[];
    };

    if (body.action === 'create') {
      const createRes = await fetch(
        'https://sheets.googleapis.com/v4/spreadsheets',
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            properties: {
              title: body.title || 'PulseCraft Creator Campaign Tracker',
            },
            sheets: [{ properties: { title: 'Campaigns' } }],
          }),
        }
      );
      const created = await createRes.json();
      if (!createRes.ok) {
        return NextResponse.json(
          { error: created?.error?.message || 'Failed to create spreadsheet.' },
          { status: createRes.status }
        );
      }

      // Seed header row
      const newId = encodeURIComponent(created.spreadsheetId);
      await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${newId}/values/${encodeURIComponent(
          'Campaigns!A1:E1'
        )}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            values: [['Platform', 'Campaign Title', 'Hook', 'Schedule Date', 'Status']],
          }),
        }
      );

      return NextResponse.json({
        spreadsheetId: created.spreadsheetId,
        spreadsheetUrl: created.spreadsheetUrl,
        title: created.properties?.title,
      });
    }

    const spreadsheetId = (body.spreadsheetId || '').trim();
    if (!spreadsheetId || !Array.isArray(body.row)) {
      return NextResponse.json(
        { error: 'spreadsheetId and row array are required.' },
        { status: 400 }
      );
    }

    const safeId = encodeURIComponent(spreadsheetId);
    const sheetName = (body.sheetName || 'Campaigns').trim();
    const appendRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(
        `${sheetName}!A1`
      )}:append?valueInputOption=USER_ENTERED`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [body.row],
        }),
      }
    );
    const appended = await appendRes.json();
    if (!appendRes.ok) {
      return NextResponse.json(
        { error: appended?.error?.message || 'Failed to append row.' },
        { status: appendRes.status }
      );
    }

    return NextResponse.json({ ok: true, updates: appended.updates });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Sheets write failed' },
      { status: 500 }
    );
  }
}
