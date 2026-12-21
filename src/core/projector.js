import {get, ref, set} from "https://www.gstatic.com/firebasejs/12.3.0/firebase-database.js";
import {validCode} from "./room.js";

export const isDisplay = new URLSearchParams(location.search).has("display");
const displays = new Set();
const managed=new WeakSet();
const request = "quizbuzz:display-request";
const response = "quizbuzz:display-response";
const validUid = uid => typeof uid === "string" && /^[\w-]{1,128}$/.test(uid);
const {origin, pathname} = location;

export function closeProjectors() {
  if(resume)removeEventListener("message",resume);
  for (const close of displays) close();
}

export function openProjector(db, room) {
  if (isDisplay || !validCode(room)) return false;
  const path = pathname + "?display=" + room;
  const popup = window.open(path, "_blank");
  if (!popup) return false;

  const token=crypto.randomUUID();
  try{sessionStorage.setItem("arena-popup:"+token,room);popup.name=token}catch{}
  return managePopup(db,room,popup,token);
}

// Keep the window binding across host reloads without sharing an auth token.
let resume;
export function resumeProjectors(db,room){
  if(resume)removeEventListener("message",resume);
  const known=new WeakSet();
  resume=event=>{
    const popup=event.source;
    if(event.origin!==origin||!popup||managed.has(popup)||known.has(popup)||popup===window||
       event.data?.type!==request||event.data.room!==room)return;
    try{
      const token=popup.name;
      if(popup.opener!==window||!token||sessionStorage.getItem("arena-popup:"+token)!==room)return;
      known.add(popup);
      managePopup(db,room,popup,token,event);
    }catch{}
  };
  addEventListener("message",resume);
}
function managePopup(db,room,popup,token,firstEvent){
  const path=pathname+"?display="+room;
  managed.add(popup);
  let granted, stopped = false, generation = 0;
  try{granted=sessionStorage.getItem("arena-viewer:"+token)}catch{}
  let queue = Promise.resolve();
  const openedAt = Date.now();
  const viewer = uid => ref(db, "viewers/" + room + "/" + uid);
  const revoke = uid => set(viewer(uid), null).catch(() => console.warn("Gagal mencabut akses proyektor."));
  function close() {
    if (stopped) return;
    stopped = true;
    generation++;
    clearInterval(timer);
    removeEventListener("message", receive);
    displays.delete(close);
    try{sessionStorage.removeItem("arena-popup:"+token);sessionStorage.removeItem("arena-viewer:"+token)}catch{}
    if (granted) revoke(granted);
  }

  function matchesPopup() {
    try {
      return !stopped && !popup.closed && popup.location.href === origin + path;
    } catch {
      return false;
    }
  }

  // A reload creates a new anonymous identity. Retain the opener to authenticate
  // that window again, but never pass the host's credentials to the display.
  function receive(event) {
    const msg = event.data;
    if (event.origin !== origin || event.source !== popup || !matchesPopup() ||
        msg?.type !== request || msg.room !== room || !validUid(msg.uid)) return;
    const uid = msg.uid;
    const attempt = ++generation;
    queue = queue.then(async () => {
    if (attempt !== generation || !matchesPopup()) return;
    let ok = false;
    try {
      await set(viewer(uid), true);
      if (!matchesPopup() || attempt !== generation) {
        if (stopped || uid !== granted) await revoke(uid);
        return;
      }
      if (granted && granted !== uid) revoke(granted);
      granted = uid;
      try{sessionStorage.setItem("arena-viewer:"+token,uid)}catch{}
      ok = true;
    } catch {
      // A denied write must never start a display listener.
    }
    if (attempt === generation && matchesPopup()) popup.postMessage({type:response, room, uid, ok}, origin);
    }).catch(() => console.warn("Gagal memproses akses proyektor."));
  }
  const timer = setInterval(() => { if (popup.closed || (Date.now() - openedAt > 15000 && !matchesPopup())) close(); }, 2000);
  displays.add(close);
  addEventListener("message", receive);
  if(firstEvent)receive(firstEvent);
  return true;
}

export async function requestDisplay(db, room, uid) {
  const host = window.opener;
  if (!isDisplay || !host || host.closed || !validCode(room) || !validUid(uid) ||
      location.search !== "?display=" + room) return false;
  const approved = await new Promise(resolve => {
    function finish(ok) {
      clearTimeout(timer);
      removeEventListener("message", receive);
      resolve(ok);
    }
    function receive(event) {
      const msg = event.data;
      if (event.source === host && event.origin === origin &&
          msg?.type === response && msg.room === room && msg.uid === uid)
        finish(msg.ok === true);
    }
    const timer = setTimeout(() => finish(false), 15000);
    addEventListener("message", receive);
    host.postMessage({type:request, room, uid}, origin);
  });
  if (!approved) return false;
  try {
    const grant = await get(ref(db, "viewers/" + room + "/" + uid));
    return grant.val() === true;
  } catch {
    return false;
  }
}
