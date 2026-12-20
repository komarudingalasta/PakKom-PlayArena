import {createCompetition} from "./competition.js";
export function configurationFor(id,teams,options={}){
 if(!Array.isArray(teams)||teams.length<2||teams.length>50||teams.some(t=>typeof t!=="string"||!t)||new Set(teams).size!==teams.length)throw new Error("Tim tidak valid");
 const config={teams:[...teams]};
 switch(id){
 case "round-robin":case "throwing-question":case "elimination-quiz":return config;
 case "speed-quiz":{
 const duration=options.duration??20;
 if(!Number.isInteger(duration)||duration<1||duration>120)throw new Error("Durasi harus 1–120 detik");
 return {...config,duration};
 }
 case "jeopardy":{
 const categories=options.categories??["Matematika","Sains","Umum"];
 const values=options.values??[100,200,300,400];
 if(!Array.isArray(categories)||!categories.length||categories.length>6||categories.some(x=>typeof x!=="string"||!x.trim()||x.length>60)||new Set(categories.map(x=>x.trim())).size!==categories.length||!Array.isArray(values)||!values.length||values.length>6||values.some(x=>!Number.isSafeInteger(x)||x<1||x>100000)||new Set(values).size!==values.length)throw new Error("Papan soal tidak valid");
 return {...config,cells:categories.flatMap((category,i)=>values.map((points,j)=>({id:"c"+i+"q"+j,category:category.trim(),points})))};
 }
 default:throw new Error("Permainan tidak tersedia");
 }
}
export async function configureCompetition(id,teams,options){return createCompetition(id,configurationFor(id,teams,options))}
export function hostActions(session){
 const {id,state:s}=session;
 if(s.phase==="finished")return [];
 if(s.phase==="ready")return id==="jeopardy"?["select"]:["open"];
 if(s.phase==="open")return id==="speed-quiz"?["close"]:id==="elimination-quiz"?["eliminate"]:["judge"];
 if(s.phase==="evaluated")return id==="speed-quiz"&&session.settledTurn!==s.turn?["settle"]:["next"];
 return [];
}
