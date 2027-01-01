/**
 * On-device background removal using `onnxruntime-web` (MIT) and `u2netp.onnx`
 * (Apache-2.0, ~4.57 MB, self-hosted at `/models/u2netp.onnx`).
 *
 * - Downloads the model and WASM runtime ONLY on first click of "Smart".
 * - Caches the model in the browser Cache API (`sketora-models-v1`) so future
 *   uses work offline without re-downloading.
 * - Uses single-threaded WASM (`numThreads = 1`) so free static hosting needs
 *   no COOP/COEP headers.
 */
const MODEL_CACHE_NAME = 'sketora-models-v1';
const MODEL_INPUT_SIZE = 320;

export interface SmartProgress {
  stage: 'downloading' | 'loading' | 'running';
  percent: number;
  label: string;
}

async function fetchModelBytesWithProgress(
  modelUrl: string,
  onProgress: (p: SmartProgress) => void,
): Promise<Uint8Array> {
  // 1. Check Cache API first so repeat uses work offline instantaneously
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MODEL_CACHE_NAME);
      const cached = await cache.match(modelUrl);
      if (cached) {
        onProgress({ stage: 'loading', percent: 100, label: 'Loading saved model…' });
        return new Uint8Array(await cached.arrayBuffer());
      }
    } catch {
      // Cache unavailable in restricted contexts — fall through to fetch
    }
  }

  onProgress({ stage: 'downloading', percent: 0, label: 'Downloading smart model (4.6 MB)…' });
  const res = await fetch(modelUrl);
  if (!res.ok) {
    throw new Error('Could not download the smart background removal model. Check your connection.');
  }

  const total = Number(res.headers.get('content-length') ?? 0) || 4_574_861;
  let bytes: Uint8Array;

  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.length;
        const pct = Math.min(99, Math.round((received / total) * 100));
        onProgress({
          stage: 'downloading',
          percent: pct,
          label: `Downloading smart model… ${pct}%`,
        });
      }
    }
    bytes = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      bytes.set(c, offset);
      offset += c.length;
    }
  } else {
    bytes = new Uint8Array(await res.arrayBuffer());
  }

  // Save in Cache API for future offline use
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MODEL_CACHE_NAME);
      const copy = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(copy).set(bytes);
      await cache.put(
        modelUrl,
        new Response(copy, {
          headers: { 'Content-Type': 'application/octet-stream' },
        }),
      );
    } catch {
      // Ignore quota errors
    }
  }

  onProgress({ stage: 'loading', percent: 100, label: 'Starting smart model on this device…' });
  return bytes;
}

/**
 * Computes a grayscale foreground alpha mask (`0..255` at `targetWidth × targetHeight`)
 * using `u2netp.onnx`. All inference runs strictly inside the teacher's browser.
 */
export async function runSmartBgMask(
  sourceCanvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  onProgress: (p: SmartProgress) => void,
): Promise<Uint8Array> {
  const base = import.meta.env.BASE_URL;
  const modelUrl = `${base}models/u2netp.onnx`;
  const modelBytes = await fetchModelBytesWithProgress(modelUrl, onProgress);

  const ort = await import('onnxruntime-web/wasm');
  ort.env.wasm.numThreads = 1;

  onProgress({ stage: 'running', percent: 100, label: 'Finding the main subject…' });

  const session = await ort.InferenceSession.create(modelBytes, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'basic',
  });

  try {
    // Resize image to 320×320 RGB and normalize with ImageNet mean/std (U-2-Net standard)
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = MODEL_INPUT_SIZE;
    smallCanvas.height = MODEL_INPUT_SIZE;
    const sctx = smallCanvas.getContext('2d');
    if (!sctx) throw new Error('Could not prepare image for smart removal.');
    sctx.drawImage(sourceCanvas, 0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
    const imgData = sctx.getImageData(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE).data;

    const plane = MODEL_INPUT_SIZE * MODEL_INPUT_SIZE;
    const input = new Float32Array(3 * plane);
    const mean = [0.485, 0.456, 0.406];
    const std = [0.229, 0.224, 0.225];
    for (let i = 0; i < plane; i += 1) {
      const p = i * 4;
      input[i] = ((imgData[p] ?? 0) / 255 - (mean[0] ?? 0.485)) / (std[0] ?? 0.229);
      input[plane + i] = ((imgData[p + 1] ?? 0) / 255 - (mean[1] ?? 0.456)) / (std[1] ?? 0.224);
      input[plane * 2 + i] = ((imgData[p + 2] ?? 0) / 255 - (mean[2] ?? 0.406)) / (std[2] ?? 0.225);
    }

    const inputName = session.inputNames[0];
    if (!inputName) throw new Error('Smart model input could not be read.');
    const tensor = new ort.Tensor('float32', input, [1, 3, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE]);
    const outputs = await session.run({ [inputName]: tensor });
    const outputName = session.outputNames[0];
    const outTensor = outputName ? outputs[outputName] : undefined;
    if (!outTensor) throw new Error('Smart model returned no output.');

    const raw = outTensor.data as Float32Array;
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < plane; i += 1) {
      const v = raw[i] ?? 0;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const span = Math.max(1e-6, max - min);

    // Draw 320×320 mask onto a canvas and bilinearly upscale to targetWidth × targetHeight
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = MODEL_INPUT_SIZE;
    maskCanvas.height = MODEL_INPUT_SIZE;
    const mctx = maskCanvas.getContext('2d');
    if (!mctx) throw new Error('Could not build output mask.');
    const mData = mctx.createImageData(MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
    for (let i = 0; i < plane; i += 1) {
      const a = Math.round((((raw[i] ?? 0) - min) / span) * 255);
      const p = i * 4;
      mData.data[p] = a;
      mData.data[p + 1] = a;
      mData.data[p + 2] = a;
      mData.data[p + 3] = 255;
    }
    mctx.putImageData(mData, 0, 0);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = targetWidth;
    outCanvas.height = targetHeight;
    const octx = outCanvas.getContext('2d');
    if (!octx) throw new Error('Could not upscale output mask.');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(maskCanvas, 0, 0, targetWidth, targetHeight);
    const upData = octx.getImageData(0, 0, targetWidth, targetHeight).data;

    const finalMask = new Uint8Array(targetWidth * targetHeight);
    for (let i = 0; i < finalMask.length; i += 1) {
      finalMask[i] = upData[i * 4] ?? 255;
    }
    return finalMask;
  } finally {
    await session.release();
  }
}
