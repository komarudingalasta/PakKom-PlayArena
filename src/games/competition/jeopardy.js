export function createState(config){
 const cells=config?.cells;
 if(!Array.isArray(cells)||!cells.length||cells.length>36||cells.some(c=>!c||typeof c.id!=="string"||!c.id||typeof c.category!=="string"||!Number.isSafeInteger(c.points)||c.points<=0)||new Set(cells.map(c=>c.id)).size!==cells.length)return;
 return {cells:cells.map(({id,category,points})=>({id,category,points})),used:[],turn:1,phase:"ready"};
}
export function transition(s,a,c){
 if(!s||!a||!c?.hostUid||c.uid!==c.hostUid||a.turn!==s.turn)return;
 if(a.type==="select"&&s.phase==="ready"&&s.cells.some(x=>x.id===a.id)&&!s.used.includes(a.id))return {...s,active:a.id,phase:"open"};
 if(a.type==="judge"&&s.phase==="open"&&typeof a.correct==="boolean")return {...s,used:[...s.used,s.active],phase:"evaluated",correct:a.correct};
 if(a.type==="next"&&s.phase==="evaluated")return {...s,active:null,correct:null,turn:s.turn+1,phase:s.used.length===s.cells.length?"finished":"ready"};
}
export function publicState(s){return {cells:s.cells.map(c=>({...c,used:s.used.includes(c.id)})),active:s.active??null,turn:s.turn,phase:s.phase};}
