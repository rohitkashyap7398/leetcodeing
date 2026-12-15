export type TokenType =
  | 'comment'
  | 'string'
  | 'keyword'
  | 'number'
  | 'call'
  | 'punctuation'
  | 'plain';

export interface HighlightToken {
  type: TokenType;
  value: string;
}

const KEYWORDS = new Set([
  'let',
  'const',
  'var',
  'function',
  'return',
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'default',
  'break',
  'continue',
  'new',
  'true',
  'false',
  'null',
  'undefined',
  'class',
  'async',
  'await',
  'try',
  'catch',
  'finally',
  'throw',
  'typeof',
  'in',
  'of',
]);

export function tokenizeJavaScript(code: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  const len = code.length;
  let i = 0;

  while (i < len) {
    const ch = code[i];

    // Single-line comment
    if (ch === '/' && code[i + 1] === '/') {
      const end = code.indexOf('\n', i);
      const sliceEnd = end === -1 ? len : end;
      tokens.push({ type: 'comment', value: code.slice(i, sliceEnd) });
      i = sliceEnd;
      continue;
    }

    // Multi-line comment
    if (ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      const sliceEnd = end === -1 ? len : end + 2;
      tokens.push({ type: 'comment', value: code.slice(i, sliceEnd) });
      i = sliceEnd;
      continue;
    }

    // Strings ('...', "...", `...`)
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      tokens.push({ type: 'string', value: code.slice(i, j) });
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[0-9._xXa-fA-Fn]/.test(code[j])) {
        j += 1;
      }
      tokens.push({ type: 'number', value: code.slice(i, j) });
      i = j;
      continue;
    }

    // Identifiers & Keywords
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[a-zA-Z0-9_$]/.test(code[j])) {
        j += 1;
      }
      const word = code.slice(i, j);
      if (KEYWORDS.has(word)) {
        tokens.push({ type: 'keyword', value: word });
      } else {
        // Look ahead past whitespace for '(' to highlight function/method calls
        let k = j;
        while (k < len && (code[k] === ' ' || code[k] === '\t')) k += 1;
        if (code[k] === '(' || word === 'console') {
          tokens.push({ type: 'call', value: word });
        } else {
          tokens.push({ type: 'plain', value: word });
        }
      }
      i = j;
      continue;
    }

    // Braces / operators
    if (/[{}()[\];,.=+\-*/<>!&|?:]/.test(ch)) {
      tokens.push({ type: 'punctuation', value: ch });
      i += 1;
      continue;
    }

    // Whitespace / other
    let j = i + 1;
    while (
      j < len &&
      !/[\/"'`0-9a-zA-Z_${}()[\];,.=+\-*/<>!&|?:]/.test(code[j])
    ) {
      j += 1;
    }
    tokens.push({ type: 'plain', value: code.slice(i, j) });
    i = j;
  }

  return tokens;
}
