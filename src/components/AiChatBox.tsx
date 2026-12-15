import { useEffect, useRef, useState } from 'react';
import { Bot, MessageSquare, Send, Trash2, X } from 'lucide-react';
import type { Problem } from '../types/dsa';

interface AiChatBoxProps {
  activeProblem: Problem | null;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const STARTER_PROMPTS = [
  'Explain this question simply',
  'Check my code for errors',
  'Give me a small hint',
];

export function AiChatBox({ activeProblem }: AiChatBoxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isSending]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    setErrorMsg('');
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsSending(true);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-10).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          problemContext:
            includeContext && activeProblem
              ? {
                  title: activeProblem.title,
                  statement: activeProblem.statement,
                  code: activeProblem.currentCode,
                }
              : undefined,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        throw new Error(
          data.error || 'AI Tutor could not respond right now.'
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply as string,
        },
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach AI Tutor right now.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <div className="fixed bottom-10 right-4 z-40">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open AI Chat Box"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-orange-500/90 hover:bg-orange-500 backdrop-blur-md border border-white/20 rounded-full shadow-lg shadow-slate-950/25 dark:shadow-black/50 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
        >
          <MessageSquare className="w-4 h-4" />
          AI Chat
        </button>
      ) : (
        <section
          aria-label="AI Tutor chat box"
          className="w-[calc(100vw-2rem)] sm:w-[390px] h-[520px] max-h-[calc(100vh-5rem)] flex flex-col bg-white/75 dark:bg-[#071316]/70 backdrop-blur-2xl border border-slate-200/70 dark:border-white/15 rounded-2xl shadow-2xl overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200/70 dark:border-white/10 bg-white/45 dark:bg-black/25 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-orange-500/15 text-orange-600 dark:text-orange-400 inline-flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
                  AI Tutor
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {activeProblem
                    ? `Helping with: ${activeProblem.title}`
                    : 'Ask any DSA or JavaScript doubt'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setErrorMsg('');
                  }}
                  title="Clear chat"
                  aria-label="Clear chat"
                  className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close AI chat"
                aria-label="Close AI chat"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="space-y-4 pt-2">
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Ask anything in English or Hinglish — I can explain questions, find bugs in your code, or give step-by-step hints.
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Quick questions:
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="text-left px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/55 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-lg hover:border-orange-400 dark:hover:border-orange-400 hover:text-orange-700 dark:hover:text-orange-300 transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                      msg.role === 'user'
                        ? 'bg-orange-500/90 text-white rounded-br-sm'
                        : 'bg-white/70 dark:bg-white/10 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))
            )}

            {isSending && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white/70 dark:bg-white/10 text-xs text-slate-500 dark:text-slate-400">
                  Thinking...
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-2.5 text-xs text-rose-700 dark:text-rose-300 bg-rose-50/80 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg"
              >
                {errorMsg}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          <div className="p-3 border-t border-slate-200/70 dark:border-white/10 bg-white/45 dark:bg-black/25 space-y-2 shrink-0">
            {activeProblem && (
              <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeContext}
                  onChange={(e) => setIncludeContext(e.target.checked)}
                  className="rounded border-slate-300 dark:border-white/20 text-orange-500 focus:ring-orange-500"
                />
                Share current question & code with AI
              </label>
            )}

            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask your coding doubt..."
                aria-label="Ask AI Tutor"
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-white/70 dark:bg-black/30 border border-slate-200/70 dark:border-white/10 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
              />
              <button
                type="button"
                disabled={isSending || !input.trim()}
                onClick={() => sendMessage(input)}
                aria-label="Send message"
                className="inline-flex items-center justify-center w-9 h-9 text-white bg-orange-500/90 hover:bg-orange-500 disabled:opacity-40 rounded-xl transition-colors shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
