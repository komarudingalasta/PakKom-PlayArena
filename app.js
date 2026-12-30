import {gameIdentity} from "./src/core/game-identity.js";
import {nextLegacyRound,finishLegacyGame} from "./src/core/lifecycle.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged, setPersistence, inMemoryPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-auth.js";
import { getDatabase, ref, get, set, update, push, onValue, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.3.0/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";
import {loadGame,listGames} from "./src/core/registry.js";
import {resumeProjectors,openProjector,closeProjectors,requestDisplay,isDisplay} from "./src/core/projector.js";
import {reserveTeam,readSession,validCode,secondsLeft,openBell} from "./src/core/room.js";
import {beep,stopAudioQueue,announceWinner,announceFeedback,announceRebuzz,announceOpen,announceCancel} from "./src/core/audio.js";

let connected=false, speedTimer, selectedGame="buzzer";
const gameTitle=id=>listGames({family:"competition"}).find(g=>g.id===id)?.name??"Buzzer Battle";
let engine, offset=0, rebuzzTimer, roomGeneration=0;
const now=()=>Date.now()+offset;
const transaction=(path,change)=>runTransaction(ref(db,path),change,{applyLocally:false});
function disconnectRoom(){
  roomGeneration++;
  clearTimeout(speedTimer);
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
let selectedAvatar="🦁";
const DRAFT_KEY="pq_join_draft";
function saveDraft(){if(room)try{localStorage.setItem(DRAFT_KEY,JSON.stringify({room,teamName,soundId,selectedAvatar}))}catch{}}
function loadDraft(){try{let d=JSON.parse(localStorage.getItem(DRAFT_KEY)||"null");if(d?.room===room){teamName=d.teamName||teamName;soundId=+d.soundId||soundId;selectedAvatar=d.selectedAvatar||selectedAvatar}}catch{}}
function clearDraft(){try{localStorage.removeItem(DRAFT_KEY)}catch{}}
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
function storeSession(){if(room&&teamId)try{localStorage.setItem("pq_team",JSON.stringify({room,teamId,teamName}));}catch{console.warn("Sesi peserta tidak dapat disimpan.");}}
function storeHostSession(){if(room)try{localStorage.setItem("pq_host",JSON.stringify({room}));}catch{console.warn("Sesi host tidak dapat disimpan.");}}
function clearSession(){try{localStorage.removeItem("pq_team")}catch{}}
function clearHostSession(){try{localStorage.removeItem("pq_host")}catch{}}
function exitToHome(kind){if(kind==="host")closeProjectors();disconnectRoom();if(kind==="host")clearHostSession();else clearSession();role=null;room=null;teamId=null;teamName="";roomData=null;history.replaceState({},"",location.pathname);home()}
async function init(){
 if(!configured){net("● PERLU FIREBASE");home();toast("Isi firebase-config.js terlebih dahulu.");return}
 try{fb=isDisplay?initializeApp(firebaseConfig,"projector"):initializeApp(firebaseConfig);auth=getAuth(fb);db=getDatabase(fb);net("● AUTENTIKASI...");await setPersistence(auth,isDisplay?inMemoryPersistence:browserLocalPersistence);await signInAnonymously(auth);onValue(ref(db,".info/connected"),snap=>{
  const previously=connected;
  connected=snap.val()===true;
  net(connected?"● ONLINE":"● MENGHUBUNGKAN...");
  document.querySelectorAll(".connected,.v56-online").forEach(n=>n.textContent=connected?"● Terhubung":"● Terputus");
  if(!previously&&connected&&roomData&&role==="host")recoverHost();
 });onAuthStateChanged(auth,u=>{user=u;if(u){route()}})}catch(e){console.error(e);net("● ERROR");home();toast("Firebase belum tersambung: "+e.message)}
}
async function watchRoom(){
  disconnectRoom();
  const code=room, generation=roomGeneration;
  engine=null;
  if(role==="host")resumeProjectors(db,code);
  if(generation!==roomGeneration || code!==room || unsub)return;
  let oldWinner=null,oldFeedbackAt=null,oldOpen=false;
  const stopClock=onValue(ref(db,".info/serverTimeOffset"),snap=>{
    if(generation!==roomGeneration)return;
    offset=Number(snap.val())||0;
    if(roomData?.buzzer?.countdown)syncClock();
  });
  let first=true;
  const stopRoom=onValue(ref(db,`rooms/${code}`),snap=>{
    if(generation!==roomGeneration)return;
    const prevWinner=oldWinner,prevFeedback=oldFeedbackAt,prevOpen=oldOpen;
    roomData=snap.val();
    if(roomData && (!roomData.game||roomData.game==="buzzer")&&!engine){
      loadGame().then(module=>{if(generation===roomGeneration)engine=module}).catch(()=>toast("Gagal memuat bel."));
    }
    const b=roomData?.buzzer;
    if(b?.winnerTeamId)b.winnerElapsed=Math.max(0,b.wonAt-b.openedAt);
    if(!roomData || (role==="player" && roomData.teams?.[teamId]?.ownerUid!==user.uid)
      || (role==="host" && roomData.hostUid!==user.uid)){
      exitToHome(role);
      toast("Room atau sesi sudah tidak tersedia.");
      return;
    }
    oldWinner=roomData.buzzer?.winnerTeamId||null;oldFeedbackAt=roomData.feedback?.at||null;oldOpen=roomData.buzzer?.open===true;if((role==="host"||role==="display")&&oldWinner&&oldWinner!==prevWinner){let t=roomData.teams?.[oldWinner];if(t){clearTimeout(rebuzzTimer);announceWinner(t)}}if((role==="host"||role==="display")&&oldFeedbackAt&&oldFeedbackAt!==prevFeedback)announceFeedback(roomData.feedback);if((role==="host"||role==="display")&&oldOpen&&!prevOpen&&!oldWinner)announceOpen();
    syncClock();
    render();
    if(first&&role==="host"&&!roomData.competition&&roomData.locked)recoverHost();
    first=false;
  },()=>{
    if(generation!==roomGeneration)return;
    disconnectRoom();
    if(isDisplay){appEl.textContent="Akses proyektor berakhir.";return}
    exitToHome(role);toast("Tidak dapat membaca room.");
  });
  unsub=()=>{stopClock();stopRoom()};
}

async function route(){
  const p=new URLSearchParams(location.search);
  const display=p.get("display")?.toUpperCase(), join=p.get("room")?.toUpperCase();
  if(isDisplay){
    if(!validCode(display) || !await requestDisplay(db,display,user.uid)){
      appEl.textContent="Buka layar proyektor melalui tombol di perangkat host.";
      return;
    }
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
  delete appEl.dataset.gameIdentity;
  disconnectRoom(); clearToast(); role=null; room=null; teamId=null; roomData=null;
    const games=listGames({family:"competition"});
  appEl.innerHTML=`<main class="pearl-home arena-dashboard">
    <section class="dashboard-hero"><small>ONE ARENA. ENDLESS CHALLENGES.</small><h1>Think. Play. <em>Win.</em></h1><p>Satu arena, banyak tantangan.</p></section>
    <section class="dashboard-join"><label for="homeCode">Gabung pertandingan</label><div class="dashboard-join-row"><input id="homeCode" maxlength="6" inputmode="text" autocomplete="off" placeholder="Kode room" aria-label="Kode room"><button id="homeJoin">Masuk</button></div></section>
    <section aria-label="Competition Arena"><div class="dashboard-heading"><h2>Competition Arena</h2><small>6 permainan</small></div><div class="dashboard-games">${games.map(g=>{const {desc,icon,tag}=gameIdentity(g.id);return `<button class="dashboard-game" data-game="${g.id}" ${g.available?'':'disabled'}><span class="dashboard-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></span><b>${g.name}</b><small>${desc}</small><span class="game-tag">${tag}</span></button>`}).join("")}</div></section>
    <details class="dashboard-help"><summary>Panduan bermain</summary><p>Host memilih permainan dan membuat room. Peserta memasukkan kode room dari host. Host mengunci room sebelum memulai pertandingan.</p><button id="competitionLabLink" type="button">Simulasi lokal</button></details>
    <section class="dashboard-upcoming"><small>SEGERA HADIR</small><p>Live Quiz · Game Show · Educational · Engagement</p></section>
    <footer class="dashboard-version">V6.0.5</footer>
  </main>`;
  for(const button of appEl.querySelectorAll("[data-game]"))button.onclick=()=>makePage(button.dataset.game);
  $("#competitionLabLink").onclick=competitionLab;
  const goJoin=()=>{room=$("#homeCode").value.trim().toUpperCase();checkRoom(false)};
  $("#homeJoin").onclick=goJoin;
  $("#homeCode").onkeydown=e=>{if(e.key==="Enter")goJoin()};
}
function competitionPage(){
 const games=listGames({family:"competition"});
 appEl.innerHTML=`<section class="pearl-home pearl-selection"><button id="arenaBack" class="back-circle" aria-label="Kembali">←</button><div class="pearl-selection-hero"><small>CHOOSE YOUR CHALLENGE</small><h1>Competition Arena</h1><p>Enam cara berbeda untuk menjadi juara.</p></div><div class="pearl-game-grid">${games.map((g,i)=>`<button class="pearl-game" data-game="${g.id}" ${g.available?'':'disabled'}><span class="pearl-game-number">0${i+1}</span><b>${g.name}</b><small>${g.available?'Siap dimainkan':'Dalam pengembangan'}</small></button>`).join("")}</div><p class="pearl-selection-note">Think. Play. Win.</p></section>`;
 const lab=document.createElement("button");lab.id="competitionLab";lab.className="pearl-lab";lab.textContent="Laboratorium permainan · Simulasi lokal";appEl.querySelector(".pearl-selection").append(lab);lab.onclick=competitionLab;
 $("#arenaBack").onclick=home;
 for(const button of appEl.querySelectorAll("[data-game]"))button.onclick=()=>makePage(button.dataset.game);
}
function competitionLab(){
 appEl.innerHTML='<section class="pearl-home pearl-selection"><button id="labBack" class="back-circle" aria-label="Kembali">←</button><div class="pearl-selection-hero"><h1>Competition Lab</h1><p>Simulasi lokal, tanpa Firebase.</p></div><label>Permainan<select id="labGame"></select></label><label>Jumlah tim<input id="labTeams" type="number" min="2" max="50" value="3"></label><button id="labStart">Mulai simulasi</button><div id="labConsole" class="pearl-console"></div></section>';
 $("#labBack").onclick=competitionPage;
 const select=$("#labGame");
 for(const g of listGames({family:"competition"}).filter(g=>g.id!=="buzzer")){const o=document.createElement("option");o.value=g.id;o.textContent=g.name;select.append(o)}
 $("#labStart").onclick=async()=>{
 const root=$("#labConsole"),n=Number($("#labTeams").value),id=select.value;
 if(!Number.isInteger(n)||n<2||n>50){root.textContent="Jumlah tim harus 2–50.";return}
 try{const {mountCompetitionConsole}=await import("./src/core/competition-console.js");if(root.isConnected)await mountCompetitionConsole(root,id,Array.from({length:n},(_,i)=>"Tim "+(i+1)))}catch(e){if(root.isConnected)root.textContent="Simulasi gagal: "+e.message}
 };
}
function makePage(game="buzzer"){
  selectedGame=game;
  if(!user)return toast("Menunggu Firebase...");
  clearToast();
  appEl.dataset.gameIdentity=game;
  const {icon,desc}=gameIdentity(game);
  const title=gameTitle(game);
  appEl.innerHTML=`<div class="wrap create-competition compact-setup">
    <section class="create-head" aria-labelledby="gameSetupTitle">
      <button id="back" type="button" class="back-circle" aria-label="Kembali">←</button>
      <span class="setup-game-icon dashboard-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></span>
      <div><h1 id="gameSetupTitle">${title}</h1><small>${desc}</small></div>
    </section>
    <form class="create-form" novalidate>
      <label class="title-field"><span>Nama Kompetisi <em aria-hidden="true">*</em></span><input id="ctitle" required maxlength="50" placeholder="Contoh: Math Challenge" autocomplete="off"></label>
      <div class="create-grid">
        <label>Nama Babak<input id="rn" value="Babak 1" maxlength="30"></label>
        <label>Maksimal Tim<input id="max" type="number" min="2" max="50" value="5"></label>
      </div>
      <label ${game==="elimination-quiz"?"hidden":""}>Mode Pertandingan<select id="mode"><option value="classic">Klasik</option><option value="nominus">Tanpa Minus</option>${game==="buzzer"?'<option value="elimination">Eliminasi</option>':""}<option value="final">Final Round ×2</option></select></label>
      ${["jeopardy","elimination-quiz"].includes(game)?"":'<div class="score-setup"><label>Jawaban Benar<input id="yes" type="number" min="0" max="100000" value="10"></label><label>Jawaban Salah<input id="no" type="number" min="0" max="100000" value="5"></label></div>'}
      ${game==="speed-quiz"?'<label>Durasi tiap soal (detik)<input id="duration" type="number" min="5" max="120" value="20"></label>':""}
      ${game==="jeopardy"?'<label>Kategori (pisahkan dengan koma)<input id="categories" value="Matematika, Sains, Umum"></label><label>Nilai soal (pisahkan dengan koma)<input id="values" value="100, 200, 300, 400"></label>':""}
      <details class="competition-preview"><summary>Preview kompetisi</summary><div class="preview-screen"><span>${title}</span><h2 id="titlePreview">NAMA KOMPETISI</h2><div><b id="roundPreview">Babak 1</b><i>SIAP</i></div></div></details>
      <button id="go" type="submit" class="create-room-btn"><span>BUAT ROOM</span><b aria-hidden="true">→</b></button>
    </form>
  </div>`;
  const sync=()=>{
    $("#titlePreview").textContent=$("#ctitle").value.trim().toUpperCase()||"NAMA KOMPETISI";
    $("#roundPreview").textContent=$("#rn").value.trim()||"Babak 1";
    if($("#ctitle").value.trim())$("#ctitle").removeAttribute("aria-invalid");
  };
  $("#ctitle").oninput=sync;
  $("#rn").oninput=sync;
  $(".create-form").onsubmit=e=>{
    e.preventDefault();
    if($("#go").disabled)return;
    if(!$("#ctitle").value.trim())$("#ctitle").setAttribute("aria-invalid","true");
    createRoom();
  };
  $("#back").onclick=home;
  window.scrollTo(0,0);
}
async function createRoom(){
  if(!user){ toast("Autentikasi belum siap. Tunggu sebentar lalu coba lagi."); net(connected?"● ONLINE":"● MENGHUBUNGKAN..."); return; }
  const btn=$("#go");
  const max=Math.max(2,Math.min(50,Math.floor(+$("#max").value||5)));
  const game=selectedGame,duration=Number($("#duration")?.value??20);
  const yes=Number($("#yes")?.value??10),no=Number($("#no")?.value??5);
  if(![yes,no].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100000))return toast("Poin harus bilangan bulat 0–100.000.");
  if(!Number.isInteger(duration)||duration<5||duration>120)return toast("Durasi harus 5–120 detik.");
  const options={duration};
  if(game==="jeopardy"){
    options.categories=$("#categories").value.split(",").map(x=>x.trim());
    options.values=$("#values").value.split(",").map(Number);
    const {configurationFor}=await import("./src/core/competition-config.js");
    try{configurationFor(game,["a","b"],options)}catch{return toast("Gunakan 1–6 kategori dan nilai unik yang valid.")}
  }
  const title=$("#ctitle").value.trim();
  if(title.length>200)return toast("Nama kompetisi maksimal 200 karakter.");
  if(!title){ toast("Nama kompetisi wajib diisi."); $("#ctitle").focus(); return; }
  const name=$("#rn").value.trim()||"Babak 1", mode=$("#mode").value||"classic";
  if(btn){btn.disabled=true;btn.textContent="Membuat room…"}
  net("● MEMBUAT ROOM...");
  try{
    for(let i=0;i<20;i++){
      const c=newCode(), round={number:1,name,correct:yes,wrong:no,mode};
      const result=await transaction(`rooms/${c}`,current=>current===null?{
        title, game, duration, ...(game==="jeopardy"?{board:JSON.stringify(options)}:{}), indexedJoin:true, hostUid:user.uid, createdAt:serverTimestamp(), maxTeams:max,
        locked:false, status:"lobby", round, rounds:{r1:round},
        buzzer:{open:false,countdown:0,question:0}
      }:undefined);
      if(!result.committed)continue;
      room=c; role="host"; storeHostSession(); net(connected?"● ONLINE":"● MENGHUBUNGKAN..."); watchRoom(); return;
    }
    throw new Error("Tidak berhasil mendapatkan kode room unik.");
  }catch(e){
    console.error("createRoom",e);
    net(connected?"● ONLINE":"● MENGHUBUNGKAN...");
    if(btn){btn.disabled=false;btn.textContent="Buat Room"}
    const msg=(e?.code==="PERMISSION_DENIED"||/permission/i.test(e?.message||""))
      ? "Akses ditolak Firebase. Hubungi administrator."
      : "Gagal membuat room: "+(e?.message||"koneksi bermasalah");
    toast(msg);
  }
}
function joinPage(){clearToast();appEl.innerHTML=`<div class="wrap narrow"><section class="card flow-card"><button id="back" class="icon-back" aria-label="Kembali">←</button><h2>Gabung Permainan</h2><p class="muted">Masukkan kode room dari guru.</p><label class="field-label">Kode Room<input id="code" class="room-input" maxlength="6" placeholder="8K4P2A" style="text-transform:uppercase"></label><button id="go" class="full primary-next">Lanjut →</button></section></div>`;$("#go").onclick=()=>{room=$("#code").value.trim().toUpperCase();checkRoom(false)};$("#back").onclick=home}
async function checkRoom(fromLink=false){
  if(!validCode(room))return fromLink?home():toast("Kode harus 6 karakter.");
  const code=room;
  try{
    const locked=await get(ref(db,`rooms/${code}/locked`));
    if(code!==room)return;
    if(!locked.exists())return toast("Room tidak ditemukan.");
    if(locked.val())return toast("Room sedang dikunci host.");
    role="player";loadDraft();teamPage();
  }catch{toast("Gagal memeriksa room. Periksa koneksi.")}
}
function teamPage(){
 loadDraft(); clearToast();
 appEl.innerHTML=`<div class="wrap join-setup"><section class="card setup-card"><div class="setup-head"><button id="backJoin" class="icon-back inline-back" aria-label="Kembali">←</button><div><span class="eyebrow">ROOM ${room}</span><h2>Siapkan Tim</h2><p class="muted">Pilih nama, avatar hewan, dan suara bel timmu.</p></div></div><label class="field-label">Nama Tim<input id="name" maxlength="25" placeholder="Contoh: ALPHA" autocomplete="off" value="${esc(teamName)}"></label><h3 class="section-title">Pilih Avatar <span>30 karakter hewan</span></h3><div id="avatars" class="avatar-grid"></div><div class="sound-row"><div><h3 class="section-title">Suara Bel</h3><p class="muted small">30 pilihan suara · boleh sama dengan tim lain</p></div><div class="sound-actions"><button id="randomSound" class="secondary compact">Acak</button><button id="preview" class="secondary compact">▶ Preview</button></div></div><div id="sounds" class="soundgrid compact-sounds"></div><button id="go" class="full join-now">GABUNG PERMAINAN →</button></section></div>`;
 const nameEl=$("#name"); nameEl.oninput=()=>{teamName=nameEl.value;saveDraft();clearToast()};
 const ag=$("#avatars"); const drawAv=()=>{ag.innerHTML=AVATARS.map(([ico,name])=>`<button type="button" class="animal-avatar ${ico===selectedAvatar?"active":""}" data-avatar="${ico}" title="${name}"><span>${ico}</span><small>${name}</small></button>`).join("");ag.querySelectorAll(".animal-avatar").forEach(b=>b.onclick=()=>{selectedAvatar=b.dataset.avatar;saveDraft();drawAv()})}; drawAv();
 const sg=$("#sounds"); const draw=()=>{sg.innerHTML=SOUNDS.map(([id,name])=>`<button class="sound ${id===soundId?"active":""}" data-id="${id}"><span><b>${name}</b></span></button>`).join("");sg.querySelectorAll(".sound").forEach(b=>b.onclick=()=>{soundId=+b.dataset.id;saveDraft();draw();beep(soundId)})}; draw();
 $("#randomSound").onclick=()=>{soundId=SOUNDS[Math.floor(Math.random()*SOUNDS.length)][0];saveDraft();draw();beep(soundId)}; $("#preview").onclick=()=>beep(soundId); $("#go").onclick=()=>joinTeam(); $("#backJoin").onclick=joinPage;
}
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
    const read=async key=>(await get(ref(db,path+"/"+key))).val();
    const [indexed,maxTeams,existing]=await Promise.all([
      read("indexedJoin"),read("maxTeams"),read("teams/"+uid)
    ]);
    if(room!==code)return;
    if(!indexed || !maxTeams)return toast("Room tidak tersedia untuk versi ini.");
    if(existing?.ownerUid===uid){
      teamId=uid;teamName=existing.name;
      await update(ref(db,path+"/teams/"+uid),{online:true});
      storeSession();return watchRoom();
    }
    const team={ownerUid:uid,name:teamName,score:0,soundId,avatar:selectedAvatar,
      color:COLORS[Math.floor(Math.random()*COLORS.length)],stats:{buzzes:0,correct:0,wrong:0},
      online:true,joinedAt:serverTimestamp()};
    for(let attempt=0;attempt<4;attempt++){
      const slots=await read("slots");
      if(room!==code)return;
      const patch=reserveTeam({maxTeams,slots},team,Math.floor(Math.random()*maxTeams));
      if(!patch)return toast("Room penuh.");
      try{await update(ref(db,path),patch);break}
      catch(error){
        if(!/permission/i.test(error.message))throw error;
        const slot=patch["teams/"+uid].slot;
        if(attempt===3 || !(await read("slots/"+slot)))
          return toast("Nama sudah dipakai atau akses bergabung ditolak.");
      }
    }
    teamId=uid;clearDraft();storeSession();watchRoom();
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
    return {...data,blocked:null,feedback:null,buzzer:{open:false,countdown:3,
      startedAt:serverTimestamp(),question:question+1}};
  });
}
async function buzz(){
  const me=myTeam(), path=`rooms/${room}`, b=roomData.buzzer;
  if(!me || roomData.blocked?.[teamId] || !b.open || me.ownerUid!==user.uid)return;
  const intent={teamId,uid:user.uid,question:b.question,openedAt:b.openedAt,now:now()};
  engine??=await loadGame();
  const result=await transaction(path+"/buzzer",current=>{
    const result=engine.claim(current,intent);
    if(!result)return;
    delete result.winnerElapsed;
    return {...result,wonAt:serverTimestamp()};
  });
  if(!result.committed)return toast("Bel sudah diambil tim lain.");

}
async function judge(ok,rebuzz=false){
  engine??=await loadGame();
  const w=winner(),path=`rooms/${room}`;
  if(!w)return;
  const intent={uid:user.uid,teamId:w.id,question:roomData.buzzer.question,
    wonAt:roomData.buzzer.wonAt,historyKey:push(ref(db,path+"/history")).key,ok,rebuzz,now:now()};
  const result=await transaction(path,data=>engine.judgeRoom(data,intent));
  if(result.committed && rebuzz && !ok)rebuzzTimer=setTimeout(announceRebuzz,900);
}
async function cancelBuzz(){let w=winner();if(!w)return toast("Belum ada buzz yang bisa dibatalkan.");let hk=push(ref(db,`rooms/${room}/history`)).key;let patch={};patch[`history/${hk}`]={type:"cancel_buzz",teamId:w.id,teamName:w.name,round:roomData.round.number,question:roomData.buzzer.question,at:Date.now()};patch[`buzzer/winnerTeamId`]=null;patch[`buzzer/winnerUid`]=null;patch[`buzzer/wonAt`]=null;patch[`teams/${w.id}/stats/buzzes`]=(w.stats?.buzzes||0)+1;patch[`buzzer/open`]=true;patch["buzzer/openedAt"]=serverTimestamp();await update(ref(db,`rooms/${room}`),patch);announceCancel();toast("Buzz dibatalkan. Bel dibuka kembali tanpa perubahan skor.")}
async function cancelQuestion(){let q=roomData.buzzer?.question||0;if(!q)return toast("Belum ada soal aktif.");let hk=push(ref(db,`rooms/${room}/history`)).key;let patch={};patch[`history/${hk}`]={type:"cancel_question",round:roomData.round.number,question:q,at:Date.now()};patch[`buzzer/open`]=false;patch[`buzzer/winnerTeamId`]=null;patch[`buzzer/winnerUid`]=null;patch[`buzzer/wonAt`]=null;patch[`buzzer/countdown`]=0;patch.blocked=null;patch[`buzzer/cancelledQuestion`]=q;await update(ref(db,`rooms/${room}`),patch);toast(`Soal ${q} dibatalkan. Tidak ada skor yang berubah.`)}
async function undo(){
  engine??=await loadGame();
  const intent={uid:user.uid,historyKey:roomData.lastAction?.historyKey};
  const result=await transaction(`rooms/${room}`,data=>engine.undoRoom(data,intent));
  toast(result.committed?"Skor terakhir dibatalkan.":"Tidak ada skor yang bisa dibatalkan.");
}
async function toggleLock(){await update(ref(db,`rooms/${room}`),{locked:!roomData.locked})}
async function kick(id){if(!await askConfirm({title:"Keluarkan tim?",message:"Tim ini akan dikeluarkan dari room, tetapi riwayat pertandingan tetap tersimpan.",confirmText:"Keluarkan Tim",cancelText:"Tetap di Room",danger:true}))return;const team=roomData.teams?.[id];
  if(!team)return;
  const changes={["teams/"+id]:null,["expelled/"+id]:true};
  if(roomData.indexedJoin){
    changes["slots/"+team.slot]=null;
    changes["names/"+team.nameKey]=null;
  }
  await update(ref(db,`rooms/${room}`),changes)}
function nextRoundForm(){appEl.insertAdjacentHTML("beforeend",`<div class="modal" id="roundModal"><section class="card"><h2>Babak Berikutnya</h2><div class="grid"><label>Nama<input id="newrn" value="Babak ${esc(roomData.round.number+1)}"></label><label>Benar<input id="newyes" type="number" value="${esc(roomData.round.correct)}"></label><label>Salah<input id="newno" type="number" value="${esc(roomData.round.wrong)}"></label><label>Mode<select id="newmode"><option value="classic">Classic</option><option value="nominus">No Minus</option><option value="elimination">Elimination</option><option value="final">Final Round ×2</option></select></label></div><div class="buttons"><button id="start">Mulai Babak</button><button id="cancel" class="secondary">Batal</button></div></section></div>`);$("#cancel").onclick=()=>$("#roundModal")?.remove();$("#start").onclick=startRound}
async function startRound(){
 const expected=roomData.round.number, n=expected+1, code=room, uid=user.uid;
 const round={number:n,name:$("#newrn").value.trim()||`Babak ${n}`,correct:+$("#newyes").value,wrong:+$("#newno").value,mode:$("#newmode").value};
 try{
   const result=await transaction(`rooms/${code}`,data=>nextLegacyRound(data,uid,expected,round));
   if(!result.committed){toast("Babak tidak dapat diubah. Periksa pengaturan atau muat ulang.");return}
   if(room===code)$("#roundModal")?.remove();
 }catch{toast("Gagal mengubah babak. Coba lagi.")}
}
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
 if(isLobby){appEl.innerHTML=`<div class="competition-shell"><div class="competition-top"><div class="qb-logo">PakKom <span>PlayArena</span><small>${esc(roomData.title||"Kompetisi")}</small></div><div class="top-actions"><span class="connected">● Terhubung</span><button id="leaveHost" class="ghost-icon">Keluar</button></div></div><main class="lobby-layout"><section class="lobby-main"><div class="room-title"><span>Room</span><strong>${room}</strong></div><div class="join-url">Gabung dengan kode room atau scan QR</div><h3>${ts.length} tim sudah bergabung <small>Kapasitas: ${esc(roomData.maxTeams)} tim</small></h3><div class="team-cards">${ts.map((t,i)=>`<div class="team-card"><div class="animal-card">${teamMedia(t)}</div><b>${esc(t.name)}</b><button class="mini-kick" data-id="${esc(t.id)}" aria-label="Keluarkan tim">×</button></div>`).join("")||`<div class="empty-team">Menunggu tim bergabung…</div>`}</div><button id="startbuzz" class="big-start">▶ MULAI PERTANDINGAN</button><div class="lobby-tools"><button id="display" class="tool-btn">▣ Layar Proyektor</button><button id="lock" class="tool-btn">${roomData.locked?"Buka Room":"Kunci Room"}</button></div></section><aside class="qr-panel"><div id="qr" class="qr"></div><b>Scan untuk gabung</b><span>${room}</span></aside></main></div>`;loadQR();$("#display").onclick=()=>openProjector(db,room)||toast("Izinkan popup proyektor.");$("#lock").onclick=toggleLock;const start=$("#startbuzz");
 start.onclick=countdown;
 if(roomData.game&&roomData.game!=="buzzer"){
   const code=room,uid=user.uid,generation=roomGeneration,game=roomData.game;
   start.textContent="Mulai "+gameTitle(game);
   start.disabled=!roomData.locked||ts.length<2;
   $(".join-url").textContent=start.disabled?"Minimal dua tim. Kunci room untuk mulai.":"Semua tim siap.";
   start.onclick=async()=>{
     if(generation!==roomGeneration||!connected)return toast("Tunggu koneksi server.");
     start.disabled=true;
     try{
       const {initializeOnlineCompetition}=await import("./src/core/competition-host.js");
       const options=roomData.board?JSON.parse(roomData.board):{duration:roomData.duration};
       if(generation!==roomGeneration)return;
       const result=await initializeOnlineCompetition({read:readCompetitionPath,transaction,code,uid,game,options});
       if(!result)await recoverHost();
     }catch{toast("Gagal memulai permainan. Periksa koneksi dan coba lagi.");await recoverHost()}
     finally{start.disabled=false}
   };
 }
 document.querySelectorAll(".mini-kick").forEach(x=>x.onclick=()=>kick(x.dataset.id));$("#leaveHost").onclick=async()=>{if(await askConfirm({title:"Keluar dari room?",message:"Room tetap tersimpan, tetapi sesi host di perangkat ini akan ditutup.",confirmText:"Keluar",cancelText:"Batal",danger:true}))exitToHome("host")};return}
 const status=b.countdown?`<span class="v56-status wait">${esc(b.countdown)}</span><h2>Bersiap…</h2><p>Bel akan terbuka otomatis.</p>`:b.open?`<span class="v56-status live">● BEL DIBUKA</span><h2>Menunggu tim…</h2><p>Tim tercepat akan tampil di panel sebelah.</p><button id="cancelquestion" class="v56-secondary">TUTUP BEL</button>`:`<span class="v56-status closed">▣ BEL DITUTUP</span><h2>Siap untuk rebutan berikutnya.</h2><p>${ts.length} tim terhubung dan menunggu.</p><button id="startbuzz" class="v56-open">▶ &nbsp; BUKA BEL</button>`;
 let fast=`<div class="v56-fasthead"><span>⚡ Tim Tercepat</span></div><div class="v56-emptyfast"><div>◌</div><b>Belum ada yang menekan.</b><small>Hasil tercepat akan muncul di sini.</small></div>`;
 if(w) fast=`<div class="v56-fasthead"><span>⚡ TERCEPAT</span><strong>${b.winnerElapsed!=null?(b.winnerElapsed/1000).toFixed(2):"0,00"} detik</strong></div><div class="v56-winner">${teamMedia(w)}<div><small>MENEKAN PERTAMA</small><h2>${esc(w.name)}</h2></div></div><div class="v56-decisions"><button id="correct" class="good">✓ <span>BENAR<small>+${esc(roomData.round.correct)} poin</small></span></button><button id="wrong" class="bad">× <span>SALAH<small>-${esc(roomData.round.wrong)} poin</small></span></button></div><div class="v56-inline"><button id="cancelbuzz">Batalkan Buzz</button><button id="wrongrebuzz">Salah & Buka Kembali</button></div>`;
 if(roomData.feedback&&!w&&!b.countdown) fast=`<div class="v56-fasthead"><span>HASIL TERAKHIR</span></div><div class="v56-feedback ${roomData.feedback.ok?"ok":"no"}"><span>${roomData.feedback.ok?"✓":"×"}</span><div><small>${esc(roomData.feedback.teamName)}</small><h2>${roomData.feedback.ok?"BENAR!":"SALAH!"}</h2><strong>${roomData.feedback.points>0?"+":""}${esc(roomData.feedback.points||0)} poin</strong></div></div><button id="nextquestion" class="v56-next">${roomData.feedback.ok?"BUKA REBUTAN BERIKUTNYA":"BUKA KEMBALI"}</button>`;
 appEl.innerHTML=`<div class="v56-shell"><header class="v56-top"><div class="v56-brand"><img src="./assets/playarena.svg" alt="" width="36" height="36"><div><b>PakKom <em>PlayArena</em></b><small>REALTIME COMPETITION</small></div></div><div class="v56-title"><b>${esc(roomData.title||"Kompetisi")}</b><span>${esc(roomData.round?.name||`Babak ${esc(roomData.round.number)}`)}</span></div><div class="v56-room"><small>ROOM</small><b>${room}</b></div><div class="v56-online">● Online <small>${ts.length} / ${esc(roomData.maxTeams)} Tim</small></div><div class="v56-topbuttons"><button id="display">▣ Proyektor</button><button id="finish">Akhiri</button></div></header><main class="v56-grid"><section class="v56-bell">${status}</section><section class="v56-fast">${fast}</section><aside class="v56-board"><div class="v56-sectiontitle">🏆 Klasemen Sementara</div>${board()}</aside><section class="v56-teams"><div class="v56-sectiontitle">Daftar Tim <small>${ts.length} tim</small></div><div class="v56-teamgrid">${hostTeamGrid()}</div></section><section class="v56-history"><div class="v56-sectiontitle">Riwayat Keputusan</div>${hostHistory()}</section></main><footer class="v56-controls"><b>Kontrol Pertandingan</b><button id="undo" ${roomData.lastAction?"":"disabled"}>↶ Undo</button><button id="cancelbuzz">Batalkan Buzz</button><button id="cancelquestion">Batalkan Soal</button><button id="roundBtn">⚑ Ganti Babak</button><span>Mode: <strong>${esc(roomData.round.mode||"classic")}</strong></span></footer></div>`;
 $("#display").onclick=()=>openProjector(db,room)||toast("Izinkan popup proyektor.");if($("#startbuzz"))$("#startbuzz").onclick=countdown;if($("#nextquestion"))$("#nextquestion").onclick=countdown;if($("#correct"))$("#correct").onclick=()=>judge(true,false);if($("#wrong"))$("#wrong").onclick=()=>judge(false,false);if($("#wrongrebuzz"))$("#wrongrebuzz").onclick=()=>judge(false,true);document.querySelectorAll("#cancelbuzz").forEach(x=>x.onclick=cancelBuzz);document.querySelectorAll("#cancelquestion").forEach(x=>x.onclick=cancelQuestion);if($("#undo"))$("#undo").onclick=undo;if($("#roundBtn"))$("#roundBtn").onclick=nextRoundForm;$("#finish").onclick=finishGame;
}
async function loadQR(){let box=$("#qr");if(!box)return;box.innerHTML=`<img alt="QR Join" src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(qrUrl())}"><div class="small muted">Scan untuk masuk langsung ke room</div>`}
function playerRender(){let me=myTeam(),w=winner(),b=roomData.buzzer||{};if(roomData.status==="finished"){appEl.innerHTML=`<div class="wrap"><section class="card">${podium()}<div class="buttons"><button id="playerEnd" class="danger-exit">Selesai & Keluar</button></div><p class="muted small center">Pertandingan telah selesai. Tekan tombol di atas untuk kembali ke halaman awal.</p></section></div>`;$("#playerEnd").onclick=async()=>{if(await askConfirm({title:"Keluar dari permainan?",message:"Kamu akan meninggalkan hasil pertandingan ini.",confirmText:"Keluar Permainan",cancelText:"Tetap di Hasil",danger:true}))exitToHome("player")};return}if(!me){clearSession();return teamPage()}appEl.innerHTML=`<div class="wrap"><section class="card"><div class="row"><div><span class="pill">${esc(roomData.round.name)}</span><h2>${esc(me.name)}</h2></div><div class="score">${esc(me.score||0)} poin</div></div></section><section class="card center">${b.countdown?`<div class="count">${esc(b.countdown)}</div><p class="muted">Jangan tekan sebelum BEL terbuka.</p>`:w?`<div class="notice ${w.id===teamId?"win":""}"><div class="winner-media small-media">${teamMedia(w,true)}</div><div>${w.id===teamId?"⚡ KAMU TERCEPAT":"BEL SUDAH DIAMBIL"}</div><h1>${esc(w.name)}</h1><div class="buzztime">${b.winnerElapsed!=null?(b.winnerElapsed/1000).toFixed(3)+" detik":""}</div></div>`:roomData.blocked?.[teamId]?`<div class="notice">Jawaban timmu salah. Tim lain sedang berebut.</div>`:b.open?`<p class="muted">Sekarang!</p><button class="buzz" id="buzz" aria-label="BEL"><svg class="game-bell-symbol" viewBox="0 0 24 24" aria-hidden="true">${gameIdentity("buzzer").icon}</svg><span>BEL</span></button>`:`<div class="notice">⏳ Menunggu host...</div>`}</section><section class="card"><h2>Papan Skor</h2>${board()}</section><button id="leave" class="secondary leave">Keluar dari tim</button></div>`;if($("#buzz"))$("#buzz").onclick=buzz;$("#leave").onclick=async()=>{if(!await askConfirm({title:"Keluar dari permainan?",message:`Kamu akan meninggalkan Tim ${me.name}. Pertandingan tim lain tetap berlangsung.`,confirmText:"Keluar Permainan",cancelText:"Tetap Main",danger:true}))return;try{await update(ref(db,`rooms/${room}/teams/${teamId}`),{online:false,leftAt:Date.now()})}catch(e){}exitToHome("player")}}
async function finishGame(){
 const code=room,uid=user.uid;
 if(!await askConfirm({title:"Akhiri permainan?",message:"Semua tim akan diarahkan ke hasil akhir dan skor terakhir akan ditampilkan.",confirmText:"Tampilkan Hasil",cancelText:"Belum",danger:true}))return;
 if(room!==code||role!=="host")return;
 try{
   const result=await transaction(`rooms/${code}`,data=>finishLegacyGame(data,uid,serverTimestamp()));
   if(!result.committed)toast("Pertandingan sudah selesai atau akses tidak tersedia.");
 }catch{toast("Gagal mengakhiri pertandingan. Coba lagi.")}
}
function podium(){let ts=teams(),top=ts.slice(0,3),fast=Object.values(roomData.history||{}).filter(x=>x.type==="judge");return `<div class="podium"><div class="trophy">🏆</div><h1>HASIL PLAYARENA</h1><div class="podium-grid">${top.map((t,i)=>`<div class="pod p${i+1}"><div class="medal">${["🥇","🥈","🥉"][i]}</div><div class="podavatar">${teamMedia(t,true)}</div><h2>${esc(t.name)}</h2><b>${esc(t.score||0)} PTS</b><small>${esc(t.stats?.correct||0)} benar · ${esc(t.stats?.wrong||0)} salah · ${esc(t.stats?.buzzes||0)} buzz</small></div>`).join("")}</div></div>`}
function displayRender(){let w=winner(),b=roomData.buzzer||{};if(roomData.status==="finished"){appEl.innerHTML=`<div class="projector-screen final-screen">${podium()}<div class="projector-board">${board(true)}</div></div>`;return}appEl.innerHTML=`<div class="projector-screen"><div class="projector-head"><div class="qb-logo light">PakKom <span>PlayArena</span><small>${esc(roomData.title||"Kompetisi")}</small></div><div>Room ${room} &nbsp; | &nbsp; Babak ${esc(roomData.round.number)} &nbsp; • &nbsp; Soal ${esc(b.question||0)}</div></div><div class="projector-center">${b.countdown?`<div class="projector-count">${esc(b.countdown)}</div>`:roomData.feedback&&!w?`<div class="projector-feedback ${roomData.feedback.ok?"ok":"no"}"><div class="projector-avatar"><span class="animal-face">${esc(roomData.feedback.avatar||"🦁")}</span></div><div><h1>${esc(roomData.feedback.teamName)}</h1><strong>${roomData.feedback.ok?"BENAR!":"SALAH!"}</strong><small>${roomData.feedback.points>0?"+":""}${esc(roomData.feedback.points)} poin</small></div></div>`:w?`<div class="projector-winner"><div class="projector-avatar">${teamMedia(w)}</div><div><h1>${esc(w.name)}</h1><strong>${b.winnerElapsed!=null?(b.winnerElapsed/1000).toFixed(3):"0,000"} <small>detik</small></strong></div></div>`:b.open?`<div class="projector-buzz"><svg class="game-bell-symbol" viewBox="0 0 24 24" aria-hidden="true">${gameIdentity("buzzer").icon}</svg>BEL TERBUKA</div>`:`<div class="projector-ready">BEL SIAP</div>`}</div><div class="projector-strip">${teams().slice(0,8).map((t,i)=>`<div><span>${i+1}</span>${teamMedia(t)}<b>${esc(t.name)}</b><strong>${esc(t.score||0)}</strong></div>`).join("")}</div></div>`}
async function renderOnlineViewer(record){
 const generation=roomGeneration,code=room,viewerRole=role;
 const [{renderCompetitionDisplay},{readPublicRecord},{sendSpeedAnswer}]=await Promise.all([import("./src/core/competition-display.js"),import("./src/core/competition-public.js"),import("./src/core/speed-submissions.js")]);
 if(generation!==roomGeneration||room!==code||role!==viewerRole||roomData?.competition!==record)return;
 const root=document.createElement("div");root.className="wrap";
 renderCompetitionDisplay(root,record,{team:viewerRole==="player"?teamId:null,title:roomData.title,projector:viewerRole==="display",names:Object.fromEntries(Object.entries(roomData.teams??{}).map(([id,t])=>[id,t.name]))});
 const p=readPublicRecord(record),uid=user.uid;
 if(viewerRole==="player"){
 if(p?.game==="speed-quiz"&&p.view.phase==="open"&&teamId===uid){
 const input=document.createElement("input");input.placeholder="Jawaban Anda";input.maxLength=512;
 const send=document.createElement("button");send.textContent="Kirim jawaban";
 const status=document.createElement("p");status.setAttribute("role","status");
 const key=code+"/"+uid+"/"+p.view.turn;
 input.value=drafts.get(key)??"";
 input.oninput=()=>drafts.set(key,input.value);
 const existing=await readCompetitionPath("submissions/"+code+"/speed-quiz/"+p.view.turn+"/"+uid);
 if(generation!==roomGeneration||roomData?.competition!==record)return;
 if(existing){drafts.delete(key);input.disabled=send.disabled=true;status.textContent="Jawaban sudah diterima."}
 send.onclick=async()=>{if(!connected)return toast("Tunggu koneksi server.");if(generation!==roomGeneration||roomData?.competition!==record||now()>=p.view.until)return;send.disabled=true;try{await sendSpeedAnswer({write:(path,value)=>set(ref(db,path),value),serverTimestamp,code,turn:p.view.turn,uid,answer:input.value});drafts.delete(key);input.disabled=true;status.textContent="Jawaban diterima."}catch(e){status.textContent="Jawaban gagal dikirim atau waktu habis.";send.disabled=false}};
 const anchor=root.querySelector(".pearl-ranking-title");
 (anchor?anchor.before.bind(anchor):root.append.bind(root))(input,send,status);
 input.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)send.click()};
 }
 const exit=document.createElement("button");exit.textContent="Keluar";exit.onclick=()=>exitToHome("player");root.append(exit);
 }
 appEl.replaceChildren(root);
 showTimer(root,p?.view);
}
const drafts=new Map();
function showTimer(root,state){
 clearTimeout(speedTimer);
 if(state?.phase!=="open"||!state.until)return;
 const timer=document.createElement("strong");timer.className="pearl-timer";
 const phase=root.querySelector(".pearl-phase");
 if(phase)phase.after(timer);else root.prepend(timer);
 function tick(){
   if(!root.isConnected)return;
   const left=Math.max(0,state.until-now());
   timer.textContent=left?Math.ceil(left/1000)+" detik":"Waktu habis";
   if(left)speedTimer=setTimeout(tick,Math.min(left,250));
   else for(const input of root.querySelectorAll('input[placeholder="Jawaban Anda"]')){
     input.disabled=true;input.nextElementSibling.disabled=true;
   }
 }
 tick();
}
const readCompetitionPath=async path=>(await get(ref(db,path))).val();
async function renderOnlineHost(){
 const code=room,uid=user.uid,generation=roomGeneration,projection=roomData.competition;
 const [{loadHostCompetition},{renderHostControls},{commitHostAction,syncPublicCompetition}]=await Promise.all([import("./src/core/competition-host.js"),import("./src/core/competition-host-view.js"),import("./src/core/competition-online.js")]);
 const args={read:readCompetitionPath,transaction,code,uid};
 const record=await loadHostCompetition(args);
 if(roomGeneration!==generation||role!=="host"||room!==code||roomData?.competition!==projection)return;
 if(!record){toast("Sesi pertandingan tidak ditemukan.");return}
 const root=document.createElement("div");root.className="wrap";
 renderHostControls(root,record,{names:Object.fromEntries(Object.entries(roomData.teams??{}).map(([id,t])=>[id,t.name])),onProjector:()=>openProjector(db,code),onExit:()=>exitToHome("host"),dispatch:async action=>{
 if(action.type==="finish"&&!await askConfirm({title:"Akhiri Pertandingan?",message:"Skor dan peringkat akhir akan dikunci.",confirmText:"Akhiri Pertandingan",danger:true}))return;
 if(!connected||roomGeneration!==generation||role!=="host"||room!==code)throw Error("Periksa koneksi dan sesi.");
 if(action.game==="speed-quiz"){const {dispatchSpeedHost}=await import("./src/core/speed-host.js");const result=await dispatchSpeedHost({...args,write:(path,value)=>set(ref(db,path),value),action,now:now()});if(!result)throw Error("Aksi tidak berlaku atau revisi berubah");if(roomGeneration===generation)render();return}
 const result=await commitHostAction({...args,game:record.session.id,action,now:now()});
 if(!result)throw Error("Aksi tidak berlaku atau revisi berubah");
 await syncPublicCompetition(args);
 if(roomGeneration===generation)render();
 }});
 appEl.replaceChildren(root);
 showTimer(root,record.session.state);
 if(record.session.revision>projection.revision){if(record.session.id==="speed-quiz"){const {recoverSpeedWindow}=await import("./src/core/speed-host.js");await recoverSpeedWindow({...args,write:(path,value)=>set(ref(db,path),value),now:now()});}else await syncPublicCompetition(args);}
}
async function recoverHost(){
 const code=room,generation=roomGeneration,game=roomData?.game;
 if(!connected||role!=="host"||!game||game==="buzzer"||!roomData.locked||roomData.status==="finished")return;
 const args={code,uid:user.uid,transaction,read:readCompetitionPath};
 try{
   const {loadHostCompetition}=await import("./src/core/competition-host.js");
   const record=await loadHostCompetition(args);
   if(!record||generation!==roomGeneration)return;
   if(game==="speed-quiz"){
     const {recoverSpeedWindow}=await import("./src/core/speed-host.js");
     await recoverSpeedWindow({...args,write:(path,value)=>set(ref(db,path),value),now:now()});
   }else{
     const {syncPublicCompetition}=await import("./src/core/competition-online.js");
     await syncPublicCompetition(args);
   }
 }catch{if(generation===roomGeneration)toast("Sinkronisasi belum selesai. Muat ulang saat terhubung.")}
}
async function results(){
 const data=roomData,generation=roomGeneration;
 const [{renderResults},{readPublicRecord}]=await Promise.all([import("./src/core/results.js"),import("./src/core/competition-public.js")]);
 if(roomData!==data||generation!==roomGeneration)return;
 const projection=readPublicRecord(data.competition);
 if(data.game&&data.game!=="buzzer"&&projection?.status!=="finished")throw Error("Hasil belum tersedia");
 const scores=projection?.scores??Object.fromEntries(teams().map(t=>[t.id,t.score]));
 const best=Math.max(...Object.values(scores));
 const winners=projection?.view.winners??(projection?.view.winner?[projection.view.winner]:Object.keys(scores).filter(k=>scores[k]===best));
 const root=document.createElement("div");root.className="wrap";
 renderResults(root,{title:data.title,game:data.game??"buzzer",team:teamId,projector:role==="display",winners,scores,
 names:Object.fromEntries(teams().map(t=>[t.id,t.name])),stats:Object.fromEntries(teams().map(t=>[t.id,t.stats])),eliminated:projection?.view.eliminated??[]});
 if(role!=="display"){
   const button=document.createElement("button");
   button.id=role==="host"?"homeEnd":"playerEnd";button.textContent="Kembali ke Beranda";
   button.onclick=async()=>{if(await askConfirm({title:"Kembali ke beranda?",message:"Sesi di perangkat ini akan ditutup."}))exitToHome(role)};
   root.append(button);
 }
 appEl.replaceChildren(root);
}
function render(){
 if(!roomData)return;
 appEl.dataset.gameIdentity=gameIdentity(roomData.game).id;
 clearTimeout(speedTimer);
 if(roomData.status==="finished"){results().catch(()=>toast("Gagal memuat hasil akhir."));return}
 if(roomData.competition){
   const task=role==="host"?renderOnlineHost():renderOnlineViewer(roomData.competition);
   task.catch(()=>toast("Gagal memuat pertandingan. Periksa koneksi."));
   return;
 }
 if(role==="host")hostRender();else if(role==="display")displayRender();else if(role==="player"&&teamId)playerRender();
}
init();
