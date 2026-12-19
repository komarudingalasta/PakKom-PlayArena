const audioCache=new Map();
let audioCtx=null, audioQueue=Promise.resolve(), audioGeneration=0, currentUtterance=null;
let cachedVoices=[];
function refreshVoices(){try{cachedVoices=speechSynthesis.getVoices()||[]}catch{cachedVoices=[]}}
if("speechSynthesis" in window){refreshVoices();speechSynthesis.onvoiceschanged=refreshVoices;}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function unlockAudio(){
 try{
  audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();
  if(audioCtx.state==="suspended") await audioCtx.resume();
  // Memanggil voices setelah interaksi membantu beberapa browser Android memuat TTS.
  if("speechSynthesis" in window) speechSynthesis.getVoices();
 }catch{}
}
document.addEventListener("pointerdown",unlockAudio,{once:true,capture:true});
function stopAudioQueue(){
 audioGeneration++;
 try{speechSynthesis.cancel()}catch{}
 for(const a of audioCache.values()){try{a.pause();a.currentTime=0}catch{}}
 audioQueue=Promise.resolve();
}
function enqueueAudio(task,{replace=false}={}){
 if(replace) stopAudioQueue();
 const gen=audioGeneration;
 audioQueue=audioQueue.then(async()=>{if(gen!==audioGeneration)return;await unlockAudio();if(gen!==audioGeneration)return;await task(gen)}).catch(e=>console.warn("AUDIO_QUEUE",e));
 return audioQueue;
}
function synthTone(kind="open"){
 return new Promise(resolve=>{
  try{
   audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();
   const ctx=audioCtx, now=ctx.currentTime, master=ctx.createGain();master.connect(ctx.destination);master.gain.setValueAtTime(.16,now);
   const notes={
    open:[[740,0,.09],[990,.11,.12]],
    correct:[[523,0,.12],[659,.13,.12],[784,.27,.22]],
    wrong:[[330,0,.16],[220,.17,.28]],
    rebuzz:[[880,0,.09],[880,.17,.09]],
    cancel:[[440,0,.08],[440,.12,.08]]
   }[kind]||[[660,0,.12]];
   let total=0;
   for(const [freq,delay,dur] of notes){const o=ctx.createOscillator(),g=ctx.createGain();o.type=kind==="wrong"?"triangle":"sine";o.frequency.value=freq;o.connect(g);g.connect(master);g.gain.setValueAtTime(.8,now+delay);g.gain.exponentialRampToValueAtTime(.001,now+delay+dur);o.start(now+delay);o.stop(now+delay+dur+.02);total=Math.max(total,delay+dur)}
   setTimeout(resolve,total*1000+60);
  }catch{resolve()}
 })
}
function synthSound(id){
 return new Promise(resolve=>{try{
  audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();
  const ctx=audioCtx, now=ctx.currentTime, master=ctx.createGain(); master.connect(ctx.destination); master.gain.setValueAtTime(.18,now);
  const profiles={8:[880,1320,.12,"square"],9:[1400,320,.22,"sawtooth"],10:[180,520,.28,"square"],11:[330,660,.18,"square"],12:[440,880,.3,"triangle"],13:[1200,900,.16,"sine"],14:[180,1500,.18,"sawtooth"],15:[180,520,.32,"sine"],16:[700,250,.08,"sine"],17:[1500,1100,.12,"square"],18:[900,1200,.3,"sine"],19:[660,1320,.38,"sine"],20:[420,780,.18,"sine"],21:[240,720,.32,"triangle"],22:[120,55,.3,"sawtooth"],23:[160,70,.18,"triangle"],24:[90,42,.45,"sine"],25:[520,780,.4,"sawtooth"],26:[660,990,.42,"triangle"],27:[1200,180,.3,"sawtooth"],28:[1100,1760,.38,"sine"],29:[880,220,.2,"square"],30:[392,784,.45,"triangle"]};
  const [f1,f2,d,type]=profiles[id]||profiles[29], o=ctx.createOscillator(), g=ctx.createGain(); o.type=type;o.connect(g);g.connect(master);o.frequency.setValueAtTime(f1,now);o.frequency.exponentialRampToValueAtTime(Math.max(30,f2),now+d);g.gain.setValueAtTime(.9,now);g.gain.exponentialRampToValueAtTime(.001,now+d);o.start(now);o.stop(now+d+.02);setTimeout(resolve,d*1000+60);
 }catch{resolve()}})
}
function playTeamBell(id=1){
 return new Promise(resolve=>{try{let n=Math.max(1,Math.min(30,+id||1));if(n>7){synthSound(n).then(resolve);return}let a=audioCache.get(n);if(!a){a=new Audio(`sounds/Sound ${n}.mp3`);a.preload="auto";audioCache.set(n,a)}a.pause();a.currentTime=0;let done=false,finish=()=>{if(done)return;done=true;a.removeEventListener("ended",finish);a.removeEventListener("error",finish);resolve()};a.addEventListener("ended",finish,{once:true});a.addEventListener("error",finish,{once:true});let pr=a.play();if(pr?.catch)pr.catch(()=>finish());setTimeout(finish,1800)}catch{resolve()}})
}
function beep(id=1){enqueueAudio(()=>playTeamBell(id),{replace:true})}
function speakText(text){
 return new Promise(resolve=>{
  try{
   if(!("speechSynthesis" in window)){resolve();return}
   refreshVoices();
   const u=new SpeechSynthesisUtterance(String(text));
   currentUtterance=u;
   const idVoice=cachedVoices.find(v=>/^id(-|_)/i.test(v.lang)) || cachedVoices.find(v=>/indonesia/i.test(v.name));
   if(idVoice)u.voice=idVoice;
   u.lang=idVoice?.lang||"id-ID";u.rate=.9;u.pitch=1;u.volume=1;
   let done=false; const finish=()=>{if(done)return;done=true;if(currentUtterance===u)currentUtterance=null;resolve()};
   u.onend=finish;u.onerror=finish;
   speechSynthesis.resume();
   speechSynthesis.speak(u);
   setTimeout(finish,5000);
  }catch{resolve()}
 })
}
function announceWinner(t){enqueueAudio(async gen=>{await playTeamBell(t.soundId);await sleep(220);if(gen===audioGeneration)await speakText(`Tim ${t.name}, menekan bel.`)},{replace:true})}
function announceFeedback(f){enqueueAudio(async gen=>{await synthTone(f.ok?"correct":"wrong");await sleep(220);if(gen===audioGeneration)await speakText(f.ok?`Benar. Tim ${f.teamName}, mendapat ${Math.abs(f.points||0)} poin.`:`Salah. Tim ${f.teamName}.`)},{replace:true})}
function announceRebuzz(){enqueueAudio(async gen=>{await synthTone("rebuzz");await sleep(100);if(gen===audioGeneration)await speakText("Rebutan dibuka kembali.")})}
function announceOpen(){enqueueAudio(()=>synthTone("open"),{replace:true})}
function announceCancel(){enqueueAudio(()=>synthTone("cancel"),{replace:true})}
export {beep, stopAudioQueue, announceWinner, announceFeedback, announceRebuzz, announceOpen, announceCancel};
