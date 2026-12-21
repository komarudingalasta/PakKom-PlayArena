import {configureCompetition} from "./competition-config.js";
import {encodePrivateRecord,decodePrivateRecord,syncPublicCompetition} from "./competition-online.js";
export async function initializeOnlineCompetition({read,transaction,code,uid,game,options}){
 if(typeof code!=="string"||!/^[A-Z0-9]{6}$/.test(code)||!uid)return;
 const room=await read("rooms/"+code);
 if(!room||(room.game&&room.game!==game)||room.hostUid!==uid||room.status==="finished"||room.locked!==true||room.buzzer?.open)return;
 const teams=Object.entries(room.teams??{}).sort(([a,x],[b,y])=>(x.joinedAt??0)-(y.joinedAt??0)||a.localeCompare(b)).filter(([id,t])=>t.ownerUid===id&&!room.expelled?.[id]).map(([id])=>id);
 if(teams.length<2)return;
 const session=await configureCompetition(game,teams,options);
 if(!session)return;
 const path="privateGames/"+code+"/competition";
 const existing=await read(path);
 if(existing!=null)return;
 const record={hostUid:uid,session,scores:Object.fromEntries(teams.map(id=>[id,0])),round:room.round,status:"active"};
 const result=await transaction(path,current=>current==null?encodePrivateRecord(record):undefined);
 if(!result?.committed)return;
 return {initialized:true,publication:await syncPublicCompetition({read,transaction,code,uid})};
}
export async function loadHostCompetition({read,code,uid}){
 if(typeof code!=="string"||!/^[A-Z0-9]{6}$/.test(code)||!uid)return;
 const record=decodePrivateRecord(await read("privateGames/"+code+"/competition"));
 if(record?.hostUid===uid)return record;
}
