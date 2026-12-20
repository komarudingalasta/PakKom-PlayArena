import {hostActions} from "./competition-config.js";
export function renderHostControls(root,record,{names={},dispatch,onProjector,onExit}){
 const s=record.session.state,id=record.session.id;
 const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
 const name=t=>Object.hasOwn(names,t)?names[t]:t;
 root.classList.add("pearl-live-display");
 const heading=el("h2","Host · "+id);
 const phase=el("p","Soal "+s.turn+" · "+s.phase);
 const ranking=el("ol","");
 ranking.className="pearl-live-ranking";
 for(const [team,score] of Object.entries(record.scores).sort((a,b)=>b[1]-a[1])){
 const item=el("li","");item.append(el("span",name(team)),el("strong",String(score)));ranking.append(item);
 }
 root.replaceChildren(heading,phase,ranking);
 const status=el("p","");status.setAttribute("role","status");let busy=false;
 const button=(label,type,extra={})=>{
 const b=el("button",label);b.type="button";
 b.onclick=async()=>{if(busy)return;busy=true;b.disabled=true;try{await dispatch({game:id,sessionRevision:record.session.revision,turn:s.turn,revision:s.revision,type,...(typeof extra==="function"?extra():extra)})}catch(e){status.textContent=e.message||"Gagal menjalankan aksi"}finally{busy=false;b.disabled=false}};
 root.append(b);
 };
 for(const type of hostActions(record.session)){
 if(type==="select"){for(const c of s.cells.filter(c=>!s.used.includes(c.id)))button(c.category+" · "+c.points,type,{id:c.id,cellId:c.id})}
 else if(type==="judge"){for(const t of id==="jeopardy"?Object.keys(record.scores):[s.teams[s.index]]){button(name(t)+" · Benar",type,{team:t,correct:true});button(name(t)+" · Salah",type,{team:t,correct:false})}}
 else if(type==="eliminate"){for(const t of s.remaining)button("Eliminasi "+name(t),type,{team:t})}
 else if(type==="settle"){const input=el("input","");input.placeholder="Kunci jawaban";root.append(input);button("Selesaikan penilaian",type,()=>({acceptedAnswer:input.value}))}
 else button(({open:"Buka soal",close:"Tutup soal",next:"Soal berikutnya"})[type]??type,type);
 }
 for(const [label,fn] of [["Proyektor",onProjector],["Keluar",onExit]]){if(fn){const b=el("button",label);b.onclick=fn;root.append(b)}}
 root.append(status);
}
