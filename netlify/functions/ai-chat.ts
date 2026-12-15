import { GoogleGenAI } from '@google/genai';

interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface ProblemContextPayload {
  title?: string;
  statement?: string;
  code?: string;
  lastError?: string;
}

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function getApiKey(): string {
  const netlifyGlobal = (
    globalThis as {
      Netlify?: { env?: { get?: (key: string) => string | undefined } };
      process?: { env?: Record<string, string | undefined> };
    }
  );
  const fromNetlify = netlifyGlobal.Netlify?.env?.get?.('GEMINI_API_KEY')?.trim();
  if (fromNetlify) return fromNetlify;
  const fromProcess = netlifyGlobal.process?.env?.GEMINI_API_KEY?.trim();
  return fromProcess || '';
}

function parseGeminiErrorMessage(err: unknown): {
  status: number;
  message: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  if (
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Gemini API key could not be authorized. Please check GEMINI_API_KEY in Netlify Environment Variables.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'AI rate limit reached right now. Please wait a few seconds and try again.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 502,
      message: 'Selected AI model could not be reached. Please try again.',
    };
  }
  return {
    status: 500,
    message: raw || 'Failed to get a response from AI Tutor.',
  };
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          'AI Tutor is waiting for GEMINI_API_KEY. Please add GEMINI_API_KEY in Netlify Site Settings > Environment Variables.',
      },
      503
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    message?: unknown;
    history?: unknown;
    problemContext?: unknown;
  };

  const userMessage = clampText(body?.message, 4000);
  if (!userMessage) {
    return jsonResponse({ error: 'Please write a message first.' }, 400);
  }

  const rawHistory = Array.isArray(body?.history) ? body.history : [];
  const safeHistory: ChatHistoryMessage[] = rawHistory
    .slice(-10)
    .filter(
      (item): item is ChatHistoryMessage =>
        Boolean(item) &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    )
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, 2000),
    }));

  const ctx =
    body?.problemContext && typeof body.problemContext === 'object'
      ? (body.problemContext as ProblemContextPayload)
      : undefined;

  const title = clampText(ctx?.title, 200);
  const statement = clampText(ctx?.statement, 3000);
  const code = clampText(ctx?.code, 6000);
  const lastError = clampText(ctx?.lastError, 1000);

  const contextSections: string[] = [];
  if (title) contextSections.push(`Current Question Title: ${title}`);
  if (statement) contextSections.push(`Question Statement:\n${statement}`);
  if (code) {
    contextSections.push(`Student's Current Code:\n\`\`\`js\n${code}\n\`\`\``);
  }
  if (lastError) contextSections.push(`Last Error:\n${lastError}`);

  const transcriptLines = safeHistory.map((m) =>
    m.role === 'user' ? `Student: ${m.text}` : `Tutor: ${m.text}`
  );

  const promptParts: string[] = [];
  if (contextSections.length > 0) {
    promptParts.push(
      `--- Workspace Context ---\n${contextSections.join('\n\n')}`
    );
  }
  if (transcriptLines.length > 0) {
    promptParts.push(
      `--- Recent Conversation ---\n${transcriptLines.join('\n\n')}`
    );
  }
  promptParts.push(`--- Student's New Question ---\n${userMessage}`);

  const systemInstruction = [
    'You are a friendly, patient DSA and JavaScript coding tutor inside DSA Doubt by TheCodeSpark Technologies Private Limited, built especially for college freshers and beginners.',
    'If the student writes in Hindi or Hinglish (like "ye code kyu nhi chal rha" or "hint do"), reply naturally in simple Hinglish or clear English matching their style.',
    'Keep explanations concise, structured, and easy to follow. Use short examples or dry-run steps.',
    'When they ask about their code, point out exact mistakes or logic bugs clearly, and show clean JavaScript fixes.',
  ].join(' ');

  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: promptParts.join('\n\n'),
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return jsonResponse(
        { error: 'AI Tutor returned an empty response. Please try again.' },
        502
      );
    }

    return jsonResponse({ reply });
  } catch (err) {
    const parsed = parseGeminiErrorMessage(err);
    return jsonResponse({ error: parsed.message }, parsed.status);
  }
}
