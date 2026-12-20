import {listGames} from "./registry.js";

export function gameLabel(id) {
  return listGames({family:"competition"}).find(game => game.id === id)?.name ?? "Pertandingan";
}

export function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function teamLabel(names, id) {
  return Object.hasOwn(names, id) ? String(names[id]) : "Tim";
}

// A tie occupies the same place. In elimination, survival order takes priority over points.
export function standings(scores, survivalOrder = null) {
  const entries = Object.entries(scores);
  if (survivalOrder) {
    const order = new Map(survivalOrder.map((id, index) => [id, index]));
    entries.sort(([a], [b]) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity));
  } else entries.sort((a,b) => b[1] - a[1]);
  let rank;
  return entries.map(([id, score], index) => {
    if (survivalOrder || index === 0 || entries[index-1][1] !== score) rank = index + 1;
    return {id, score, rank};
  });
}

export function rankingList(rows, names, team, elimination = false) {
  const list = element("ol", "", "pearl-live-ranking");
  for (const {id, score, rank} of rows) {
    const item = element("li");
    item.value = rank;
    item.dataset.rank = String(rank);
    if (id === team) item.setAttribute("aria-current", "true");
    const text = teamLabel(names, id) + (id === team ? " · Anda" : "");
    item.append(element("span", text), element("strong", elimination ? (rank === 1 ? "Juara" : "Gugur") : String(score)));
    list.append(item);
  }
  return list;
}

export function renderResults(root, {
  game, scores, winners = [], names = {}, team = null, projector = false, title = "",
  eliminated = [], stats = {}
}) {
  const survival = game === "elimination-quiz";
  const order = survival ? [...winners, ...eliminated.slice().reverse()] : null;
  const rows = standings(scores, order);
  const section = element("section", "", "pearl-live-display pearl-results" + (projector ? " pearl-projector" : ""));
  section.append(element("p", title || "HASIL AKHIR", "pearl-arena-label"), element("h2", gameLabel(game)));
  const podium = element("div", "", "podium");
  if (rows.length) {
    const champions = winners.length ? winners : rows.filter(row => row.rank === 1).map(row => row.id);
    const heading = champions.length > 1 ? "Juara bersama: " : "Juara: ";
    podium.append(element("h3", heading + champions.map(id => teamLabel(names, id)).join(" · "), "pearl-champions"));
    const grid = element("div", "", "podium-grid");
    // Keep the podium compact even with dozens of tied teams. Every champion is listed above.
    for (const {id, rank, score} of rows.slice(0,3)) {
      const card = element("div", "", "pod p"+rank);
      card.append(element("small", "Peringkat " + rank), element("strong", teamLabel(names,id)),
        element("b", survival ? (rank === 1 ? "Bertahan" : "Gugur") : score + " poin"));
      const stat = stats[id];
      if (stat) card.append(element("small", (stat.correct ?? 0)+" benar · "+(stat.wrong ?? 0)+" salah · "+(stat.buzzes ?? 0)+" buzz"));
      grid.append(card);
    }
    podium.append(grid);
  } else podium.append(element("p", "Tidak ada tim pada akhir pertandingan."));
  section.append(podium);
  if (rows.length) section.append(element("h3", "Klasemen akhir"), rankingList(rows, names, team, survival));
  root.replaceChildren(section);
}
