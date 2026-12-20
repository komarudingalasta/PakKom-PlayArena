import {competitionIds,loadCompetition} from "./competition.js";
const families = Object.freeze({
  competition: ["Buzzer Battle", "Round Robin", "Throwing Question", "Speed Quiz", "Jeopardy", "Elimination Quiz"],
  "live-quiz": ["Multiple Choice", "True or False", "Multiple Answer", "Short Answer", "Matching Quiz", "Ordering Quiz"],
  "game-show": ["Millionaire Quiz", "Family 100", "Wheel of Fortune", "Deal or No Deal", "The Weakest Link", "Quiz Bingo"],
  educational: ["Guess the Picture", "Guess the Sound", "Word Scramble", "Memory Match", "Math Battle", "Puzzle Challenge"],
  engagement: ["Live Polling", "Word Cloud", "Lucky Draw", "Random Picker", "Ranking Challenge", "Scavenger Hunt"]
});
const implementations = Object.freeze({
  ...Object.fromEntries(competitionIds.map(id=>[id,{
    load:()=>loadCompetition(id),required:["transition","publicState","createState"]
  }])),
  buzzer: Object.freeze({
    load: () => import("../games/competition/buzzer.js"),
    required: Object.freeze(["claim", "judgeRoom", "undoRoom"])
  })
});
export const catalog = Object.freeze(Object.entries(families).flatMap(([family, names]) =>
  names.map(name => {
    const id = name === "Buzzer Battle" ? "buzzer" : name.toLowerCase().replaceAll(" ", "-");
    const implementation = Object.hasOwn(implementations, id) ? implementations[id] : null;
    return Object.freeze({id, family, name, available: Boolean(implementation),
      ...(implementation ? {load: implementation.load} : {})});
  })
));
export function listGames({family, availableOnly = false} = {}) {
  return catalog.filter(game => (!family || game.family === family) && (!availableOnly || game.available));
}
export async function loadGame(id = "buzzer") {
  const game = catalog.find(item => item.id === id);
  if (!game?.available) throw new Error("Permainan tidak tersedia.");
  const engine = await game.load();
  for (const method of implementations[id].required) {
    if (typeof engine[method] !== "function") throw new Error("Modul permainan tidak lengkap.");
  }
  return engine;
}
