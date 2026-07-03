import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  timeout: 15000,
});

// ── Visitor ──
export const createVisitor = (name, purpose) =>
  api.post('/visitors', { name, purpose });
export const getVisitors = () => api.get('/visitors');
export const getVisitorStats = () => api.get('/visitors/stats');

// ── Orders ──
export const createOrder = () => api.post('/orders');
export const getOrders = () => api.get('/orders');
export const createBulkOrders = (count = 1000) =>
  api.post(`/orders/bulk?count=${count}`);

// ── Products (Cache) ──
export const getProductsFromDb = () => api.get('/products/db');
export const getProductsCached = () => api.get('/products');
export const clearProductCache = () => api.delete('/products/cache');
export const getCacheInfo = () => api.get('/products/cache/info');

// ── K8s ──
export const getNodes = () => api.get('/infra/nodes');
export const getPods = (namespace) =>
  api.get('/infra/pods', { params: namespace ? { namespace } : {} });
export const getHpa = () => api.get('/infra/hpa');
export const deletePod = (namespace, podName) =>
  api.post('/infra/pods/delete', { namespace, podName });
export const startLoad = () => api.post('/infra/load/start');
export const stopLoad = () => api.post('/infra/load/stop');
export const getLoadStatus = () => api.get('/infra/load/status');
export const getDeployments = () => api.get('/infra/deployments');
export const getEvents = (limit = 20) =>
  api.get('/infra/events', { params: { limit } });
export const getPodMetrics = () => api.get('/infra/metrics');

// ── System ──
export const getWhoami = () => api.get('/whoami');

// ── Probe Test ──
export const setLivenessFail = () => api.post('/test/probe/liveness/fail');
export const setLivenessPass = () => api.post('/test/probe/liveness/pass');
export const setReadinessFail = () => api.post('/test/probe/readiness/fail');
export const setReadinessPass = () => api.post('/test/probe/readiness/pass');
export const getProbeStatus = () => api.get('/test/probe/status');

// ── CI/CD ──
export const getJenkinsStatus = () => api.get('/pipeline/jenkins');
export const triggerJenkins = () => api.post('/pipeline/jenkins/trigger');
export const getArgoCDStatus = () => api.get('/pipeline/argocd');
export const triggerArgoCD = () => api.post('/pipeline/argocd/sync');
