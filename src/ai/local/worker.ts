/// <reference lib="webworker" />
/**
 * Runs a small open language model entirely on this device (WebGPU, or WASM on CPU), off the
 * main thread so the editor stays responsive. Model files are downloaded once from the
 * Hugging Face CDN and cached by the browser; prompts never leave the device.
 */
import { pipeline, TextStreamer, env, type TextGenerationPipeline } from '@huggingface/transformers';

env.allowLocalModels = false;

type In =
  | { type: 'load'; model: string; gpu: boolean; dtype?: 'fp32' | 'q4' | 'q4f16' }
  | { type: 'generate'; id: number; messages: { role: 'system' | 'user' | 'assistant'; content: string }[]; maxTokens: number };

let generator: TextGenerationPipeline | null = null;
let loaded = '';

const post = (m: unknown) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

async function load(model: string, gpu: boolean, dtype?: 'fp32' | 'q4' | 'q4f16') {
  if (generator && loaded === model) return post({ type: 'ready' });
  generator = null;
  const make = (device: 'webgpu' | 'wasm') =>
    pipeline('text-generation', model, {
      device,
      dtype: dtype ?? (device === 'webgpu' ? 'q4f16' : 'q4'),
      progress_callback: (p) => {
        if (p.status === 'progress_total') post({ type: 'progress', progress: p.progress, loaded: p.loaded, total: (p as { total?: number }).total });
      },
    }) as Promise<TextGenerationPipeline>;
  try {
    generator = await make(gpu ? 'webgpu' : 'wasm');
  } catch (e) {
    if (!gpu) throw e;
    // Some GPUs lack the features the fp16 model needs: fall back to the CPU build.
    post({ type: 'notice', message: 'Your GPU could not run the model, so it runs on the CPU (slower).' });
    generator = await make('wasm');
  }
  loaded = model;
  post({ type: 'ready' });
}

self.onmessage = async (ev: MessageEvent<In>) => {
  const msg = ev.data;
  try {
    if (msg.type === 'load') await load(msg.model, msg.gpu, msg.dtype);
    else if (msg.type === 'generate') {
      if (!generator) throw new Error('The model is not loaded yet.');
      const streamer = new TextStreamer(generator.tokenizer, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: (text: string) => post({ type: 'token', id: msg.id, text }),
      });
      const out = await generator(msg.messages, { max_new_tokens: msg.maxTokens, do_sample: false, repetition_penalty: 1.05, streamer });
      const first = (Array.isArray(out) ? out[0] : out) as { generated_text: string | { role: string; content: string }[] };
      const g = first.generated_text;
      const text = typeof g === 'string' ? g : g[g.length - 1]?.content ?? '';
      post({ type: 'done', id: msg.id, text });
    }
  } catch (e) {
    post({ type: 'error', id: 'id' in msg ? msg.id : -1, message: e instanceof Error ? e.message : String(e) });
  }
};
