import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const apiKey = process.env.GEMINI_API_KEY?.trim();
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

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
        'Gemini API key could not be authorized. Please check GEMINI_API_KEY in Settings > Secrets.',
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/ai/chat', async (req, res) => {
    if (!ai) {
      res.status(503).json({
        error:
          'AI Tutor is waiting for GEMINI_API_KEY. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      history?: unknown;
      problemContext?: unknown;
    };

    const userMessage = clampText(body?.message, 4000);
    if (!userMessage) {
      res.status(400).json({ error: 'Please write a message first.' });
      return;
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
    if (code) contextSections.push(`Student's Current Code:\n\`\`\`js\n${code}\n\`\`\``);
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
        res.status(502).json({
          error: 'AI Tutor returned an empty response. Please try again.',
        });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const parsed = parseGeminiErrorMessage(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`DSA Doubt server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
