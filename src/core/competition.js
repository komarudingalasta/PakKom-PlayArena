const loaders=Object.freeze({
 "round-robin":()=>import("../games/competition/round-robin.js"),
 "throwing-question":()=>import("../games/competition/throwing-question.js"),
 "speed-quiz":()=>import("../games/competition/speed-quiz.js"),
 jeopardy:()=>import("../games/competition/jeopardy.js"),
 "elimination-quiz":()=>import("../games/competition/elimination-quiz.js")
});
export const competitionIds=Object.freeze(Object.keys(loaders));
export async function loadCompetition(id){
 if(!Object.hasOwn(loaders,id))throw new Error("Unknown competition engine");
 const engine=await loaders[id]();
 for(const key of ["createState","transition","publicState"])if(typeof engine[key]!=="function")throw new Error("Invalid competition engine");
 return engine;
}
export async function createCompetition(id,config){
 const engine=await loadCompetition(id);
 const state=engine.createState(config);
 if(!state)throw new Error("Invalid competition configuration");
 return {id,state,revision:0};
}
export async function advanceCompetition(session,action,context){
 if(!session||!action||action.game!==session.id||action.sessionRevision!==session.revision)return;
 const engine=await loadCompetition(session.id);
 const state=engine.transition(session.state,action,context);
 if(state)return {...session,state,revision:session.revision+1};
}
export async function competitionView(session){
 const engine=await loadCompetition(session.id);
 return {id:session.id,revision:session.revision,...engine.publicState(session.state)};
}
