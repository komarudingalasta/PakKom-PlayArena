// Same-origin tabs share the fixture. No transport, rules, latency or retries.
export const initializeApp = (_, name) => ({name});
export const getAuth = app => ({app});
export const browserLocalPersistence = {}, inMemoryPersistence = {};
export async function setPersistence(auth, persistence) {
  const isolated = auth.app.name && persistence === inMemoryPersistence;
  auth.currentUser = {uid: isolated ? crypto.randomUUID() : (sessionStorage.uid ||= crypto.randomUUID())};
  window.authUid = auth.currentUser.uid;
}
export const signInAnonymously = async auth => ({user:auth.currentUser});
export function onAuthStateChanged(auth, callback) {
  queueMicrotask(() => callback(auth.currentUser));
  return () => {};
}
export const getDatabase = () => ({}), ref = (_, path) => path;
export const serverTimestamp = () => Date.now();
export const push = () => ({key: crypto.randomUUID()});

const read = () => JSON.parse(localStorage.fixture || '{".info":{"serverTimeOffset":0,"connected":true}}');
function snapshot(path) {
  const value = path.split('/').reduce((node, key) => node?.[key], read()) ?? null;
  return {val: () => value, exists: () => value !== null};
}
export const get = async path => snapshot(path);
window.subscriptions = new Map();
export function onValue(path, callback) {
  let previous;
  const notify = () => {
    const data = snapshot(path);
    const next = JSON.stringify(data.val());
    if (previous === next) return;
    previous = next;
    callback(data);
  };
  subscriptions.set(notify, path);
  queueMicrotask(() => subscriptions.has(notify) && notify());
  return () => subscriptions.delete(notify);
}
function publish() {
  for (const notify of subscriptions.keys()) notify();
}
addEventListener('storage', event => {
  if (event.key === 'fixture') publish();
});
function write(entries) {
  const root = read();
  for (const [path, value] of entries) {
    const keys = path.split('/');
    const last = keys.pop();
    const parent = keys.reduce((node, key) => node[key] ??= {}, root);
    if (value === null) delete parent[last];
    else parent[last] = value;
  }
  localStorage.fixture = JSON.stringify(root);
  publish();
}
export const set = async (path, value) => write([[path, value]]);
export const update = async (path, patch) =>
  write(Object.entries(patch).map(([key, value]) => [path + '/' + key, value]));
export async function runTransaction(path, transition) {
  const value = transition(snapshot(path).val());
  if (value !== undefined) write([[path, value]]);
  return {committed: value !== undefined, snapshot: snapshot(path)};
}
