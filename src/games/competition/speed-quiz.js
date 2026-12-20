export function createState(config){
 const teams=config?.teams;
 if(!Array.isArray(teams)||teams.length<2||teams.length>50||teams.some(t=>typeof t!=="string"||!t)||new Set(teams).size!==teams.length||!Number.isSafeInteger(config.duration)||config.duration<1||config.duration>120)return;
 return {teams:[...teams],duration:config.duration,turn:1,phase:"ready",answers:{}};
}
export function transition(s,a,c){
 if(!s||!a||!c?.hostUid||a.turn!==s.turn||!Number.isFinite(c.now))return;
 const host=c.uid===c.hostUid;
 if(host&&a.type==="open"&&s.phase==="ready")return {...s,phase:"open",openedAt:c.now,until:c.now+s.duration*1000};
 if(a.type==="answer"&&s.phase==="open"&&c.now>=s.openedAt&&c.now<s.until&&s.teams.includes(c.uid)&&!Object.hasOwn(s.answers,c.uid)&&typeof a.answer==="string"&&a.answer.trim()&&a.answer.length<=512)return {...s,answers:{...s.answers,[c.uid]:{answer:a.answer,at:c.now}}};
 if(host&&a.type==="close"&&s.phase==="open")return {...s,phase:"evaluated",closedAt:c.now};
 if(host&&a.type==="next"&&s.phase==="evaluated")return {...s,turn:s.turn+1,phase:"ready",answers:{},until:null,openedAt:null,closedAt:null};
}
export function publicState(s){return {turn:s.turn,phase:s.phase,until:s.until??null,answered:Object.keys(s.answers).length};}
