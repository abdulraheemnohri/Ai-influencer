import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const formId = (searchParams.get('formId') || '').trim();
  if (!formId) {
    return NextResponse.json({ error: 'formId is required.' }, { status: 400 });
  }

  const safeFormId = encodeURIComponent(formId);
  try {
    const [formRes, respRes] = await Promise.all([
      fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}`, {
        headers: { Authorization: authHeader },
      }),
      fetch(`https://forms.googleapis.com/v1/forms/${safeFormId}/responses`, {
        headers: { Authorization: authHeader },
      }),
    ]);

    const formData = await formRes.json();
    if (!formRes.ok) {
      return NextResponse.json(
        { error: formData?.error?.message || 'Failed to read Google Form.' },
        { status: formRes.status }
      );
    }

    const respData = await respRes.json().catch(() => ({ responses: [] }));
    return NextResponse.json({
      form: formData,
      responses: respData.responses || [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Forms fetch failed' },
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
      title: string;
      questionTitle?: string;
    };

    const title = (body.title || 'Creator Brand Sponsorship Intake').trim();
    const createRes = await fetch('https://forms.googleapis.com/v1/forms', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        info: {
          title,
          documentTitle: title,
        },
      }),
    });

    const created = await createRes.json();
    if (!createRes.ok) {
      return NextResponse.json(
        { error: created?.error?.message || 'Failed to create Google Form.' },
        { status: createRes.status }
      );
    }

    const formId = created.formId;
    if (formId && body.questionTitle?.trim()) {
      await fetch(
        `https://forms.googleapis.com/v1/forms/${encodeURIComponent(
          formId
        )}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requests: [
              {
                createItem: {
                  item: {
                    title: body.questionTitle.trim(),
                    questionItem: {
                      question: {
                        required: true,
                        textQuestion: { paragraph: true },
                      },
                    },
                  },
                  location: { index: 0 },
                },
              },
            ],
          }),
        }
      );
    }

    return NextResponse.json({
      formId: created.formId,
      responderUri: created.responderUri,
      info: created.info,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Forms create failed' },
      { status: 500 }
    );
  }
}
