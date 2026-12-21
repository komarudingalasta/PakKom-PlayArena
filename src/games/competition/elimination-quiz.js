export function createState(config){
 const teams=config?.teams;
 if(!Array.isArray(teams)||teams.length<2||teams.length>50||teams.some(t=>typeof t!=="string"||!t)||new Set(teams).size!==teams.length)return;
 return {remaining:[...teams],eliminated:[],turn:1,phase:"ready"};
}
export function transition(s,a,c){
 if(!s||!a||!c?.hostUid||c.uid!==c.hostUid||a.turn!==s.turn)return;
 if(a.type==="open"&&s.phase==="ready")return {...s,phase:"open"};
 if(a.type==="eliminate"&&s.phase==="open"&&s.remaining.includes(a.team)){
  const remaining=s.remaining.filter(t=>t!==a.team);
  return {...s,remaining,eliminated:[...s.eliminated,a.team],phase:remaining.length===1?"finished":"evaluated"};
 }
 if(a.type==="next"&&s.phase==="evaluated")return {...s,turn:s.turn+1,phase:"ready"};
}
export function publicState(s){return {remaining:[...s.remaining],eliminated:[...s.eliminated],turn:s.turn,phase:s.phase,winner:s.phase==="finished"?s.remaining[0]:null};}
