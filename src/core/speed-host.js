import {commitHostAction,decodePrivateRecord,encodePrivateRecord,syncPublicCompetition} from "./competition-online.js";
import {collectSpeedAnswers} from "./speed-submissions.js";
import {loadCompetition} from "./competition.js";
import {reduceCompetitionRoom} from "./competition-room.js";
export async function dispatchSpeedHost({read,write,transaction,code,uid,action,now}){
 if(!/^[A-Z0-9]{6}$/.test(code)||!uid||action.game!=="speed-quiz")return;
 const path="privateGames/"+code+"/competition",window="windows/"+code;
 const record=decodePrivateRecord(await read(path));
 if(record?.hostUid!==uid||record.session.id!==action.game||record.session.revision!==action.sessionRevision||record.session.state.turn!==action.turn)return;
 if(action.type==="settle"){
 const submissions=await read("submissions/"+code+"/speed-quiz/"+action.turn);
 const engine=await loadCompetition(action.game);
 const result=await transaction(path,current=>{
 const r=decodePrivateRecord(current);
 if(r?.hostUid!==uid||r.session.revision!==action.sessionRevision||r.session.state.phase!=="evaluated")return;
 const state=collectSpeedAnswers(r.session.state,submissions);
 const next=reduceCompetitionRoom(engine,{...r,session:{...r.session,state}},action,{uid,now});
 if(next)return encodePrivateRecord(next);
 });
 if(!result?.committed)return;
 }else{
 const result=await commitHostAction({read,transaction,code,uid,game:action.game,action,now});
 if(!result)return;
 if(action.type==="open")await write(window,{game:action.game,turn:String(action.turn),until:result.view.until-1});
 if(action.type==="close")await write(window,null);
 }
 await syncPublicCompetition({read,transaction,code,uid});
 return true;
}
