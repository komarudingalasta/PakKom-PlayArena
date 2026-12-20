import {pointsFor,scoreAfter} from "./score.js";
const loaders=Object.freeze({
 "round-robin":()=>import("../games/competition/round-robin.js"),
 "throwing-question":()=>import("../games/competition/throwing-question.js"),
 "speed-quiz":()=>import("../games/competition/speed-quiz.js"),
 jeopardy:()=>import("../games/competition/jeopardy.js"),
 "elimination-quiz":()=>import("../games/competition/elimination-quiz.js")
});
export const competitionIds=Object.freeze(Object.keys(loaders));
export async function loadCompetition(id){
 if(!Object.hasOwn(loaders,id))throw new Error("Unknown competition engine");
 const engine=await loaders[id]();
 for(const key of ["createState","transition","publicState"])if(typeof engine[key]!=="function")throw new Error("Invalid competition engine");
 return engine;
}
export async function createCompetition(id,config){
 const engine=await loadCompetition(id);
 const state=engine.createState(config);
 if(!state)throw new Error("Invalid competition configuration");
 return {id,state,revision:0};
}
export async function advanceCompetition(session,action,context){
 if(!session)return;
 return advanceCompetitionSync(await loadCompetition(session.id),session,action,context);
}
export function advanceCompetitionSync(engine,session,action,context){
 if(!session||!action||action.game!==session.id||action.sessionRevision!==session.revision)return;
 if(session.id==="speed-quiz"&&action.type==="next"&&session.settledTurn!==session.state.turn)return;
 const state=engine.transition(session.state,action,context);
 if(state)return {...session,state,revision:session.revision+1};
}
export async function competitionView(session){
 const engine=await loadCompetition(session.id);
 return {...engine.publicState(session.state),id:session.id,revision:session.revision};
}

/* Host-authorized turn scoring; return a single immutable session + score update.
   Persist only through an atomic host transaction; never expose session.state publicly. */
export async function judgeCompetition(session,action,context,scores,round){
 if(!session)return;
 return judgeCompetitionSync(await loadCompetition(session.id),session,action,context,scores,round);
}
export function judgeCompetitionSync(engine,session,action,context,scores,round){
 if(!context?.hostUid||context.uid!==context.hostUid||action?.type!=="judge"||typeof action.correct!=="boolean")return;
 if(!["round-robin","throwing-question","jeopardy"].includes(session?.id))return;
 const s=session.state;
 const team=session.id==="jeopardy"?action.team:s.teams[s.index];
 if(typeof team!=="string"||!Object.hasOwn(scores??{},team))return;
 const cell=session.id==="jeopardy"?s.cells.find(c=>c.id===s.active):null;
 if(session.id==="jeopardy"&&!cell)return;
 const points=pointsFor(cell?{...round,correct:cell.points,wrong:cell.points}:round,action.correct);
 const after=scoreAfter(scores[team],points);
 if(after===undefined)return;
 const next=advanceCompetitionSync(engine,session,action,context);
 if(!next)return;
 return {session:next,scores:{...scores,[team]:after},decision:{team,points,turn:s.turn,revision:next.revision}};
}

export function settleSpeedQuiz(session,action,context,scores,round,acceptedAnswer){
 if(session?.id!=="speed-quiz"||session.state.phase!=="evaluated"||session.settledTurn===session.state.turn||!context?.hostUid||context.uid!==context.hostUid||action?.game!==session.id||action.sessionRevision!==session.revision||action.turn!==session.state.turn||action.type!=="settle"||typeof acceptedAnswer!=="string"||!acceptedAnswer.trim())return;
 const s=session.state, normalize=x=>x.trim().toLowerCase();
 const correct=Object.entries(s.answers).filter(([,v])=>normalize(v.answer)===normalize(acceptedAnswer)).sort((a,b)=>a[1].at-b[1].at);
 const updated={...scores},decisions=[];
 for(const [team,v] of Object.entries(s.answers)){
  if(!Object.hasOwn(scores,team))return;
  const ok=normalize(v.answer)===normalize(acceptedAnswer);
  const base=pointsFor(round,ok);
  if(base===undefined)return;
  const bonus=ok&&correct.length&&v.at===correct[0][1].at?Math.floor(base/2):0;
  const points=base+bonus, after=scoreAfter(scores[team],points);
  if(after===undefined)return;
  updated[team]=after;decisions.push({team,points,correct:ok,bonus});
 }
 return {session:{...session,settledTurn:s.turn,revision:session.revision+1},scores:updated,decisions};
}
