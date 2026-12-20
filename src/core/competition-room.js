import {advanceCompetitionSync,judgeCompetitionSync,settleSpeedQuiz} from "./competition.js";
import {hostActions} from "./competition-config.js";
// Pure reducer for a host-only private room record; public projection is separate.
export function reduceCompetitionRoom(engine,room,action,context){
 if(!room?.session||!room.scores||!room.round||!room.hostUid||context?.uid!==room.hostUid||room.status==="finished")return;
 const s=room.session;
 if(!action||action.game!==s.id||action.sessionRevision!==s.revision)return;
 if(action.type==="finish"){
 if(action.turn!==s.state.turn||!(s.state.phase==="ready"||(s.state.phase==="evaluated"&&(s.id!=="speed-quiz"||s.settledTurn===s.state.turn)))||s.id==="elimination-quiz")return;
 return {...room,status:"finished",session:{...s,revision:s.revision+1,state:{...s.state,phase:"finished"}}};
 }
 if(!hostActions(s).includes(action.type))return;
 const ctx={...context,hostUid:room.hostUid};
 let result;
 if(action.type==="judge")result=judgeCompetitionSync(engine,s,action,ctx,room.scores,room.round);
 else if(action.type==="settle")result=settleSpeedQuiz(s,action,ctx,room.scores,room.round,action.acceptedAnswer);
 else {
 const session=advanceCompetitionSync(engine,s,action,ctx);
 if(session)result={session,scores:room.scores};
 }
 if(!result)return;
 const {session,scores}=result;
 return {...room,session,scores,status:session.state.phase==="finished"?"finished":"active",lastDecision:result.decision??result.decisions??null};
}
export function projectCompetitionRoom(engine,room){
 const {session,scores,status}=room;
 const view=engine.publicState(session.state);
 if(status==="finished"&&session.id!=="elimination-quiz"){
 const best=Math.max(...Object.values(scores));
 view.winners=Object.keys(scores).filter(t=>scores[t]===best);
 view.winner=view.winners.length===1?view.winners[0]:null;
 }
 return {game:session.id,revision:session.revision,status,scores:{...scores},view};
}
