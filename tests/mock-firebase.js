// Same-origin tabs share the fixture. No transport, rules, latency or retries.
const user = {uid: sessionStorage.uid ||= crypto.randomUUID()};
export const initializeApp = () => ({}), getAuth = () => ({currentUser:user});
export const browserLocalPersistence = {}, setPersistence = async () => {};
export const signInAnonymously = async () => ({user});
export function onAuthStateChanged(auth, callback) {
  queueMicrotask(() => callback(user));
  return () => {};
}
export const getDatabase = () => ({}), ref = (_, path) => path;
export const serverTimestamp = () => Date.now();
export const push = () => ({key: crypto.randomUUID()});

const read = () => JSON.parse(localStorage.fixture || '{".info":{"serverTimeOffset":0}}');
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
