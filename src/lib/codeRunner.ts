import type { ExecutionReport, TestCase, TestRunCaseResult } from '../types/dsa';

const EXECUTION_TIMEOUT_MS = 2500;

const WORKER_SOURCE = `
function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (!deepEqual(a[key], b[key])) return false;
  }
  return true;
}

function formatValue(val) {
  if (val === undefined) return 'undefined';
  if (typeof val === 'function') return '[Function]';
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function parseArgs(argsText) {
  const trimmed = (argsText || '').trim();
  if (!trimmed) return [];

  try {
    const fn = new Function('"use strict"; return [' + trimmed + '];');
    const arr = fn();
    if (Array.isArray(arr)) return arr;
  } catch {}

  const lines = trimmed.split(/\\r?\\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length > 1) {
    const parsedLines = [];
    let allParsed = true;
    for (const line of lines) {
      const eqMatch = line.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*\\s*=\\s*(.+)$/);
      const expr = eqMatch ? eqMatch[1] : line;
      try {
        const val = new Function('"use strict"; return (' + expr + ');')();
        parsedLines.push(val);
      } catch {
        allParsed = false;
        break;
      }
    }
    if (allParsed) return parsedLines;
  }

  const singleEq = trimmed.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*\\s*=\\s*(.+)$/);
  if (singleEq) {
    return [new Function('"use strict"; return (' + singleEq[1] + ');')()];
  }

  throw new Error('Could not parse test input: ' + trimmed);
}

function parseExpected(expectedText) {
  const trimmed = (expectedText || '').trim();
  if (!trimmed) return { hasExpected: false, value: undefined };
  return {
    hasExpected: true,
    value: new Function('"use strict"; return (' + trimmed + ');')(),
  };
}

function cloneArg(val) {
  if (val === null || typeof val !== 'object') return val;
  try {
    return structuredClone(val);
  } catch {
    return JSON.parse(JSON.stringify(val));
  }
}

function detectDeclaredFunctionName(code) {
  const declMatch = code.match(/(?:^|\\n)\\s*(?:async\\s+)?function\\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\\s*\\(/);
  if (declMatch) return declMatch[1];
  const exprMatch = code.match(/(?:^|\\n)\\s*(?:const|let|var)\\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\\s*=\\s*(?:async\\s*)?(?:function\\b|\\([^)]*\\)\\s*=>|[a-zA-Z_$][a-zA-Z0-9_$]*\\s*=>)/);
  if (exprMatch) return exprMatch[1];
  return null;
}

self.onmessage = function(event) {
  const { code, functionName, testCases } = event.data;
  const results = [];
  let targetFnName = functionName;

  try {
    const checkFactory = new Function(
      'console',
      '"use strict";\\n' + code + '\\n;return typeof ' + functionName + ' === "function" ? ' + functionName + ' : null;'
    );
    const dummyConsole = { log: () => {}, warn: () => {}, info: () => {}, error: () => {} };
    const foundTarget = checkFactory(dummyConsole);

    if (typeof foundTarget !== 'function') {
      // Run as standalone top-level script first (supports console.log(...) or top-level return)
      const scriptLogs = [];
      const scriptConsole = {
        log: (...args) => scriptLogs.push(args.map(formatValue).join(' ')),
        info: (...args) => scriptLogs.push(args.map(formatValue).join(' ')),
        warn: (...args) => scriptLogs.push(args.map(formatValue).join(' ')),
        error: (...args) => scriptLogs.push(args.map(formatValue).join(' ')),
      };
      const scriptRunner = new Function('console', '"use strict";\\n' + code);
      const t0 = performance.now();
      const scriptReturn = scriptRunner(scriptConsole);
      const t1 = performance.now();

      if (scriptReturn !== undefined || scriptLogs.length > 0) {
        const answerText = scriptReturn !== undefined
          ? formatValue(scriptReturn)
          : scriptLogs.join('\\n');
        self.postMessage({
          results: [{
            caseId: 'script_1',
            caseIndex: 0,
            argsText: 'Standalone Script',
            expectedText: '',
            actualText: answerText,
            hasExpected: false,
            passed: true,
            logs: scriptLogs,
            runtimeMs: Math.max(1, Math.round(t1 - t0)),
          }]
        });
        return;
      }

      // If no top-level output, check if user declared another function name
      const fallbackName = detectDeclaredFunctionName(code);
      if (fallbackName) {
        targetFnName = fallbackName;
      } else {
        self.postMessage({
          results: [{
            caseId: 'script_1',
            caseIndex: 0,
            argsText: 'Standalone Script',
            expectedText: '',
            actualText: '(No output — add console.log(...) or return a value)',
            hasExpected: false,
            passed: false,
            logs: [],
            runtimeMs: Math.max(1, Math.round(t1 - t0)),
          }]
        });
        return;
      }
    }
  } catch (err) {
    self.postMessage({
      compileError: err instanceof Error ? err.message : String(err),
      results: []
    });
    return;
  }

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const logs = [];
    const customConsole = {
      log: (...args) => logs.push(args.map(formatValue).join(' ')),
      info: (...args) => logs.push(args.map(formatValue).join(' ')),
      warn: (...args) => logs.push(args.map(formatValue).join(' ')),
      error: (...args) => logs.push(args.map(formatValue).join(' ')),
    };

    try {
      const args = parseArgs(tc.argsText).map(cloneArg);
      const parsedExp = parseExpected(tc.expectedText);
      const runnerFactory = new Function(
        'console',
        '"use strict";\\n' + code + '\\n;return ' + targetFnName + ';'
      );
      const fnToRun = runnerFactory(customConsole);
      const t0 = performance.now();
      const actual = fnToRun(...args);
      const t1 = performance.now();

      const hasLogOutput = actual === undefined && logs.length > 0;
      const actualText = hasLogOutput ? logs.join('\\n') : formatValue(actual);
      const passed = parsedExp.hasExpected
        ? deepEqual(actual, parsedExp.value)
        : actual !== undefined || logs.length > 0;

      results.push({
        caseId: tc.id,
        caseIndex: i,
        argsText: tc.argsText,
        expectedText: parsedExp.hasExpected ? formatValue(parsedExp.value) : '',
        actualText,
        hasExpected: parsedExp.hasExpected,
        passed,
        logs,
        runtimeMs: Math.max(1, Math.round(t1 - t0)),
      });
    } catch (err) {
      results.push({
        caseId: tc.id,
        caseIndex: i,
        argsText: tc.argsText,
        expectedText: tc.expectedText || '',
        actualText: 'Error',
        hasExpected: Boolean((tc.expectedText || '').trim()),
        passed: false,
        error: err instanceof Error ? err.message : String(err),
        logs,
        runtimeMs: 0,
      });
    }
  }

  self.postMessage({ results });
};
`;

export function runCodeInSandbox(params: {
  code: string;
  functionName: string;
  testCases: TestCase[];
  isSubmission: boolean;
}): Promise<ExecutionReport> {
  const { code, functionName, testCases, isSubmission } = params;

  return new Promise((resolve) => {
    const blob = new Blob([WORKER_SOURCE], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl);

    let finished = false;
    const cleanup = () => {
      if (!finished) {
        finished = true;
        worker.terminate();
        URL.revokeObjectURL(workerUrl);
      }
    };

    const timer = window.setTimeout(() => {
      cleanup();
      const timeoutResults: TestRunCaseResult[] = testCases.map((tc, idx) => ({
        caseId: tc.id,
        caseIndex: idx,
        argsText: tc.argsText,
        expectedText: tc.expectedText,
        actualText: 'Timed out',
        hasExpected: Boolean(tc.expectedText.trim()),
        passed: false,
        error: `Execution exceeded ${EXECUTION_TIMEOUT_MS}ms time limit (check for infinite loops).`,
        logs: [],
        runtimeMs: EXECUTION_TIMEOUT_MS,
      }));
      resolve({
        status: 'Time Limit Exceeded',
        passedCount: 0,
        totalCount: testCases.length,
        totalRuntimeMs: EXECUTION_TIMEOUT_MS,
        results: timeoutResults,
        isSubmission,
      });
    }, EXECUTION_TIMEOUT_MS);

    worker.onmessage = (
      event: MessageEvent<{ compileError?: string; results: TestRunCaseResult[] }>
    ) => {
      window.clearTimeout(timer);
      cleanup();
      const { compileError, results } = event.data;

      if (compileError) {
        resolve({
          status: 'Runtime Error',
          passedCount: 0,
          totalCount: testCases.length,
          totalRuntimeMs: 0,
          results: [],
          compileError,
          isSubmission,
        });
        return;
      }

      const passedCount = results.filter((r) => r.passed).length;
      const totalCount = results.length;
      const hasRuntimeErr = results.some((r) => Boolean(r.error));
      const totalRuntimeMs = results.reduce((sum, r) => sum + r.runtimeMs, 0);
      const outputOnlyMode = results.length > 0 && results.every((r) => !r.hasExpected);

      let status: ExecutionReport['status'] = 'Wrong Answer';
      if (passedCount === totalCount && totalCount > 0) {
        status = 'Accepted';
      } else if (hasRuntimeErr) {
        status = 'Runtime Error';
      }

      resolve({
        status,
        passedCount,
        totalCount,
        totalRuntimeMs,
        results,
        isSubmission,
        outputOnlyMode,
      });
    };

    worker.onerror = (err) => {
      window.clearTimeout(timer);
      cleanup();
      resolve({
        status: 'Runtime Error',
        passedCount: 0,
        totalCount: testCases.length,
        totalRuntimeMs: 0,
        results: [],
        compileError: err.message || 'Execution error inside worker.',
        isSubmission,
      });
    };

    worker.postMessage({ code, functionName, testCases });
  });
}
