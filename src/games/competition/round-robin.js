export function createState(config) {
 const teams=config?.teams;
 if(!Array.isArray(teams)||teams.length<2||teams.length>50||teams.some(t=>typeof t!=="string"||!t)||new Set(teams).size!==teams.length) return;
 return {teams:[...teams],index:0,turn:1,phase:"ready"};
}
export function transition(state,action,context) {
 if(!state||!action||!context?.hostUid||context.uid!==context.hostUid||action.turn!==state.turn) return;
 if(action.type==="open"&&state.phase==="ready") return {...state,phase:"open"};
 if(action.type==="judge"&&state.phase==="open"&&typeof action.correct==="boolean") return {...state,phase:"evaluated",correct:action.correct};
 if(action.type==="next"&&state.phase==="evaluated") {
  const {correct,...rest}=state;
  return {...rest,index:(state.index+1)%state.teams.length,turn:state.turn+1,phase:"ready"};
 }
}
export function publicState(state) {
 return {turn:state.turn,phase:state.phase,activeTeam:state.teams[state.index]};
}
