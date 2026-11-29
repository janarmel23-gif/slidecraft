/// <reference lib="webworker" />
/**
 * Background remover: runs an open segmentation model (ORMBG, Apache-2.0) on this device with
 * WebGPU or WASM, off the main thread. The model downloads once from the Hugging Face CDN and
 * is cached by the browser; pictures never leave the device.
 */
import { pipeline, env, RawImage } from '@huggingface/transformers';

env.allowLocalModels = false;

const BG_MODEL = 'onnx-community/ormbg-ONNX';

type In = { type: 'load'; gpu: boolean } | { type: 'remove'; id: number; blob: Blob };

type Remover = (img: RawImage) => Promise<RawImage>;
let remover: Remover | null = null;
let loading: Promise<void> | null = null;

const post = (m: unknown) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

function load(gpu: boolean): Promise<void> {
  loading ??= (async () => {
    const make = (device: 'webgpu' | 'wasm') =>
      pipeline('background-removal', BG_MODEL, {
        device,
        // The 8-bit model is 44 MB; fp16 (88 MB) is used where WebGPU supports it.
        dtype: device === 'webgpu' ? 'fp16' : 'q8',
        progress_callback: (p: { status: string; progress?: number }) => {
          if (p.status === 'progress_total') post({ type: 'progress', progress: p.progress ?? 0 });
        },
      }) as unknown as Promise<Remover>;
    try {
      remover = await make(gpu ? 'webgpu' : 'wasm');
    } catch (e) {
      if (!gpu) throw e;
      remover = await make('wasm');
    }
    post({ type: 'ready' });
  })().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

self.onmessage = async (ev: MessageEvent<In>) => {
  const msg = ev.data;
  try {
    if (msg.type === 'load') await load(msg.gpu);
    else if (msg.type === 'remove') {
      if (!remover) await load(false);
      const img = await RawImage.fromBlob(msg.blob);
      const out = await remover!(img);
      post({ type: 'done', id: msg.id, blob: await out.toBlob('image/png') });
    }
  } catch (e) {
    post({ type: 'error', id: 'id' in msg ? msg.id : -1, message: e instanceof Error ? e.message : String(e) });
  }
};
