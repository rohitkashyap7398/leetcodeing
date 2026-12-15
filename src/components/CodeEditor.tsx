import { useMemo, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { tokenizeJavaScript, type TokenType } from '../lib/syntaxHighlight';

interface CodeEditorProps {
  code: string;
  onChange: (nextCode: string) => void;
  onReset: () => void;
  onRunShortcut: () => void;
  onSubmitShortcut: () => void;
  functionName: string;
}

const TOKEN_CLASS_MAP: Record<TokenType, string> = {
  comment: 'text-[#D99B72] italic',
  string: 'text-[#5EEAD4]',
  keyword: 'text-[#FB7185] font-medium',
  call: 'text-[#FBBF24]',
  number: 'text-[#67E8F9]',
  punctuation: 'text-[#CBD5E1]',
  plain: 'text-[#F1F5F9]',
};

export function CodeEditor({
  code,
  onChange,
  onReset,
  onRunShortcut,
  onSubmitShortcut,
  functionName,
}: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const lineCount = Math.max(12, code.split('\n').length);
  const tokens = useMemo(() => tokenizeJavaScript(code), [code]);

  const syncScroll = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    if (gutterRef.current) {
      gutterRef.current.scrollTop = textarea.scrollTop;
    }
    if (preRef.current) {
      preRef.current.scrollTop = textarea.scrollTop;
      preRef.current.scrollLeft = textarea.scrollLeft;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) {
        onSubmitShortcut();
      } else {
        onRunShortcut();
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;

      if (e.shiftKey) {
        const before = code.slice(0, start);
        const lineStart = before.lastIndexOf('\n') + 1;
        const lineContent = code.slice(lineStart);
        if (lineContent.startsWith('  ')) {
          const next = code.slice(0, lineStart) + lineContent.slice(2);
          onChange(next);
          requestAnimationFrame(() => {
            if (textareaRef.current) {
              textareaRef.current.selectionStart = Math.max(lineStart, start - 2);
              textareaRef.current.selectionEnd = Math.max(lineStart, end - 2);
            }
          });
        }
      } else {
        const next = code.slice(0, start) + '  ' + code.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = start + 2;
            textareaRef.current.selectionEnd = start + 2;
          }
        });
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#040a0c]/60 backdrop-blur-xl text-[#F1F5F9]">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-black/25 shrink-0">
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span className="font-medium text-slate-100">JavaScript</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-amber-300/85 truncate max-w-[200px]">
            {functionName}()
          </span>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Code
        </button>
      </div>

      <div className="relative flex flex-1 min-h-0 overflow-hidden bg-transparent">
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-12 py-4 pr-3 pl-2 text-right select-none overflow-hidden bg-black/20 border-r border-white/10 font-mono text-xs leading-6 text-slate-500 tabular-nums shrink-0"
        >
          {Array.from({ length: lineCount }, (_, idx) => (
            <div key={idx + 1}>{idx + 1}</div>
          ))}
        </div>

        <div className="relative flex-1 min-w-0 h-full overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 m-0 p-4 font-mono text-[13px] leading-6 whitespace-pre overflow-hidden"
          >
            {tokens.map((tok, idx) => (
              <span key={idx} className={TOKEN_CLASS_MAP[tok.type]}>
                {tok.value}
              </span>
            ))}
            {code.endsWith('\n') ? '\n ' : ' '}
          </pre>

          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => onChange(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
            aria-label="Solution code editor"
            className="relative z-10 w-full h-full m-0 p-4 bg-transparent text-transparent caret-amber-400 selection:bg-amber-400/25 font-mono text-[13px] leading-6 resize-none focus:outline-none overflow-auto whitespace-pre"
          />
        </div>
      </div>
    </div>
  );
}
