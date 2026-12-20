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
// Speed answer timing cannot be trusted from existing string-only submissions.
export function submissionPath(code,game,turn,uid){
 if(typeof code!=="string"||!/^[A-Z0-9]{6}$/.test(code)||game!=="speed-quiz"||!Number.isSafeInteger(turn)||turn<1||typeof uid!=="string"||!uid||[".","#","$","[","]","/"].some(ch=>uid.includes(ch)))throw new Error("Invalid submission address");
 return "submissions/"+code+"/"+game+"/"+turn+"/"+uid;
}

// RTDB drops empty arrays/maps and null children. Encode the private engine record
// as one JSON string so round state survives reload and transaction retries.
export function encodePrivateRecord(record){return JSON.stringify(record)}
export function decodePrivateRecord(value){
 if(typeof value!=="string")return;
 try{const record=JSON.parse(value);if(record?.session&&record?.scores&&record?.round)return record}catch{}
}

// Publish only an allowlisted projection. Retrying after an interrupted publish
// reads the authoritative private record instead of repeating a scoring action.
export async function syncPublicCompetition({read,transaction,code,uid}){
 if(typeof code!=="string"||!/^[A-Z0-9]{6}$/.test(code)||!uid)return;
 const record=decodePrivateRecord(await read("privateGames/"+code+"/competition"));
 if(!record||record.hostUid!==uid)return;
 const engine=await loadCompetition(record.session.id);
 const projection=projectCompetitionRoom(engine,record);
 const path="rooms/"+code+"/competition";
 await read(path);
 return transaction(path,current=>nextPublicRecord(current,projection));
}
