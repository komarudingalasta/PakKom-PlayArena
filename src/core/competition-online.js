import {loadCompetition} from "./competition.js";
import {reduceCompetitionRoom,projectCompetitionRoom} from "./competition-room.js";
// Inject Firebase operations; transaction callbacks must remain synchronous.
export async function commitHostAction({transaction,code,game,action,uid,now}){
 if(typeof code!=="string"||!/^[A-Z0-9]{6}$/.test(code)||!uid||!Number.isFinite(now))return;
 const engine=await loadCompetition(game);
 const result=await transaction("privateGames/"+code,current=>{
 if(current?.session?.id!==game)return;
 return reduceCompetitionRoom(engine,current,action,{uid,now});
 });
 if(!result?.committed)return;
 return projectCompetitionRoom(engine,result.snapshot.val());
}
// Public projection must be published separately with monotonic revision checks.
// Speed answer timing cannot be trusted from existing string-only submissions.
export function submissionPath(code,game,turn,uid){
 if(!/^[A-Z0-9]{6}$/.test(code)||game!=="speed-quiz"||!Number.isSafeInteger(turn)||turn<1||typeof uid!=="string"||!uid||/[.#$\\[\\]\\/]/.test(uid))throw new Error("Invalid submission address");
 return "submissions/"+code+"/"+game+"/"+turn+"/"+uid;
}
