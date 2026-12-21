// Public record contains only the engine allowlisted projection, never private state.
export function publicRecord(projection){
 if(!projection||typeof projection.game!=="string"||!Number.isSafeInteger(projection.revision)||projection.revision<0||!projection.view||!projection.scores)throw new Error("Invalid public projection");
 return {game:projection.game,revision:projection.revision,payload:JSON.stringify({status:projection.status,scores:projection.scores,view:projection.view})};
}
export function nextPublicRecord(current,projection){
 const next=publicRecord(projection);
 if(current&&(current.game!==next.game||!Number.isSafeInteger(current.revision)||current.revision>=next.revision))return;
 return next;
}
export function readPublicRecord(record){
 if(!record||typeof record.payload!=="string")return;
 try{const p=JSON.parse(record.payload);if(p?.view&&p?.scores)return {...p,game:record.game,revision:record.revision}}catch{}
}
export function displayModel(record,team){
 const p=readPublicRecord(record);if(!p)return;
 const ranking=Object.entries(p.scores).sort((a,b)=>b[1]-a[1]).map(([id,score])=>({id,score}));
 return {game:p.game,revision:p.revision,phase:p.view.phase,turn:p.view.turn,activeTeam:p.view.activeTeam??null,winner:p.view.winner??null,ranking,ownScore:team&&Object.hasOwn(p.scores,team)?p.scores[team]:null};
}
