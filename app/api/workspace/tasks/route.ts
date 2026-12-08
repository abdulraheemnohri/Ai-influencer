import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const listsRes = await fetch(
      'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=10',
      { headers: { Authorization: authHeader } }
    );
    const listsData = await listsRes.json();
    if (!listsRes.ok) {
      return NextResponse.json(
        { error: listsData?.error?.message || 'Failed to load task lists.' },
        { status: listsRes.status }
      );
    }

    const lists: Array<{ id: string; title: string }> = listsData.items || [];
    const { searchParams } = new URL(req.url);
    const selectedListId = searchParams.get('taskListId') || lists[0]?.id;

    if (!selectedListId) {
      return NextResponse.json({ lists: [], tasks: [] });
    }

    const tasksRes = await fetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
        selectedListId
      )}/tasks?maxResults=30&showCompleted=true`,
      { headers: { Authorization: authHeader } }
    );
    const tasksData = await tasksRes.json();
    if (!tasksRes.ok) {
      return NextResponse.json(
        { error: tasksData?.error?.message || 'Failed to load tasks.' },
        { status: tasksRes.status }
      );
    }

    return NextResponse.json({
      lists,
      activeListId: selectedListId,
      tasks: tasksData.items || [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Tasks fetch failed' },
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
      taskListId: string;
      title: string;
      notes?: string;
      due?: string;
    };

    if (!body.taskListId || !body.title?.trim()) {
      return NextResponse.json(
        { error: 'taskListId and title are required.' },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
        body.taskListId
      )}/tasks`,
      {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: body.title.trim(),
          notes: body.notes?.trim() || undefined,
          due: body.due ? new Date(body.due).toISOString() : undefined,
        }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Failed to create task.' },
        { status: res.status }
      );
    }

    return NextResponse.json({ task: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Task create failed' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      taskListId: string;
      taskId: string;
      status: 'completed' | 'needsAction';
    };

    const res = await fetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
        body.taskListId
      )}/tasks/${encodeURIComponent(body.taskId)}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: body.status }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json(
        { error: data?.error?.message || 'Failed to update task.' },
        { status: res.status }
      );
    }

    return NextResponse.json({ task: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Task update failed' },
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
  const taskListId = (searchParams.get('taskListId') || '').trim();
  const taskId = (searchParams.get('taskId') || '').trim();
  if (!taskListId || !taskId) {
    return NextResponse.json(
      { error: 'taskListId and taskId are required.' },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(
        taskListId
      )}/tasks/${encodeURIComponent(taskId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: authHeader },
      }
    );
    if (!res.ok) {
      return NextResponse.json(
        { error: 'Failed to delete task.' },
        { status: res.status }
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Task delete failed' },
      { status: 500 }
    );
  }
}
