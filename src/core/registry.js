export const catalog = Object.freeze([
  Object.freeze({id: "buzzer", family: "competition", name: "Buzzer Battle",
    load: () => import("../games/competition/buzzer.js")})
]);

export async function loadGame(id = "buzzer") {
  const game = catalog.find(item => item.id === id);
  if (!game) throw new Error("Permainan tidak tersedia.");
  const engine = await game.load();
  for (const method of ["claim", "judgeRoom", "undoRoom"]) {
    if (typeof engine[method] !== "function") throw new Error("Modul kompetisi tidak lengkap.");
  }
  return engine;
}
