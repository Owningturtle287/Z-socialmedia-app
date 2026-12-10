const moduleUrl = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';


const workerCode = `
  self.addEventListener('message', async event => {
    const { data } = event;
    if (data?.kind !== 'load-z-engine') return;
    try {
      const { WebWorkerMLCEngineHandler } = await import(data.moduleUrl);
      const handler = new WebWorkerMLCEngineHandler();
      self.onmessage = engineEvent => handler.onmessage(engineEvent);
      self.postMessage({ kind: 'z-engine-ready' });
    } catch {
      self.postMessage({ kind: 'z-engine-error' });
    }
  });
`;

let enginePromise;
let worker;
let engine;

export async function loadDeviceModel(progress) {
  if (!navigator.gpu) throw new Error('This browser or device does not support WebGPU.');
  if (!enginePromise) enginePromise = initialize(progress).catch(error => {
    worker?.terminate();
    worker = undefined;
    engine = undefined;
    enginePromise = undefined;
    throw error;
  });
  return enginePromise;
}

async function initialize(progress) {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('This device does not have an available WebGPU adapter.');
  const precision = adapter.features.has('shader-f16') ? 'f16' : 'f32';
  const modelId = 'Qwen2.5-3B-Instruct-q4' + precision + '_1-MLC';
  const { CreateWebWorkerMLCEngine, prebuiltAppConfig } = await import(moduleUrl);
  const entry = prebuiltAppConfig.model_list.find(record => record.model_id === modelId);
  if (!entry) throw new Error('The on-device model is unavailable.');
  const url = URL.createObjectURL(new Blob([workerCode], { type: 'text/javascript' }));
  try {
    worker = new Worker(url, { type: 'module' });
  } finally {
    URL.revokeObjectURL(url);
  }
  const activeWorker = worker;
  await new Promise((resolve, reject) => {
    const startup = setTimeout(() => reject(new Error('The model worker timed out.')), 20000);
    activeWorker.addEventListener('error', () => {
      clearTimeout(startup);
      reject(new Error('The model worker could not start.'));
    }, { once: true });
    activeWorker.addEventListener('message', event => {
      if (event.data?.kind === 'z-engine-ready') {
        clearTimeout(startup);
        resolve();
      } else if (event.data?.kind === 'z-engine-error') {
        clearTimeout(startup);
        reject(new Error('The model runtime could not be downloaded.'));
      }
    });
    activeWorker.postMessage({ kind: 'load-z-engine', moduleUrl });
  });
  engine = await CreateWebWorkerMLCEngine(activeWorker, modelId, {
    appConfig: {
      ...prebuiltAppConfig,
      model_list: [{ ...entry, overrides: { ...entry.overrides, context_window_size: 2048 } }],
    },
    initProgressCallback: report => progress(Math.min(99, Math.round(report.progress * 100))),
  });
  return engine;
}

export async function runDeviceModel(prompt) {
  if (!engine) throw new Error('The on-device model is still loading.');
  const completion = await engine.chat.completions.create({
    messages: prompt,
    max_tokens: 180,
    temperature: 0.73,
    response_format: { type: 'json_object' },
  });
  return completion.choices[0]?.message?.content ?? '';
}
