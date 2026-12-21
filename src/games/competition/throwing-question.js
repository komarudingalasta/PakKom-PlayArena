export function createState(config) {
 const teams=config?.teams;
 if(!Array.isArray(teams)||teams.length<2||teams.length>50||teams.some(t=>typeof t!=="string"||!t)||new Set(teams).size!==teams.length) return;
 return {teams:[...teams],origin:0,index:0,turn:1,revision:0,phase:"ready",attempted:[]};
}
export function transition(state,action,context) {
 if(!state||!action||!context?.hostUid||context.uid!==context.hostUid||action.turn!==state.turn||action.revision!==state.revision) return;
 const revision=state.revision+1;
 if(action.type==="open"&&state.phase==="ready") return {...state,revision,phase:"open"};
 if(action.type==="judge"&&state.phase==="open"&&typeof action.correct==="boolean"){
  const attempted=[...state.attempted,state.teams[state.index]];
  if(action.correct||attempted.length===state.teams.length) return {...state,revision,attempted,phase:"evaluated",correct:action.correct};
  return {...state,revision,attempted,index:(state.index+1)%state.teams.length,phase:"open"};
 }
 if(action.type==="next"&&state.phase==="evaluated"){
  const origin=(state.origin+1)%state.teams.length;
  return {...state,revision,origin,index:origin,turn:state.turn+1,phase:"ready",attempted:[],correct:null};
 }
}
export function publicState(state){
 return {turn:state.turn,revision:state.revision,phase:state.phase,activeTeam:state.teams[state.index],attempted:[...state.attempted]};
}
