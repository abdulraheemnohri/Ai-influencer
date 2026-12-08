import { NextRequest, NextResponse } from 'next/server';
import { ai, formatGeminiError } from '@/lib/gemini';

interface CandidateItem {
  id: string;
  title: string;
  category: string;
  description: string;
  budgetOrReach?: string;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured. Set it in Settings > Secrets.' },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      queryText?: string;
      mediaBase64?: string;
      mediaMimeType?: string;
      candidates: CandidateItem[];
    };

    const candidates = Array.isArray(body.candidates) ? body.candidates : [];
    if (candidates.length === 0) {
      return NextResponse.json({ error: 'Candidate items are required.' }, { status: 400 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const queryContents: any[] = [];
    if (body.queryText?.trim()) {
      queryContents.push(body.queryText.trim());
    }
    if (body.mediaBase64 && body.mediaMimeType) {
      queryContents.push({
        inlineData: {
          data: body.mediaBase64,
          mimeType: body.mediaMimeType,
        },
      });
    }

    if (queryContents.length === 0) {
      return NextResponse.json(
        { error: 'Provide query text or a reference image/audio file to match.' },
        { status: 400 }
      );
    }

    const candidateTexts = candidates.map(
      (c) => `${c.title} (${c.category}): ${c.description}`
    );

    const [queryRes, candidateRes] = await Promise.all([
      ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: queryContents.length === 1 ? queryContents[0] : queryContents,
      }),
      ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: candidateTexts,
      }),
    ]);

    const queryEmbeddings = queryRes.embeddings ?? [];
    if (queryEmbeddings.length === 0 || !queryEmbeddings[0]?.values) {
      return NextResponse.json(
        { error: 'Failed to generate query embedding.' },
        { status: 500 }
      );
    }

    // Average multimodal embeddings if multiple parts were embedded separately
    const dim = queryEmbeddings[0].values.length;
    const avgQueryVec = new Array<number>(dim).fill(0);
    for (const emb of queryEmbeddings) {
      const vals = emb.values ?? [];
      for (let i = 0; i < dim; i++) {
        avgQueryVec[i] += (vals[i] ?? 0) / queryEmbeddings.length;
      }
    }

    const candidateEmbeddings = candidateRes.embeddings ?? [];
    const ranked = candidates
      .map((candidate, idx) => {
        const vec = candidateEmbeddings[idx]?.values ?? [];
        const score = cosineSimilarity(avgQueryVec, vec);
        return {
          ...candidate,
          similarity: Number(score.toFixed(4)),
        };
      })
      .sort((a, b) => b.similarity - a.similarity);

    return NextResponse.json({ results: ranked });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
