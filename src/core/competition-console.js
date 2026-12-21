import {configureCompetition,hostActions} from "./competition-config.js";
import {loadCompetition,advanceCompetitionSync} from "./competition.js";
import {reduceCompetitionRoom,projectCompetitionRoom} from "./competition-room.js";
export async function mountCompetitionConsole(root,id,teams,options={}){
 const engine=await loadCompetition(id);
 let room={hostUid:"local-host",session:await configureCompetition(id,teams,options),scores:Object.fromEntries(teams.map(t=>[t,0])),round:{correct:10,wrong:5,mode:"classic"},status:"active"};
 const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
 function render(){
 const s=room.session.state,p=projectCompetitionRoom(engine,room);
 root.replaceChildren(el("h2","PlayArena · "+id),el("p","Simulasi lokal — bukan room online"),el("p","Soal "+s.turn+" · "+s.phase));
 if(p.view.activeTeam)root.append(el("p","Giliran: "+p.view.activeTeam));
 const scores=el("ul","");
 for(const [team,score] of Object.entries(room.scores))scores.append(el("li",team+": "+score));
 root.append(scores);
 if(p.view.winner)root.append(el("h3","Juara: "+p.view.winner));
 if(id==="speed-quiz"&&s.phase==="open"){
 root.append(el("p","Jawaban masuk: "+p.view.answered+" / "+teams.length));
 for(const team of teams.filter(t=>!Object.hasOwn(s.answers,t))){
 const label=el("label",team+" · Simulasi peserta");
 const input=el("input","");input.maxLength=512;input.placeholder="Jawaban";
 const submit=el("button","Kirim "+team);submit.type="button";
 submit.onclick=()=>{const session=advanceCompetitionSync(engine,room.session,{game:id,sessionRevision:room.session.revision,turn:s.turn,type:"answer",answer:input.value},{uid:team,hostUid:room.hostUid,now:Date.now()});if(session){room={...room,session};render()}else input.setCustomValidity("Jawaban kosong atau waktu habis");input.reportValidity()};
 input.oninput=()=>input.setCustomValidity("");
 label.append(input,submit);root.append(label);
 }
 }
 const button=(label,type,extra={})=>{
 const b=el("button",label);b.type="button";
 b.onclick=()=>{const action={game:id,sessionRevision:room.session.revision,turn:s.turn,revision:s.revision,type,...extra};const next=reduceCompetitionRoom(engine,room,action,{uid:"local-host",now:Date.now()});if(next){room=next;render()}};
 root.append(b);
 };
 for(const type of hostActions(room.session)){
 if(type==="select"){for(const c of s.cells.filter(c=>!s.used.includes(c.id)))button(c.category+" · "+c.points,type,{cellId:c.id,id:c.id});}
 else if(type==="judge"){for(const team of id==="jeopardy"?teams:[s.teams[s.index]]){button(team+" · Benar",type,{team,correct:true});button(team+" · Salah",type,{team,correct:false});}}
 else if(type==="eliminate"){for(const team of s.remaining)button("Eliminasi "+team,type,{team});}
 else if(type==="settle"){const input=el("input","");input.placeholder="Kunci jawaban";root.append(input);const b=el("button","Selesaikan penilaian");b.onclick=()=>{const next=reduceCompetitionRoom(engine,room,{game:id,sessionRevision:room.session.revision,turn:s.turn,type,acceptedAnswer:input.value},{uid:"local-host",now:Date.now()});if(next){room=next;render()}};root.append(b);}
 else button(({open:"Buka soal",close:"Tutup soal",next:"Soal berikutnya"})[type]??type,type);
 }
 }
 render();
}
