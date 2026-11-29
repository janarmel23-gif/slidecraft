import { create } from 'zustand';

/**
 * Built-in AI: runs on this device, no account and no API key.
 *  - 'chrome': the browser's own on-device model (Chrome's built-in AI / Prompt API).
 *  - 'fast' / 'better': a small open model (Qwen2.5 Instruct) run in the browser with WebGPU,
 *    or WASM on the CPU. Downloaded once, cached, then works offline.
 */
export type EngineId = 'chrome' | 'fast' | 'better';

export const LOCAL_MODELS: Record<'fast' | 'better', { id: string; label: string; sizeGpu: string; sizeCpu: string }> = {
  fast: { id: 'onnx-community/Qwen2.5-0.5B-Instruct', label: 'Fast', sizeGpu: '≈480 MB', sizeCpu: '≈790 MB' },
  better: { id: 'onnx-community/Qwen2.5-1.5B-Instruct', label: 'Better quality', sizeGpu: '≈1.2 GB', sizeCpu: '≈1.8 GB' },
};

// ------------------------------------------------------------------ Chrome built-in AI (Prompt API)
interface LMSession {
  prompt(input: string, opts?: { signal?: AbortSignal; responseConstraint?: object }): Promise<string>;
  destroy(): void;
}
interface LMStatic {
  availability(opts?: object): Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>;
  create(opts?: {
    initialPrompts?: { role: 'system' | 'user' | 'assistant'; content: string }[];
    signal?: AbortSignal;
    monitor?: (m: EventTarget) => void;
  }): Promise<LMSession>;
}
const chromeLM = (): LMStatic | undefined => (globalThis as unknown as { LanguageModel?: LMStatic }).LanguageModel;

export type ChromeStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable';
export async function chromeStatus(): Promise<ChromeStatus> {
  const lm = chromeLM();
  if (!lm) return 'unavailable';
  try {
    return await lm.availability();
  } catch {
    return 'unavailable';
  }
}

export const hasWebGPU = () => typeof navigator !== 'undefined' && 'gpu' in navigator;

// ------------------------------------------------------------------ State shown in the UI
export interface EngineState {
  engine: EngineId;
  /** 0–100 while a model downloads/loads; null when idle. */
  loading: number | null;
  ready: Partial<Record<EngineId, boolean>>;
  notice: string;
}
const PREF = 'slidecraft.aiEngine';
const savedEngine = (): EngineId => {
  try {
    const v = localStorage.getItem(PREF);
    return v === 'chrome' || v === 'fast' || v === 'better' ? v : 'fast';
  } catch {
    return 'fast';
  }
};
export const useEngine = create<EngineState>(() => ({ engine: savedEngine(), loading: null, ready: {}, notice: '' }));
export function setEngine(engine: EngineId) {
  try {
    localStorage.setItem(PREF, engine);
  } catch {
    /* ignore */
  }
  useEngine.setState({ engine, notice: '' });
}

/** Pick Chrome's built-in model automatically the first time, when the browser has it. */
export async function suggestEngine() {
  let stored = false;
  try {
    stored = !!localStorage.getItem(PREF);
  } catch {
    /* ignore */
  }
  if (!stored && (await chromeStatus()) === 'available') useEngine.setState({ engine: 'chrome' });
}

// ------------------------------------------------------------------ Local model worker
let worker: Worker | null = null;
let workerModel = '';
let nextId = 1;
const pending = new Map<number, { resolve: (t: string) => void; reject: (e: Error) => void; onToken?: (t: string) => void }>();
let readyWaiters: { resolve: () => void; reject: (e: Error) => void }[] = [];

function startWorker(): Worker {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (ev: MessageEvent) => {
    const m = ev.data as { type: string; id?: number; text?: string; message?: string; progress?: number };
    if (m.type === 'progress') useEngine.setState({ loading: Math.round(m.progress ?? 0) });
    else if (m.type === 'notice') useEngine.setState({ notice: m.message ?? '' });
    else if (m.type === 'ready') {
      readyWaiters.forEach((r) => r.resolve());
      readyWaiters = [];
    } else if (m.type === 'token') pending.get(m.id!)?.onToken?.(m.text ?? '');
    else if (m.type === 'done') {
      pending.get(m.id!)?.resolve(m.text ?? '');
      pending.delete(m.id!);
    } else if (m.type === 'error') {
      const err = new Error(m.message || 'The built-in AI failed.');
      if (m.id != null && pending.has(m.id)) {
        pending.get(m.id)!.reject(err);
        pending.delete(m.id);
      } else {
        readyWaiters.forEach((r) => r.reject(err));
        readyWaiters = [];
      }
    }
  };
  return w;
}

function stopWorker() {
  worker?.terminate();
  worker = null;
  workerModel = '';
  pending.forEach((p) => p.reject(new DOMException('Stopped', 'AbortError')));
  pending.clear();
  readyWaiters.forEach((r) => r.reject(new DOMException('Stopped', 'AbortError')));
  readyWaiters = [];
}

/** Download (first time) and load the chosen model. Resolves when it can generate. */
export async function prepare(engine: EngineId, signal?: AbortSignal): Promise<void> {
  if (engine === 'chrome') {
    const status = await chromeStatus();
    if (status === 'unavailable') throw new Error("This browser has no built-in AI model. Choose 'Fast' or 'Better quality' instead.");
    useEngine.setState((s) => ({ ready: { ...s.ready, chrome: status === 'available' } }));
    return;
  }
  const model = LOCAL_MODELS[engine].id;
  if (worker && workerModel === model && useEngine.getState().ready[engine]) return;
  if (worker && workerModel !== model) stopWorker();
  worker ??= startWorker();
  workerModel = model;
  useEngine.setState({ loading: 0 });
  const done = new Promise<void>((resolve, reject) => readyWaiters.push({ resolve, reject }));
  const onAbort = () => stopWorker();
  signal?.addEventListener('abort', onAbort, { once: true });
  worker.postMessage({ type: 'load', model, gpu: hasWebGPU() });
  try {
    await done;
    useEngine.setState((s) => ({ ready: { ...s.ready, [engine]: true } }));
  } finally {
    signal?.removeEventListener('abort', onAbort);
    useEngine.setState({ loading: null });
  }
}

export interface GenerateOptions {
  system: string;
  prompt: string;
  /** JSON schema: Chrome enforces it; the local model is asked to follow it. */
  schema?: object;
  maxTokens?: number;
  signal?: AbortSignal;
  onToken?: (text: string) => void;
}

/** Generate text with the current built-in engine. */
export async function generate(o: GenerateOptions, engine: EngineId = useEngine.getState().engine): Promise<string> {
  await prepare(engine, o.signal);
  if (o.signal?.aborted) throw new DOMException('Stopped', 'AbortError');
  if (engine === 'chrome') {
    const lm = chromeLM()!;
    const session = await lm.create({
      initialPrompts: [{ role: 'system', content: o.system }],
      signal: o.signal,
      monitor: (m) => m.addEventListener('downloadprogress', (e) => useEngine.setState({ loading: Math.round(((e as ProgressEvent).loaded ?? 0) * 100) })),
    });
    try {
      return await session.prompt(o.prompt, { signal: o.signal, ...(o.schema ? { responseConstraint: o.schema } : {}) });
    } finally {
      session.destroy();
      useEngine.setState({ loading: null });
    }
  }
  const id = nextId++;
  const result = new Promise<string>((resolve, reject) => pending.set(id, { resolve, reject, onToken: o.onToken }));
  const onAbort = () => stopWorker();
  o.signal?.addEventListener('abort', onAbort, { once: true });
  worker!.postMessage({
    type: 'generate',
    id,
    maxTokens: o.maxTokens ?? 512,
    messages: [
      { role: 'system', content: o.system },
      { role: 'user', content: o.schema ? `${o.prompt}\n\nReply with JSON only, matching this JSON schema:\n${JSON.stringify(o.schema)}` : o.prompt },
    ],
  });
  try {
    return await result;
  } finally {
    o.signal?.removeEventListener('abort', onAbort);
  }
}

/** Pull the first JSON object out of model output (small models add chatter or code fences). */
export function extractJson<T = unknown>(text: string): T | null {
  const cleaned = text.replace(/```(?:json)?/gi, '');
  const start = cleaned.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < cleaned.length; i++) {
    const c = cleaned[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) {
      try {
        return JSON.parse(cleaned.slice(start, i + 1)) as T;
      } catch {
        return null;
      }
    }
  }
  return null;
}
