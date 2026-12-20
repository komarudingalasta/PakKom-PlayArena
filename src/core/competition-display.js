import {displayModel} from "./competition-public.js";
export function renderCompetitionDisplay(root,record,{team=null,names={}}={}){
 const model=displayModel(record);
 if(!model){root.textContent="Menunggu pertandingan";return}
 const el=(tag,text,cls)=>{const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node};
 const name=id=>Object.hasOwn(names,id)?String(names[id]):id;
 const section=el("section","","pearl-live-display");
 const labels={"round-robin":"Round Robin","throwing-question":"Throwing Question","speed-quiz":"Speed Quiz",jeopardy:"Jeopardy","elimination-quiz":"Elimination Quiz"};
 const phases={ready:"Siap",open:"Berlangsung",evaluated:"Penilaian",finished:"Selesai"};
 section.append(el("p","COMPETITION ARENA","pearl-arena-label"),el("h2",labels[model.game]??model.game),el("p","Soal "+model.turn+" · "+(phases[model.phase]??model.phase)));
 section.setAttribute("aria-label","Papan pertandingan");
 const phase=el("span",model.game,"pearl-game-id");phase.hidden=true;section.append(phase);
 if(model.activeTeam)section.append(el("h3",team===model.activeTeam?"Giliran Anda":"Giliran "+name(model.activeTeam)));
 if(model.winner)section.append(el("h3","Juara: "+name(model.winner)));
 if(team){const own=model.ranking.find(t=>t.id===team);if(own)section.append(el("p","Skor Anda: "+own.score,"pearl-own-score"))}
 section.append(el("h3","Live Leaderboard"));
 const list=el("ol","","pearl-live-ranking");
 for(const t of model.ranking){const item=el("li","");if(t.id===team)item.setAttribute("aria-current","true");item.append(el("span",name(t.id)),el("strong",String(t.score)));list.append(item)}
 section.append(list);root.replaceChildren(section);
}
