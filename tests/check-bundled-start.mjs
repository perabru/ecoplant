import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../dist/app.js', import.meta.url), 'utf8');
const methodSource = source.slice(source.indexOf('function selectedScanMethod('), source.indexOf('function scanModelURL('));
const warmupSource = source.slice(source.indexOf('function scanSubmitLabel('), source.indexOf('function draftKey('));
const modelInfo = { labels: Array.from({ length: 10 }, (_, i) => `Class ${i}`) };
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
function context() {
  const requests = [], label = { textContent: '' }, retry = { hidden: true }, button = { innerHTML: '' };
  const form = { elements: { method: { value: 'ecoplant' } }, querySelectorAll: () => [], querySelector: () => null };
  const nodes = new Map([['#scan-form', form], ['#bundled-model-status', label], ['#scan-submit', button]]);
  const c = {
    state: { user: { uid: 'user-a' }, scanMethod: '' },
    MODEL_CONFIG: { bundledModelAvailable: true }, BUNDLED_MODEL_URL: './my_model/',
    bundledWarmupController: null, bundledWarmupStatus: 'idle', bundledWarmupMessage: 'Preparando o modelo integrado…',
    AbortController, route: 'scan', routePath: () => c.route, pendingForms: new Set(), icon: () => '',
    $: selector => nodes.get(selector) || null,
    document: { querySelector: () => retry },
    render() { c.syncScanForm(); },
    loadPlantModel(url, progress, options) {
      const request = { ...deferred(), url, progress, signal: options.signal };
      requests.push(request); return request.promise;
    }
  };
  vm.createContext(c); vm.runInContext(methodSource + '\n' + warmupSource, c);
  return { c, requests, label, retry, button, form, nodes };
}

// The real classifier's useful explanation must not be replaced by a generic
// connection error, while unexpected internal errors keep a bounded fallback.
{
  const { c, requests, label } = context();
  const expected = 'Os arquivos do modelo EcoPlant não correspondem a esta versão. Atualize o aplicativo e tente novamente.';
  const pending = c.prepareBundledModel();
  requests[0].reject(Object.assign(new Error(expected), { code: 'classifier/model-integrity' }));
  await pending; assert.equal(label.textContent, expected);
  c.render(); c.render(); assert.equal(requests.length, 1, 'Rendering the actionable error must not loop downloads.');
}

// A failed first preparation can recover automatically when the user revisits
// analysis, instead of carrying the prior error forever in the same tab.
{
  const { c, requests, label } = context();
  const first = c.prepareBundledModel(); requests[0].reject(new Error('Transient failure')); await first;
  c.route = 'history'; c.stopBundledPreparation(); await c.prepareBundledModel();
  assert.equal(c.bundledWarmupStatus, 'idle'); assert.equal(requests.length, 1);
  c.route = 'scan'; const second = c.prepareBundledModel();
  assert.equal(requests.length, 2); requests[1].resolve(modelInfo); await second;
  assert.equal(c.bundledWarmupStatus, 'ready'); assert.match(label.textContent, /10 classes/);
}

// Reconnection retries once; the subsequent render must share that request.
// A further failed attempt still waits for a new event or intentional retry.
{
  const { c, requests } = context();
  const first = c.prepareBundledModel();
  requests[0].reject(Object.assign(new Error('Conecte-se à internet uma vez para preparar o modelo EcoPlant neste aparelho.'), { code: 'classifier/model-offline' }));
  await first;
  c.handleConnectivityChange(false); assert.equal(requests.length, 1);
  c.handleConnectivityChange(true); assert.equal(requests.length, 2);
  c.render(); c.handleConnectivityChange(true); assert.equal(requests.length, 2);
  requests[1].reject(new Error('Still unavailable')); await new Promise(resolve => setImmediate(resolve));
  assert.equal(c.bundledWarmupStatus, 'error');
  c.render(); c.render(); assert.equal(requests.length, 2);
  c.handleConnectivityChange(false); c.handleConnectivityChange(true); assert.equal(requests.length, 3);
  requests[2].resolve(modelInfo); await new Promise(resolve => setImmediate(resolve));
  assert.equal(c.bundledWarmupStatus, 'ready');
}

// Coming online never replaces an explicitly chosen model or starts analysis
// for an unauthenticated/absent screen.
for (const alternative of ['plant-ai', 'teachable-machine', 'guided', 'signed-out', 'different-page']) {
  const { c, requests, form } = context();
  const first = c.prepareBundledModel(); requests[0].reject(new Error('Previous failure')); await first;
  if (alternative === 'signed-out') c.state.user = null;
  else if (alternative === 'different-page') c.route = 'history';
  else { c.state.scanMethod = alternative; form.elements.method.value = alternative; }
  c.handleConnectivityChange(true); assert.equal(requests.length, 1, alternative);
  if (!['signed-out', 'different-page'].includes(alternative)) assert.equal(c.selectedScanMethod(), alternative);
}
for (const unavailable of ['signed-out', 'different-page', 'different-method', 'no-bundle']) {
  const { c, requests } = context();
  if (unavailable === 'signed-out') c.state.user = null;
  if (unavailable === 'different-page') c.route = 'history';
  if (unavailable === 'different-method') c.state.scanMethod = 'plant-ai';
  if (unavailable === 'no-bundle') c.MODEL_CONFIG.bundledModelAvailable = false;
  await c.prepareBundledModel();
  assert.equal(requests.length, 0, `${unavailable}: do not load an unselected model.`);
}

// Rendering/synchronizing the form prepares the integrated model without user configuration.
{
  const { c, requests, label, retry, button } = context();
  c.syncScanForm(); assert.equal(requests.length, 1);
  assert.equal(requests[0].url, './my_model/'); assert.equal(requests[0].signal.aborted, false);
  assert.equal(button.innerHTML, 'Analisar com o modelo integrado');
  c.syncScanForm(); await c.prepareBundledModel(); await c.prepareBundledModel({ retry: true });
  assert.equal(requests.length, 1, 'Repeated renders and clicks share one pending warmup.');
  requests[0].progress('Baixando os pesos…'); assert.equal(label.textContent, 'Baixando os pesos…');
  requests[0].resolve(modelInfo);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(c.bundledWarmupStatus, 'ready'); assert.match(label.textContent, /Modelo pronto · 10 classes/);
  assert.equal(retry.hidden, true); assert.equal(c.bundledWarmupController, null);
  c.syncScanForm(); await c.prepareBundledModel(); assert.equal(requests.length, 1, 'A ready model is reused.');
}

// Network failures expose an intentional retry, rather than retrying on every render.
{
  const { c, requests, label, retry } = context();
  const first = c.prepareBundledModel(); requests[0].reject(new Error('Network unavailable')); await first;
  assert.equal(c.bundledWarmupStatus, 'error'); assert.match(label.textContent, /Confira a conexão/);
  assert.equal(retry.hidden, false);
  c.syncScanForm(); await c.prepareBundledModel(); assert.equal(requests.length, 1);
  const second = c.prepareBundledModel({ retry: true });
  assert.equal(requests.length, 2); assert.equal(retry.hidden, true);
  requests[1].resolve(modelInfo); await second;
  assert.equal(c.bundledWarmupStatus, 'ready'); assert.equal(retry.hidden, true);
}

// A stopped request can settle after navigation, re-entry, or switching accounts.
// Its progress and finalizer must not overwrite the newer operation's status.
for (const change of ['navigation', 'account']) {
  for (const oldOutcome of ['resolve', 'reject']) {
    const { c, requests, label } = context();
    const first = c.prepareBundledModel();
    c.stopBundledPreparation(); assert.equal(requests[0].signal.aborted, true);
    if (change === 'navigation') {
      c.route = 'history'; await c.prepareBundledModel(); assert.equal(requests.length, 1); c.route = 'scan';
    } else c.state.user = { uid: 'user-b' };
    const second = c.prepareBundledModel(); assert.equal(requests.length, 2);
    requests[1].progress('Progresso da operação atual');
    requests[0].progress('Progresso obsoleto');
    if (oldOutcome === 'resolve') requests[0].resolve({ labels: ['Old A', 'Old B'] });
    else requests[0].reject(new Error('Obsolete request failed'));
    await first;
    assert.equal(label.textContent, 'Progresso da operação atual');
    assert.equal(c.bundledWarmupStatus, 'loading'); assert.equal(requests[1].signal.aborted, false);
    requests[1].resolve(modelInfo); await second;
    assert.match(label.textContent, /10 classes/); assert.equal(c.bundledWarmupStatus, 'ready');
  }
}

// Selecting another analysis cancels preparation but never changes that explicit choice.
{
  const { c, requests, form, label } = context();
  const pending = c.prepareBundledModel();
  c.state.scanMethod = 'plant-ai'; form.elements.method.value = 'plant-ai'; c.syncScanForm();
  assert.equal(requests[0].signal.aborted, true); assert.equal(c.bundledWarmupStatus, 'idle');
  const previous = label.textContent;
  requests[0].progress('Late update'); requests[0].resolve(modelInfo); await pending;
  assert.equal(label.textContent, previous); assert.equal(c.selectedScanMethod(), 'plant-ai');
  await c.prepareBundledModel({ retry: true }); assert.equal(requests.length, 1);
  c.state.scanMethod = 'ecoplant'; form.elements.method.value = 'ecoplant';
  const next = c.prepareBundledModel(); requests[1].resolve(modelInfo); await next;
  assert.equal(c.bundledWarmupStatus, 'ready');
}

// Status refresh is safe when the scan view has already been removed.
{
  const { c, requests, nodes } = context();
  const pending = c.prepareBundledModel(); c.stopBundledPreparation(); nodes.clear();
  c.document.querySelector = () => null;
  requests[0].reject(new Error('Cancelled fetch')); await pending;
  c.updateBundledStatus(); assert.equal(c.bundledWarmupStatus, 'idle');
}
console.log('PASS bundled preparation, actionable errors, bounded reconnect/return retries, cancellation and session isolation');
