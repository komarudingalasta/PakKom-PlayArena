import {submissionPath} from "./competition-online.js";
export async function sendSpeedAnswer({write,serverTimestamp,code,turn,uid,answer}){
 if(typeof answer!=="string"||!answer.trim()||answer.length>512)throw new Error("Jawaban tidak valid");
 return write(submissionPath(code,"speed-quiz",turn,uid),{answer,at:serverTimestamp()});
}
export function collectSpeedAnswers(state,submissions){
 if(state?.phase!=="evaluated"||!Number.isFinite(state.openedAt)||!Number.isFinite(state.closedAt)||!Number.isFinite(state.until))throw new Error("Soal belum ditutup");
 const answers={};
 for(const uid of state.teams){
  if(!Object.hasOwn(submissions??{},uid))continue;
  const a=submissions[uid];
  if(typeof a?.answer!=="string"||!a.answer.trim()||a.answer.length>512||!Number.isFinite(a.at)||a.at<state.openedAt||a.at>=state.until||a.at>state.closedAt)continue;
  Object.defineProperty(answers,uid,{value:{answer:a.answer,at:a.at},enumerable:true,writable:true,configurable:true});
 }
 return {...state,answers};
}
