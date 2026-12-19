import { initializeApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";
import { getDatabase, ref, get, set, update, push, onValue, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";
import {loadGame} from "./src/core/registry.js";
import {indexedJoin} from "./src/core/config.js";
import {reserveTeam,readSession,validCode,addTeam,secondsLeft,openBell} from "./src/core/room.js";
import {beep,stopAudioQueue,announceWinner,announceFeedback,announceRebuzz,announceOpen,announceCancel} from "./src/core/audio.js";

let engine, offset=0, rebuzzTimer;
const now=()=>Date.now()+offset;
const transaction=(path,change)=>runTransaction(ref(db,path),change,{applyLocally:false});
function disconnectRoom(){
  unsub?.();
  unsub=null;
  clearTimeout(countTimer);
  clearTimeout(rebuzzTimer);
  stopAudioQueue();
}
function syncClock(){
  clearTimeout(countTimer);
  const b=roomData?.buzzer;
  if(!b?.countdown || !Number.isFinite(b.startedAt) || roomData.status==="finished")return;
  const remaining=secondsLeft(b.startedAt,now());
  if(!remaining && role==="host"){
    transaction(`rooms/${room}/buzzer`,current=>openBell(current,b.startedAt,serverTimestamp()))
      .catch(()=>toast("Gagal membuka bel. Muat ulang untuk mencoba lagi."));
    return;
  }
  b.countdown=Math.max(1,remaining);
  if(remaining) countTimer=setTimeout(()=>{
    syncClock();
    render();
  },Math.max(20,b.startedAt+(4-remaining)*1000-now()));
}
const $=s=>document.querySelector(s), appEl=$("#app");
const configured=!Object.values(firebaseConfig).some(v=>String(v).includes("PASTE_"));
let fb,auth,db,user=null,role=null,room=null,teamId=null,teamName="",soundId=1,roomData=null,unsub=null,countTimer=null;
let mediaDataUrl=null, selectedAvatar="🦁";
const DRAFT_KEY="pq_join_draft";
function saveDraft(){if(room)localStorage.setItem(DRAFT_KEY,JSON.stringify({room,teamName,soundId,selectedAvatar}))}
function loadDraft(){try{let d=JSON.parse(localStorage.getItem(DRAFT_KEY)||"null");if(d?.room===room){teamName=d.teamName||teamName;soundId=+d.soundId||soundId;selectedAvatar=d.selectedAvatar||selectedAvatar}}catch{}}
function clearDraft(){localStorage.removeItem(DRAFT_KEY)}
const AVATARS=[
  ["🦁","Singa"],["🐯","Harimau"],["🐆","Macan Tutul"],["🐱","Kucing"],["🐺","Serigala"],
  ["🦊","Rubah"],["🐼","Panda"],["🐻","Beruang"],["🐨","Koala"],["🦌","Rusa"],
  ["🐘","Gajah"],["🦏","Badak"],["🐴","Kuda"],["🐮","Sapi"],["🐃","Kerbau"],
  ["🐐","Kambing"],["🐑","Domba"],["🐰","Kelinci"],["🐿️","Tupai"],["🦔","Landak"],
  ["🦉","Burung Hantu"],["🦅","Elang"],["🐦","Burung"],["🦩","Flamingo"],["🦆","Bebek"],
  ["🦢","Angsa"],["🐔","Ayam"],["🐧","Penguin"],["🐢","Penyu"],["🐠","Ikan"]
];
const COLORS=["violet","cyan","amber","emerald","rose","blue"];
const SOUNDS=[
  [1,"Classic Bell","🔔"],[2,"Game Show","🎙️"],[3,"School Bell","🏫"],[4,"Ding Dong","🛎️"],[5,"Gong","🥁"],[6,"Bright Bell","✨"],[7,"Buzzer","⚡"],
  [8,"Arcade Coin","🪙"],[9,"Laser","🚀"],[10,"Robot","🤖"],[11,"Retro Jump","🕹️"],[12,"Power Up","🎮"],[13,"Digital Ping","📡"],[14,"Glitch","💾"],
  [15,"Boing","🫧"],[16,"Pop","🎈"],[17,"Squeak","🐤"],[18,"Whistle","📣"],[19,"Magic","🪄"],[20,"Bubble","🫧"],[21,"Spring","🌀"],
  [22,"Epic Hit","💥"],[23,"Drum Hit","🥁"],[24,"Bass Drop","🔊"],[25,"Trumpet","🎺"],[26,"Victory Ping","🏆"],[27,"Space Zap","🛸"],[28,"Crystal","💎"],
  [29,"QuizZap","⚡"],[30,"PakKom Pulse","PQ"]
];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
function newCode(){
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code="";
  while(code.length<6){
    for(const n of crypto.getRandomValues(new Uint8Array(6))){
      if(n<252)code+=alphabet[n%36];
    }
  }
  return code.slice(0,6);
}
const net=s=>$("#net").textContent=s;
let toastTimer=null;
function clearToast(){let x=$("#toast");if(!x)return;clearTimeout(toastTimer);x.classList.remove("show");x.textContent=""}
function toast(s){let x=$("#toast");clearTimeout(toastTimer);x.textContent=s;x.classList.add("show");toastTimer=setTimeout(()=>{x.classList.remove("show");x.textContent=""},2500)}
function askConfirm({title,message,confirmText="Ya, lanjutkan",cancelText="Batal",danger=false}={}){return new Promise(resolve=>{document.querySelector("#pqConfirm")?.remove();let el=document.createElement("div");el.id="pqConfirm";el.className="modal pq-confirm";el.innerHTML=`<section class="confirm-sheet"><button class="confirm-close" aria-label="Tutup">×</button><div class="confirm-symbol">↗</div><h2>${esc(title||"Konfirmasi")}</h2><p>${esc(message||"")}</p><div class="confirm-actions"><button class="secondary confirm-cancel">${esc(cancelText)}</button><button class="${danger?"bad":""} confirm-ok">${esc(confirmText)}</button></div></section>`;document.body.appendChild(el);let done=v=>{el.remove();resolve(v)};el.querySelector(".confirm-close").onclick=()=>done(false);el.querySelector(".confirm-cancel").onclick=()=>done(false);el.querySelector(".confirm-ok").onclick=()=>done(true);el.addEventListener("click",e=>{if(e.target===el)done(false)})})}
function teams(){return Object.entries(roomData?.teams||{}).map(([id,t])=>({...t,id})).sort((a,b)=>(b.score||0)-(a.score||0)||String(a.name).localeCompare(String(b.name)))}
function rounds(){return Object.entries(roomData?.rounds||{}).map(([id,r])=>({id,...r})).sort((a,b)=>a.number-b.number)}
function winner(){return teams().find(t=>t.id===roomData?.buzzer?.winnerTeamId)}
function myTeam(){return teams().find(t=>t.id===teamId)}
function storeSession(){if(room&&teamId)localStorage.setItem("pq_team",JSON.stringify({room,teamId,teamName}));}
function storeHostSession(){if(room)localStorage.setItem("pq_host",JSON.stringify({room}));}
function clearSession(){localStorage.removeItem("pq_team")}
function clearHostSession(){localStorage.removeItem("pq_host")}
function exitToHome(kind){disconnectRoom();if(kind==="host")clearHostSession();else clearSession();role=null;room=null;teamId=null;teamName="";roomData=null;history.replaceState({},"",location.pathname);home()}
async function init(){
 if(!configured){net("● PERLU FIREBASE");home();toast("Isi firebase-config.js terlebih dahulu.");return}
 try{fb=initializeApp(firebaseConfig);auth=getAuth(fb);db=getDatabase(fb);net("● AUTENTIKASI...");await setPersistence(auth,browserLocalPersistence);await signInAnonymously(auth);onAuthStateChanged(auth,u=>{user=u;if(u){net("● ONLINE");route()}})}catch(e){console.error(e);net("● ERROR");home();toast("Firebase belum tersambung: "+e.message)}
}
async function watchRoom(){
  disconnectRoom();
  const code=room;
  try{engine=await loadGame()}catch{home();toast("Modul gagal dimuat. Muat ulang halaman.");return}
  if(code!==room || unsub)return;
  let oldWinner=null,oldFeedbackAt=null,oldOpen=false;
  const stopClock=onValue(ref(db,".info/serverTimeOffset"),snap=>{
    offset=Number(snap.val())||0;
    if(roomData?.buzzer?.countdown)syncClock();
  });
  const stopRoom=onValue(ref(db,`rooms/${code}`),snap=>{
    const prevWinner=oldWinner,prevFeedback=oldFeedbackAt,prevOpen=oldOpen;
    roomData=snap.val();
    if(!roomData || (role==="player" && roomData.teams?.[teamId]?.ownerUid!==user.uid)
      || (role==="host" && roomData.hostUid!==user.uid)){
      exitToHome(role);
      toast("Room atau sesi sudah tidak tersedia.");
      return;
    }
    oldWinner=roomData.buzzer?.winnerTeamId||null;oldFeedbackAt=roomData.feedback?.at||null;oldOpen=roomData.buzzer?.open===true;if((role==="host"||role==="display")&&oldWinner&&oldWinner!==prevWinner){let t=roomData.teams?.[oldWinner];if(t)announceWinner(t)}if((role==="host"||role==="display")&&oldFeedbackAt&&oldFeedbackAt!==prevFeedback)announceFeedback(roomData.feedback);if((role==="host"||role==="display")&&oldOpen&&!prevOpen&&!oldWinner)announceOpen();
    syncClock();
    render();
  },()=>{disconnectRoom();home();toast("Tidak dapat membaca room.")});
  unsub=()=>{stopClock();stopRoom()};
}

async function route(){
  const p=new URLSearchParams(location.search);
  const display=p.get("display")?.toUpperCase(), join=p.get("room")?.toUpperCase();
  if(display){
    if(!validCode(display))return home();
    role="display";room=display;return watchRoom();
  }
  const s=readSession("pq_team"), h=readSession("pq_host");
  if(s && (!join || join===s.room)){
    room=s.room;teamId=s.teamId;teamName=s.teamName||"";role="player";
    return watchRoom();
  }
  if(join){home();room=join;role="player";return checkRoom(true)}
  if(h){room=h.room;role="host";return watchRoom()}
  home();
}
function home(){
  disconnectRoom(); clearToast(); role=null; room=null; teamId=null; roomData=null;
  appEl.innerHTML=`<main class="start-console">
    <section class="start-hero">
      <div class="start-copy">
        <h1>Mulai <span>QuizBuzz</span></h1>
        <p>Siapkan pertandingan<br>atau masuk sebagai peserta.</p>
      </div>
      <div class="hero-art" aria-hidden="true">
        <div class="trophy"><i class="handle left"></i><i class="handle right"></i><b></b></div>
        <div class="buzzer"><div class="buzz-top"></div><div class="buzz-ring"></div><div class="buzz-base"></div></div>
        <i class="spark s1"></i><i class="spark s2"></i><i class="spark s3"></i>
      </div>
    </section>
    <button id="make" class="host-cta">
      <span class="host-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 4h8v3a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5v1a4 4 0 0 0 4 4M16 6h3v1a4 4 0 0 1-4 4M12 11v4M9 19h6M10 15h4"/><path d="M19 15v6M16 18h6"/></svg></span>
      <span class="host-text"><b>Buat Kompetisi</b><small>Buat room sebagai host<br>dan kendalikan pertandingan.</small></span>
      <span class="cta-arrow">→</span>
    </button>
    <div class="room-divider"><span>Punya kode room?</span></div>
    <section class="quick-join">
      <label><span>Masukkan kode room</span><input id="homeCode" maxlength="6" inputmode="text" autocomplete="off" placeholder="123456" aria-label="Kode room"></label>
      <button id="homeJoin" class="join-inline">Masuk <span>→</span></button>
    </section>
    <section class="home-tagline"><span class="tag-bell" aria-hidden="true"><i></i></span><div><b>Bel cerdas cermat.</b><small>Siapa cepat, dia menjawab.</small></div></section>
  </main>`;
  $("#make").onclick=makePage;
  const goJoin=()=>{room=$("#homeCode").value.trim().toUpperCase();checkRoom(false)};
  $("#homeJoin").onclick=goJoin;
  $("#homeCode").onkeydown=e=>{if(e.key==="Enter")goJoin()};
}
function makePage(){if(!user)return toast("Menunggu Firebase...");appEl.innerHTML=`<div class="wrap create-competition"><section class="create-head"><button id="back" class="back-circle" aria-label="Kembali">←</button><div><b>PakKom QuizBuzz</b><small>BUAT ROOM BARU</small></div></section><section class="create-intro"><span>IDENTITAS PERTANDINGAN</span><h1>Siapkan kompetisimu.</h1><p>Berikan nama kompetisi sebelum tim bergabung.</p></section><section class="create-form"><label class="title-field">Nama Kompetisi <em>*</em><input id="ctitle" maxlength="50" placeholder="Contoh: Math Challenge 2026" autocomplete="off"></label><div class="competition-preview"><small>PREVIEW KOMPETISI</small><div class="preview-screen"><span>PAKKOM QUIZBUZZ</span><h2 id="titlePreview">NAMA KOMPETISI</h2><div><b id="roundPreview">Babak 1</b><i>SIAP</i></div></div></div><div class="create-grid"><label>Nama Babak<input id="rn" value="Babak 1" maxlength="30"></label><label>Maksimal Tim<input id="max" type="number" min="2" max="50" value="5"></label></div><label>Mode Pertandingan<select id="mode"><option value="classic">Klasik</option><option value="nominus">Tanpa Minus</option><option value="elimination">Eliminasi</option><option value="final">Final Round ×2</option></select></label><div class="score-setup"><label>Jawaban Benar<input id="yes" type="number" value="10"></label><label>Jawaban Salah<input id="no" type="number" value="5"></label></div><button id="go" class="create-room-btn"><span>BUAT ROOM</span><b>→</b></button><p class="create-note">Kode room dibuat otomatis dan siap dibagikan.</p></section></div>`;const sync=()=>{$("#titlePreview").textContent=$("#ctitle").value.trim().toUpperCase()||"NAMA KOMPETISI";$("#roundPreview").textContent=$("#rn").value.trim()||"Babak 1"};$("#ctitle").oninput=sync;$("#rn").oninput=sync;$("#go").onclick=createRoom;$("#back").onclick=home}
async function createRoom(){
  if(!user){ toast("Autentikasi belum siap. Tunggu sebentar lalu coba lagi."); net("● ONLINE"); return; }
  const btn=$("#go");
  const max=Math.max(2,Math.min(50,+$("#max").value||5));
  const yes=+$("#yes").value||10, no=+$("#no").value||5;
  const title=$("#ctitle").value.trim();
  if(!title){ toast("Nama kompetisi wajib diisi."); $("#ctitle").focus(); return; }
  const name=$("#rn").value.trim()||"Babak 1", mode=$("#mode").value||"classic";
  if(btn){btn.disabled=true;btn.textContent="Membuat room…"}
  net("● MEMBUAT ROOM...");
  try{
    for(let i=0;i<20;i++){
      const c=newCode(), round={number:1,name,correct:yes,wrong:no,mode};
      const result=await transaction(`rooms/${c}`,current=>current===null?{
        title, indexedJoin, hostUid:user.uid, createdAt:serverTimestamp(), maxTeams:max,
        locked:false, status:"lobby", round, rounds:{r1:round},
        buzzer:{open:false,countdown:0,question:0}
      }:undefined);
      if(!result.committed)continue;
      room=c; role="host"; storeHostSession(); net("● ONLINE"); watchRoom(); return;
    }
    throw new Error("Tidak berhasil mendapatkan kode room unik.");
  }catch(e){
    console.error("createRoom",e);
    net("● ONLINE");
    if(btn){btn.disabled=false;btn.textContent="Buat Room"}
    const msg=(e?.code==="PERMISSION_DENIED"||/permission/i.test(e?.message||""))
      ? "Akses ditolak Firebase. Hubungi administrator."
      : "Gagal membuat room: "+(e?.message||"koneksi bermasalah");
    toast(msg);
  }
}
function joinPage(){clearToast();appEl.innerHTML=`<div class="wrap narrow"><section class="card flow-card"><button id="back" class="icon-back" aria-label="Kembali">←</button><h2>Gabung Permainan</h2><p class="muted">Masukkan kode room dari guru.</p><label class="field-label">Kode Room<input id="code" class="room-input" maxlength="6" placeholder="8K4P2A" style="text-transform:uppercase"></label><button id="go" class="full primary-next">Lanjut →</button></section></div>`;$("#go").onclick=()=>{room=$("#code").value.trim().toUpperCase();checkRoom(false)};$("#back").onclick=home}
async function checkRoom(fromLink=false){if(!/^[A-Z0-9]{6}$/.test(room||"")){if(fromLink)return home();return toast("Kode harus 6 karakter.")}let s=await get(ref(db,`rooms/${room}`));if(!s.exists())return toast("Room tidak ditemukan.");roomData=s.val();if(roomData.locked)return toast("Room sedang dikunci host.");role="player";loadDraft();teamPage()}
function teamPage(){
 loadDraft(); clearToast();
 appEl.innerHTML=`<div class="wrap join-setup"><section class="card setup-card"><div class="setup-head"><button id="backJoin" class="icon-back inline-back" aria-label="Kembali">←</button><div><span class="eyebrow">ROOM ${room}</span><h2>Siapkan Tim</h2><p class="muted">Pilih nama, avatar hewan, dan suara bel timmu.</p></div></div><label class="field-label">Nama Tim<input id="name" maxlength="25" placeholder="Contoh: ALPHA" autocomplete="off" value="${esc(teamName)}"></label><h3 class="section-title">Pilih Avatar <span>30 karakter hewan</span></h3><div id="avatars" class="avatar-grid"></div><div class="sound-row"><div><h3 class="section-title">Suara Bel</h3><p class="muted small">30 pilihan suara · boleh sama dengan tim lain</p></div><div class="sound-actions"><button id="randomSound" class="secondary compact">Acak</button><button id="preview" class="secondary compact">▶ Preview</button></div></div><div id="sounds" class="soundgrid compact-sounds"></div><button id="go" class="full join-now">GABUNG PERMAINAN →</button></section></div>`;
 const nameEl=$("#name"); nameEl.oninput=()=>{teamName=nameEl.value;saveDraft();clearToast()};
 const ag=$("#avatars"); const drawAv=()=>{ag.innerHTML=AVATARS.map(([ico,name])=>`<button type="button" class="animal-avatar ${ico===selectedAvatar?"active":""}" data-avatar="${ico}" title="${name}"><span>${ico}</span><small>${name}</small></button>`).join("");ag.querySelectorAll(".animal-avatar").forEach(b=>b.onclick=()=>{selectedAvatar=b.dataset.avatar;saveDraft();drawAv()})}; drawAv();
 const sg=$("#sounds"); const draw=()=>{sg.innerHTML=SOUNDS.map(([id,name])=>`<button class="sound ${id===soundId?"active":""}" data-id="${id}"><span><b>${name}</b></span></button>`).join("");sg.querySelectorAll(".sound").forEach(b=>b.onclick=()=>{soundId=+b.dataset.id;saveDraft();draw();beep(soundId)})}; draw();
 $("#randomSound").onclick=()=>{soundId=SOUNDS[Math.floor(Math.random()*SOUNDS.length)][0];saveDraft();draw();beep(soundId)}; $("#preview").onclick=()=>beep(soundId); $("#go").onclick=()=>joinTeam(false); $("#backJoin").onclick=joinPage;
}
function resetMedia(){mediaDataUrl=null}
async function prepareMedia(){teamName=($("#name")?.value??teamName).trim();saveDraft();if(!teamName)return toast("Nama tim wajib diisi.");let snap=await get(ref(db,`rooms/${room}`));roomData=snap.val();if(!roomData)return toast("Room tidak ditemukan.");if(roomData.locked)return toast("Room sudah dikunci.");let ts=teams();if(ts.length>=roomData.maxTeams)return toast("Room sudah penuh.");if(ts.some(t=>t.name.toLowerCase()===teamName.toLowerCase()))return toast("Nama tim sudah dipakai.");mediaPage()}
function mediaPage(){loadDraft();clearToast();appEl.innerHTML=`<div class="wrap narrow"><section class="card media-card v5-media"><button id="backMedia" class="icon-back" aria-label="Kembali">←</button><div class="step-row"><h2>Foto Tim</h2><span class="optional-chip">Opsional</span></div><p class="muted">Foto akan menjadi identitas tim di lobby dan tampil saat tim paling cepat.</p><div class="avatar-stage"><div class="draft-avatar">${esc((teamName[0]||"T").toUpperCase())}</div><span class="camera-badge">◉</span></div><div class="media-actions photo-only"><label class="media-action"><span class="media-line-icon">◉</span><b>Ambil Selfie</b><small>Kamera depan</small><input id="photoFile" type="file" accept="image/*" capture="user" hidden></label><label class="media-action"><span class="media-line-icon">▧</span><b>Pilih Foto</b><small>Dari galeri</small><input id="galleryFile" type="file" accept="image/*" hidden></label></div><button id="skip" class="full primary-next">Gabung tanpa foto →</button></section></div>`;const pick=id=>{$(id).onchange=e=>handlePickedPhoto(e.target.files?.[0])};pick("#photoFile");pick("#galleryFile");$("#skip").onclick=()=>{resetMedia();joinTeam(false)};$("#backMedia").onclick=()=>{resetMedia();teamPage()}}
async function compressPhoto(file){
  if(!file?.type?.startsWith("image/")) throw new Error("File bukan foto.");
  if(file.size>15*1024*1024) throw new Error("Foto terlalu besar. Maksimal 15 MB sebelum diproses.");
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error("Foto tidak dapat dibaca pada perangkat ini."));im.src=url});
    const iw=img.naturalWidth||img.width, ih=img.naturalHeight||img.height, side=Math.min(iw,ih);
    const canvas=document.createElement("canvas"); canvas.width=200; canvas.height=200;
    const ctx=canvas.getContext("2d",{alpha:false}); ctx.drawImage(img,(iw-side)/2,(ih-side)/2,side,side,0,0,200,200);
    let quality=.68, format="image/webp", data=canvas.toDataURL(format,quality);
    if(!data.startsWith("data:image/webp")){format="image/jpeg";data=canvas.toDataURL(format,quality)}
    while(data.length>60000 && quality>.34){quality-=.08;data=canvas.toDataURL(format,quality)}
    if(data.length>70000) throw new Error("Foto masih terlalu besar setelah dikompres. Coba foto lain.");
    return data;
  } finally { URL.revokeObjectURL(url) }
}
async function handlePickedPhoto(file){if(!file)return;clearToast();try{toast("Menyiapkan foto...");mediaDataUrl=await compressPhoto(file);previewMedia();clearToast()}catch(e){console.error(e);toast(e.message||"Foto tidak dapat diproses.")}}
function previewMedia(){appEl.innerHTML=`<div class="wrap narrow"><section class="card media-card"><div class="step">PREVIEW FOTO</div><h2>${esc(teamName)}</h2><div class="media-preview"><img src="${mediaDataUrl}" alt="Foto tim"></div><div id="mediaState" class="upload-state success"><b>Foto siap ✓</b><span>Foto disimpan sementara bersama room. Tidak memakai Firebase Storage.</span></div><div class="buttons"><button id="useMedia">Gunakan Foto & Gabung</button><button id="redo" class="secondary">Pilih Ulang</button></div><button id="skip2" class="secondary full">Gabung tanpa foto</button></section></div>`;$("#useMedia").onclick=()=>joinTeam(true);$("#redo").onclick=()=>{resetMedia();mediaPage()};$("#skip2").onclick=()=>{resetMedia();joinTeam(false)}}
let joining=false;
async function joinTeam(){
  if(joining)return;
  loadDraft();
  teamName=teamName.trim();
  if(!teamName || teamName.length>30)return toast("Nama tim wajib diisi, maksimal 30 karakter.");
  joining=true;
  const code=room, uid=user.uid;
  try{
    const path=`rooms/${code}`;
    const snapshot=await get(ref(db,path));
    if(!snapshot.exists())return toast("Room tidak ditemukan.");
    const team={ownerUid:uid,name:teamName,score:0,soundId,avatar:selectedAvatar,
      color:COLORS[teams().length%COLORS.length],stats:{buzzes:0,correct:0,wrong:0},
      online:true,joinedAt:serverTimestamp()};
    const existing=Object.entries(snapshot.val().teams||{}).find(([,t])=>t.ownerUid===uid);
    if(existing){
      teamId=existing[0];teamName=existing[1].name;
      await update(ref(db,path+"/teams/"+teamId),{online:true});
      storeSession();return watchRoom();
    }
    const denied="Room penuh, terkunci, selesai, atau tim sudah terdaftar.";
    if(snapshot.val().indexedJoin){
      let data=snapshot.val();
      for(let attempt=0;attempt<4;attempt++){
        const patch=reserveTeam(data,team,Math.floor(Math.random()*data.maxTeams));
        if(!patch)return toast(denied);
        try{await update(ref(db,path),patch);break}
        catch(error){
          if(attempt===3 || !/permission/i.test(error.message))throw error;
          data=(await get(ref(db,path))).val();
          if(!data)return toast("Room tidak ditemukan.");
        }
      }
    }else{
      // Keep a live snapshot during the transaction. Never recreate a deleted room from get().
      const target=ref(db,path);
      let stop;
      try{
        await new Promise((resolve,reject)=>{stop=onValue(target,resolve,reject)});
        const result=await transaction(path,current=>addTeam(current,team));
        if(!result.committed)return toast(denied);
      }finally{stop?.()}
    }
    teamId=uid;resetMedia();clearDraft();storeSession();watchRoom();
  }catch(e){toast("Gagal bergabung: "+e.message)}
  finally{joining=false}
}
function teamMedia(t,animate=false){return `<span class="animal-face">${esc(t?.avatar||"🦁")}</span>`}
function board(big=false){let ts=teams();if(!ts.length)return `<div class="empty">Belum ada tim.</div>`;return `<div class="score-list">${ts.map((t,i)=>`<div class="score-row ${t.id===roomData.buzzer?.winnerTeamId?"winner":""}"><span class="rank">${i+1}</span><span class="avatar">${teamMedia(t)}</span><b>${esc(t.name)}</b><strong>${esc(t.score||0)}</strong></div>`).join("")}</div>`}
async function countdown(){
  const question=roomData.buzzer?.question||0, round=roomData.round.number;
  await transaction(`rooms/${room}`,data=>{
    if(!data || data.status==="finished" || data.hostUid!==user.uid ||
       data.round.number!==round || data.buzzer.question!==question ||
       data.buzzer.open || data.buzzer.countdown || data.buzzer.winnerTeamId)return;
    return {...data,feedback:null,buzzer:{open:false,countdown:3,
      startedAt:serverTimestamp(),question:question+1}};
  });
}
async function buzz(){
  const me=myTeam(), path=`rooms/${room}`, b=roomData.buzzer;
  if(!me || !b.open || me.ownerUid!==user.uid)return;
  const intent={teamId,uid:user.uid,question:b.question,openedAt:b.openedAt,now:now()};
  const result=await transaction(path+"/buzzer",current=>engine.claim(current,intent));
  if(!result.committed)return toast("Bel sudah diambil tim lain.");
  await update(ref(db,path+"/teams/"+me.id+"/stats"),{buzzes:(me.stats?.buzzes||0)+1});
}
async function judge(ok,rebuzz=false){
  const w=winner(),path=`rooms/${room}`;
  if(!w)return;
  const intent={uid:user.uid,teamId:w.id,question:roomData.buzzer.question,
    wonAt:roomData.buzzer.wonAt,historyKey:push(ref(db,path+"/history")).key,ok,rebuzz,now:now()};
  const result=await transaction(path,data=>engine.judgeRoom(data,intent));
  if(result.committed && rebuzz && !ok)rebuzzTimer=setTimeout(announceRebuzz,900);
}
async function cancelBuzz(){let w=winner();if(!w)return toast("Belum ada buzz yang bisa dibatalkan.");let hk=push(ref(db,`rooms/${room}/history`)).key;let patch={};patch[`history/${hk}`]={type:"cancel_buzz",teamId:w.id,teamName:w.name,round:roomData.round.number,question:roomData.buzzer.question,at:Date.now()};patch[`buzzer/winnerTeamId`]=null;patch[`buzzer/winnerUid`]=null;patch[`buzzer/wonAt`]=null;patch[`buzzer/open`]=true;await update(ref(db,`rooms/${room}`),patch);announceCancel();toast("Buzz dibatalkan. Bel dibuka kembali tanpa perubahan skor.")}
async function cancelQuestion(){let q=roomData.buzzer?.question||0;if(!q)return toast("Belum ada soal aktif.");let hk=push(ref(db,`rooms/${room}/history`)).key;let patch={};patch[`history/${hk}`]={type:"cancel_question",round:roomData.round.number,question:q,at:Date.now()};patch[`buzzer/open`]=false;patch[`buzzer/winnerTeamId`]=null;patch[`buzzer/winnerUid`]=null;patch[`buzzer/wonAt`]=null;patch[`buzzer/countdown`]=0;patch[`buzzer/blocked`]={};patch[`buzzer/cancelledQuestion`]=q;await update(ref(db,`rooms/${room}`),patch);toast(`Soal ${q} dibatalkan. Tidak ada skor yang berubah.`)}
async function undo(){
  const intent={uid:user.uid,historyKey:roomData.lastAction?.historyKey};
  const result=await transaction(`rooms/${room}`,data=>engine.undoRoom(data,intent));
  toast(result.committed?"Skor terakhir dibatalkan.":"Tidak ada skor yang bisa dibatalkan.");
}
async function toggleLock(){await update(ref(db,`rooms/${room}`),{locked:!roomData.locked})}
async function kick(id){if(!await askConfirm({title:"Keluarkan tim?",message:"Tim ini akan dikeluarkan dari room, tetapi riwayat pertandingan tetap tersimpan.",confirmText:"Keluarkan Tim",cancelText:"Tetap di Room",danger:true}))return;const team=roomData.teams?.[id];
  if(!team)return;
  const changes={["teams/"+id]:null};
  if(roomData.indexedJoin){
    changes["slots/"+team.slot]=null;
    changes["names/"+team.nameKey]=null;
  }
  await update(ref(db,`rooms/${room}`),changes)}
function nextRoundForm(){appEl.insertAdjacentHTML("beforeend",`<div class="modal" id="roundModal"><section class="card"><h2>Babak Berikutnya</h2><div class="grid"><label>Nama<input id="newrn" value="Babak ${esc(roomData.round.number+1)}"></label><label>Benar<input id="newyes" type="number" value="${esc(roomData.round.correct)}"></label><label>Salah<input id="newno" type="number" value="${esc(roomData.round.wrong)}"></label><label>Mode<select id="newmode"><option value="classic">Classic</option><option value="nominus">No Minus</option><option value="elimination">Elimination</option><option value="final">Final Round ×2</option></select></label></div><div class="buttons"><button id="start">Mulai Babak</button><button id="cancel" class="secondary">Batal</button></div></section></div>`);$("#cancel").onclick=()=>$("#roundModal")?.remove();$("#start").onclick=startRound}
async function startRound(){let n=roomData.round.number+1,name=$("#newrn").value.trim()||`Babak ${n}`,correct=+$("#newyes").value||0,wrong=+$("#newno").value||0,mode=$("#newmode").value||"classic";let patch={round:{number:n,name,correct,wrong,mode},buzzer:{open:false,winnerTeamId:null,countdown:0,question:0,blocked:{}}};patch[`rounds/r${n}`]={number:n,name,correct,wrong,mode};await update(ref(db,`rooms/${room}`),patch);$("#roundModal")?.remove()}
function qrUrl(){return `${location.origin}${location.pathname}?room=${room}`}
function hostHistory(){
 const items=Object.values(roomData.history||{}).filter(x=>x&&x.type==="judge"&&!x.undone).sort((a,b)=>(b.at||b.time||0)-(a.at||a.time||0)).slice(0,6);
 if(!items.length)return `<div class="v56-empty">Belum ada keputusan.</div>`;
 return items.map(x=>`<div class="v56-log"><span class="${x.ok?"ok":"no"}">${x.ok?"✓":"×"}</span><b>${esc(x.teamName||"Tim")}</b><small>${x.ok?"Benar":"Salah"}</small><strong>${(x.points||0)>0?"+":""}${esc(x.points||0)}</strong></div>`).join("");
}
function hostTeamGrid(){
 const ts=teams(); if(!ts.length)return `<div class="v56-empty">Menunggu tim bergabung…</div>`;
 return ts.map(t=>`<div class="v56-team">${teamMedia(t)}<div><b>${esc(t.name)}</b><small><i></i>${t.online===false?"Offline":"Siap"}</small></div><strong>${esc(t.score||0)}</strong></div>`).join("");
}
function hostRender(){
 let w=winner(),b=roomData.buzzer||{},ts=teams(),isLobby=(b.question||0)===0&&!b.open&&!b.countdown&&!w;
 if(roomData.status==="finished"){appEl.innerHTML=`<div class="wrap"><section class="card result-card">${podium()}<div class="buttons"><button id="homeEnd" class="danger-exit">Selesai & Keluar</button></div></section></div>`;$("#homeEnd").onclick=async()=>{if(await askConfirm({title:"Selesai dan keluar?",message:"Sesi pertandingan di perangkat ini akan ditutup.",confirmText:"Keluar",cancelText:"Tetap di Hasil",danger:true}))exitToHome("host")};return}
 if(isLobby){appEl.innerHTML=`<div class="competition-shell"><div class="competition-top"><div class="qb-logo">PakKom <span>QuizBuzz</span><small>${esc(roomData.title||"Kompetisi")}</small></div><div class="top-actions"><span class="connected">● Terhubung</span><button id="leaveHost" class="ghost-icon">Keluar</button></div></div><main class="lobby-layout"><section class="lobby-main"><div class="room-title"><span>Room</span><strong>${room}</strong></div><div class="join-url">Gabung dengan kode room atau scan QR</div><h3>${ts.length} tim sudah bergabung <small>Kapasitas: ${esc(roomData.maxTeams)} tim</small></h3><div class="team-cards">${ts.map((t,i)=>`<div class="team-card"><div class="animal-card">${teamMedia(t)}</div><b>${esc(t.name)}</b><button class="mini-kick" data-id="${esc(t.id)}" aria-label="Keluarkan tim">×</button></div>`).join("")||`<div class="empty-team">Menunggu tim bergabung…</div>`}</div><button id="startbuzz" class="big-start">▶ MULAI PERTANDINGAN</button><div class="lobby-tools"><button id="display" class="tool-btn">▣ Layar Proyektor</button><button id="lock" class="tool-btn">${roomData.locked?"Buka Room":"Kunci Room"}</button></div></section><aside class="qr-panel"><div id="qr" class="qr"></div><b>Scan untuk gabung</b><span>${room}</span></aside></main></div>`;loadQR();$("#display").onclick=()=>window.open(`${location.pathname}?display=${room}`,"_blank");$("#lock").onclick=toggleLock;$("#startbuzz").onclick=countdown;document.querySelectorAll(".mini-kick").forEach(x=>x.onclick=()=>kick(x.dataset.id));$("#leaveHost").onclick=async()=>{if(await askConfirm({title:"Keluar dari room?",message:"Room tetap tersimpan, tetapi sesi host di perangkat ini akan ditutup.",confirmText:"Keluar",cancelText:"Batal",danger:true}))exitToHome("host")};return}
 const status=b.countdown?`<span class="v56-status wait">${esc(b.countdown)}</span><h2>Bersiap…</h2><p>Bel akan terbuka otomatis.</p>`:b.open?`<span class="v56-status live">● BEL DIBUKA</span><h2>Menunggu tim…</h2><p>Tim tercepat akan tampil di panel sebelah.</p><button id="cancelquestion" class="v56-secondary">TUTUP BEL</button>`:`<span class="v56-status closed">▣ BEL DITUTUP</span><h2>Siap untuk rebutan berikutnya.</h2><p>${ts.length} tim terhubung dan menunggu.</p><button id="startbuzz" class="v56-open">▶ &nbsp; BUKA BEL</button>`;
 let fast=`<div class="v56-fasthead"><span>⚡ Tim Tercepat</span></div><div class="v56-emptyfast"><div>◌</div><b>Belum ada yang menekan.</b><small>Hasil tercepat akan muncul di sini.</small></div>`;
 if(w) fast=`<div class="v56-fasthead"><span>⚡ TERCEPAT</span><strong>${b.winnerElapsed!=null?(b.winnerElapsed/1000).toFixed(2):"0,00"} detik</strong></div><div class="v56-winner">${teamMedia(w)}<div><small>MENEKAN PERTAMA</small><h2>${esc(w.name)}</h2></div></div><div class="v56-decisions"><button id="correct" class="good">✓ <span>BENAR<small>+${esc(roomData.round.correct)} poin</small></span></button><button id="wrong" class="bad">× <span>SALAH<small>-${esc(roomData.round.wrong)} poin</small></span></button></div><div class="v56-inline"><button id="cancelbuzz">Batalkan Buzz</button><button id="wrongrebuzz">Salah & Buka Kembali</button></div>`;
 if(roomData.feedback&&!w&&!b.countdown) fast=`<div class="v56-fasthead"><span>HASIL TERAKHIR</span></div><div class="v56-feedback ${roomData.feedback.ok?"ok":"no"}"><span>${roomData.feedback.ok?"✓":"×"}</span><div><small>${esc(roomData.feedback.teamName)}</small><h2>${roomData.feedback.ok?"BENAR!":"SALAH!"}</h2><strong>${roomData.feedback.points>0?"+":""}${esc(roomData.feedback.points||0)} poin</strong></div></div><button id="nextquestion" class="v56-next">${roomData.feedback.ok?"BUKA REBUTAN BERIKUTNYA":"BUKA KEMBALI"}</button>`;
 appEl.innerHTML=`<div class="v56-shell"><header class="v56-top"><div class="v56-brand"><span>PQ</span><div><b>PakKom <em>QuizBuzz</em></b><small>REALTIME COMPETITION</small></div></div><div class="v56-title"><b>${esc(roomData.title||"Kompetisi")}</b><span>${esc(roomData.round?.name||`Babak ${esc(roomData.round.number)}`)}</span></div><div class="v56-room"><small>ROOM</small><b>${room}</b></div><div class="v56-online">● Online <small>${ts.length} / ${esc(roomData.maxTeams)} Tim</small></div><div class="v56-topbuttons"><button id="display">▣ Proyektor</button><button id="finish">Akhiri</button></div></header><main class="v56-grid"><section class="v56-bell">${status}</section><section class="v56-fast">${fast}</section><aside class="v56-board"><div class="v56-sectiontitle">🏆 Klasemen Sementara</div>${board()}</aside><section class="v56-teams"><div class="v56-sectiontitle">Daftar Tim <small>${ts.length} tim</small></div><div class="v56-teamgrid">${hostTeamGrid()}</div></section><section class="v56-history"><div class="v56-sectiontitle">Riwayat Keputusan</div>${hostHistory()}</section></main><footer class="v56-controls"><b>Kontrol Pertandingan</b><button id="undo" ${roomData.lastAction?"":"disabled"}>↶ Undo</button><button id="cancelbuzz">Batalkan Buzz</button><button id="cancelquestion">Batalkan Soal</button><button id="roundBtn">⚑ Ganti Babak</button><span>Mode: <strong>${esc(roomData.round.mode||"classic")}</strong></span></footer></div>`;
 $("#display").onclick=()=>window.open(`${location.pathname}?display=${room}`,"_blank");if($("#startbuzz"))$("#startbuzz").onclick=countdown;if($("#nextquestion"))$("#nextquestion").onclick=countdown;if($("#correct"))$("#correct").onclick=()=>judge(true,false);if($("#wrong"))$("#wrong").onclick=()=>judge(false,false);if($("#wrongrebuzz"))$("#wrongrebuzz").onclick=()=>judge(false,true);document.querySelectorAll("#cancelbuzz").forEach(x=>x.onclick=cancelBuzz);document.querySelectorAll("#cancelquestion").forEach(x=>x.onclick=cancelQuestion);if($("#undo"))$("#undo").onclick=undo;if($("#roundBtn"))$("#roundBtn").onclick=nextRoundForm;$("#finish").onclick=finishGame;
}
async function loadQR(){let box=$("#qr");if(!box)return;box.innerHTML=`<img alt="QR Join" src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrUrl())}"><div class="small muted">Scan untuk masuk langsung ke room</div>`}
function playerRender(){let me=myTeam(),w=winner(),b=roomData.buzzer||{};if(roomData.status==="finished"){appEl.innerHTML=`<div class="wrap"><section class="card">${podium()}<div class="buttons"><button id="playerEnd" class="danger-exit">Selesai & Keluar</button></div><p class="muted small center">Pertandingan telah selesai. Tekan tombol di atas untuk kembali ke halaman awal.</p></section></div>`;$("#playerEnd").onclick=async()=>{if(await askConfirm({title:"Keluar dari permainan?",message:"Kamu akan meninggalkan hasil pertandingan ini.",confirmText:"Keluar Permainan",cancelText:"Tetap di Hasil",danger:true}))exitToHome("player")};return}if(!me){clearSession();return teamPage()}appEl.innerHTML=`<div class="wrap"><section class="card"><div class="row"><div><span class="pill">${esc(roomData.round.name)}</span><h2>${esc(me.name)}</h2></div><div class="score">${esc(me.score||0)} poin</div></div></section><section class="card center">${b.countdown?`<div class="count">${esc(b.countdown)}</div><p class="muted">Jangan tekan sebelum BEL terbuka.</p>`:w?`<div class="notice ${w.id===teamId?"win":""}"><div class="winner-media small-media">${teamMedia(w,true)}</div><div>${w.id===teamId?"⚡ KAMU TERCEPAT":"BEL SUDAH DIAMBIL"}</div><h1>${esc(w.name)}</h1><div class="buzztime">${b.winnerElapsed!=null?(b.winnerElapsed/1000).toFixed(3)+" detik":""}</div></div>`:b.blocked?.[teamId]?`<div class="notice">Jawaban timmu salah. Tim lain sedang berebut.</div>`:b.open?`<p class="muted">Sekarang!</p><button class="buzz" id="buzz">BEL</button>`:`<div class="notice">⏳ Menunggu host...</div>`}</section><section class="card"><h2>Papan Skor</h2>${board()}</section><button id="leave" class="secondary leave">Keluar dari tim</button></div>`;if($("#buzz"))$("#buzz").onclick=buzz;$("#leave").onclick=async()=>{if(!await askConfirm({title:"Keluar dari permainan?",message:`Kamu akan meninggalkan Tim ${me.name}. Pertandingan tim lain tetap berlangsung.`,confirmText:"Keluar Permainan",cancelText:"Tetap Main",danger:true}))return;try{await update(ref(db,`rooms/${room}/teams/${teamId}`),{online:false,leftAt:Date.now()})}catch(e){}exitToHome("player")}}
async function finishGame(){if(!await askConfirm({title:"Akhiri permainan?",message:"Semua tim akan diarahkan ke hasil akhir dan skor terakhir akan ditampilkan.",confirmText:"Tampilkan Hasil",cancelText:"Belum",danger:true}))return;await update(ref(db,`rooms/${room}`),{status:"finished",finishedAt:serverTimestamp(),"buzzer/countdown":0,"buzzer/open":false,"buzzer/winnerTeamId":null})}
function podium(){let ts=teams(),top=ts.slice(0,3),fast=Object.values(roomData.history||{}).filter(x=>x.type==="judge");return `<div class="podium"><div class="trophy">🏆</div><h1>HASIL QUIZBUZZ</h1><div class="podium-grid">${top.map((t,i)=>`<div class="pod p${i+1}"><div class="medal">${["🥇","🥈","🥉"][i]}</div><div class="podavatar">${teamMedia(t,true)}</div><h2>${esc(t.name)}</h2><b>${esc(t.score||0)} PTS</b><small>${esc(t.stats?.correct||0)} benar · ${esc(t.stats?.wrong||0)} salah · ${esc(t.stats?.buzzes||0)} buzz</small></div>`).join("")}</div></div>`}
function displayRender(){let w=winner(),b=roomData.buzzer||{};if(roomData.status==="finished"){appEl.innerHTML=`<div class="projector-screen final-screen">${podium()}<div class="projector-board">${board(true)}</div></div>`;return}appEl.innerHTML=`<div class="projector-screen"><div class="projector-head"><div class="qb-logo light">PakKom <span>QuizBuzz</span><small>${esc(roomData.title||"Kompetisi")}</small></div><div>Room ${room} &nbsp; | &nbsp; Babak ${esc(roomData.round.number)} &nbsp; • &nbsp; Soal ${esc(b.question||0)}</div></div><div class="projector-center">${b.countdown?`<div class="projector-count">${esc(b.countdown)}</div>`:roomData.feedback?`<div class="projector-feedback ${roomData.feedback.ok?"ok":"no"}"><div class="projector-avatar"><span class="animal-face">${esc(roomData.feedback.avatar||"🦁")}</span></div><div><h1>${esc(roomData.feedback.teamName)}</h1><strong>${roomData.feedback.ok?"BENAR!":"SALAH!"}</strong><small>${roomData.feedback.points>0?"+":""}${esc(roomData.feedback.points)} poin</small></div></div>`:w?`<div class="projector-winner"><div class="projector-avatar">${teamMedia(w)}</div><div><h1>${esc(w.name)}</h1><strong>${b.winnerElapsed!=null?(b.winnerElapsed/1000).toFixed(3):"0,000"} <small>detik</small></strong></div></div>`:b.open?`<div class="projector-buzz">BEL TERBUKA</div>`:`<div class="projector-ready">BEL SIAP</div>`}</div><div class="projector-strip">${teams().slice(0,8).map((t,i)=>`<div><span>${i+1}</span>${teamMedia(t)}<b>${esc(t.name)}</b><strong>${esc(t.score||0)}</strong></div>`).join("")}</div></div>`}
function render(){if(!roomData)return;if(role==="host")hostRender();else if(role==="display")displayRender();else if(role==="player"&&teamId)playerRender()}
init();
