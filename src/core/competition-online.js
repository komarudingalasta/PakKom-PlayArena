import {loadCompetition} from "./competition.js";
import {nextPublicRecord} from "./competition-public.js";
import {reduceCompetitionRoom,projectCompetitionRoom} from "./competition-room.js";
// Inject Firebase operations; transaction callbacks must remain synchronous.
export async function commitHostAction({read,transaction,code,game,action,uid,now}){
 if(typeof code!=="string"||!/^[A-Z0-9]{6}$/.test(code)||!uid||!Number.isFinite(now))return;
 const engine=await loadCompetition(game);
 const path="privateGames/"+code+"/competition";
 if(read)await read(path);
 const result=await transaction(path,current=>{
 if(current===null)return null;
 const record=decodePrivateRecord(current);
 if(record?.session?.id!==game)return;
 const next=reduceCompetitionRoom(engine,record,action,{uid,now});
 if(next)return encodePrivateRecord(next);
 });
 if(!result?.committed)return;
 const saved=decodePrivateRecord(result.snapshot.val());
 if(!saved)return;
 return projectCompetitionRoom(engine,saved);
}
// Public projection must be published separately with monotonic revision checks.
// Each Speed Quiz turn has a distinct, write-once UID path.
export function submissionPath(code,game,turn,uid){
 if(typeof code!=="string"||!/^[A-Z0-9]{6}$/.test(code)||game!=="speed-quiz"||!Number.isSafeInteger(turn)||turn<1||typeof uid!=="string"||!uid||[".","#","$","[","]","/"].some(ch=>uid.includes(ch)))throw new Error("Invalid submission address");
 return "submissions/"+code+"/"+game+"/"+turn+"/"+uid;
}

// RTDB drops empty arrays/maps and null children. Encode the private engine record
// as one JSON string so round state survives reload and transaction retries.
export function encodePrivateRecord(record){
 const {id:game,revision,state}=record.session;
 const speed=game==="speed-quiz" && state.phase==="evaluated";
 const settled=speed && record.session.settledTurn===state.turn;
 return {game,revision,phase:settled?"settled":state.phase,turn:state.turn,status:record.status,
   ...(speed&&!settled?{closedAt:{".sv":"timestamp"}}:{}),
   until:state.phase==="open" ? state.until??0 : 0,payload:JSON.stringify(record)};
}
export function decodePrivateRecord(value){
 if(typeof value?.payload!=="string")return;
 try{
   const record=JSON.parse(value.payload);
   if(!record?.session?.state||!record.scores||!record.round)return;
   const expected=encodePrivateRecord(record);
   if(!Object.keys(expected).every(k=>k==="closedAt"||expected[k]===value[k]))return;
   // Include answers accepted between the host click and the actual server commit.
   if(expected.closedAt && Number.isFinite(value.closedAt))record.session.state.closedAt=value.closedAt;
   return record;
 }catch{}
}

export function publishFinal(current,projection,uid,timestamp){
 if(!current||current.hostUid!==uid||current.game!==projection.game||
    current.status==="finished"||projection.status!=="finished"||!timestamp)return;
 const competition=nextPublicRecord(current.competition,projection);
 if(!competition)return;
 return {...current,competition,locked:true,status:"finished",finishedAt:timestamp,
   buzzer:{open:false,countdown:0,question:current.buzzer?.question??0}};
}

// Publish only an allowlisted projection. Retrying after an interrupted publish
// reads the authoritative private record instead of repeating a scoring action.
export async function syncPublicCompetition({read,transaction,code,uid,serverTimestamp=()=>({".sv":"timestamp"})}){
 if(typeof code!=="string"||!/^[A-Z0-9]{6}$/.test(code)||!uid)return;
 const record=decodePrivateRecord(await read("privateGames/"+code+"/competition"));
 if(!record||record.hostUid!==uid)return;
 const engine=await loadCompetition(record.session.id);
 const projection=projectCompetitionRoom(engine,record);
 if(record.status==="finished"){
   const roomPath="rooms/"+code;
   return transaction(roomPath,current=>publishFinal(current,projection,uid,serverTimestamp()));
 }
 const path="rooms/"+code+"/competition";
 await read(path);
 return transaction(path,current=>nextPublicRecord(current,projection));
}
