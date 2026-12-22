import {readPublicRecord} from "./competition-public.js";
import {element, gameLabel, rankingList, renderResults, standings, teamLabel} from "./results.js";

const phases = {ready:"Siap", open:"Berlangsung", evaluated:"Penilaian", finished:"Selesai"};

export function phaseLabel(state) {
  return element("p", "Soal "+state.turn+" · "+(phases[state.phase] ?? "Menunggu"), "pearl-phase");
}

// Only the host supplies a select handler. Player and projector boards contain no controls.
export function showGameDetails(section, state, {names, team, select, game} = {}) {
  const name = id => teamLabel(names, id);
  const active = state.activeTeam ?? state.teams?.[state.index];
  if (active && state.phase !== "evaluated") {
    section.append(element("h3", active === team ? "Giliran Anda" : "Giliran "+name(active), "game-active-turn"));
    if (state.teams?.length) {
      const order = element("div", "", "game-turn-order");
      order.setAttribute("aria-label", "Urutan giliran");
      for (const id of state.teams) {
        const item = element("span", name(id)+(id===active ? " · Aktif" : ""));
        if(id===active) item.setAttribute("aria-current","true");
        order.append(item);
      }
      section.append(order);
    }
  }
  if (game === "throwing-question" && state.phase === "open" && active && state.attempted?.length) {
    const transfer = element("div", "", "game-transfer");
    transfer.setAttribute("aria-label", "Soal dialihkan");
    transfer.append(element("span", name(state.attempted.at(-1))+" · Sebelumnya"),
      element("span", "→", "game-transfer-arrow"),
      element("strong", name(active)+" · Penerima"));
    section.append(transfer);
  }
  if (state.attempted?.length) {
    section.append(element("p", "Sudah menjawab: "+state.attempted.map(name).join(" · "), "pearl-attempted"));
  }
  if (state.remaining) {
    if (team) section.append(element("h3", state.remaining.includes(team) ? "Anda masih bertahan" : "Anda sudah tereliminasi"));
    section.append(element("strong", state.remaining.length+" / "+(state.remaining.length+state.eliminated.length)+" tim bertahan", "game-survival-count"));
    section.append(element("p", "Bertahan ("+state.remaining.length+"): "+state.remaining.map(name).join(" · "), "pearl-status-list"));
    if (state.eliminated.length) {
      section.append(element("p", "Tereliminasi: "+state.eliminated.map(name).join(" · "), "pearl-eliminated"));
    }
  }
  if (!state.cells) return;
  const current = state.cells.find(c => c.id === state.active);
  if (current) section.append(element("h3", current.category+" · "+current.points+" poin"));
  const board = element("div", "", "pearl-board");
  board.setAttribute("role", "group");
  board.setAttribute("aria-label", "Papan kategori dan nilai");
  for (const cell of state.cells) {
    const label = cell.category+" · "+cell.points;
    const used = cell.used || state.used?.includes(cell.id);
    const item = select && !used ? select(label, cell) : element("span", label+(used ? " · Terpakai" : ""));
    if (used) item.classList.add("used");
    else if (cell.id === state.active) {
      item.classList.add("active");
      item.setAttribute("aria-current", "true");
    }
    board.append(item);
  }
  section.append(board);
}

export function renderCompetitionDisplay(root, record, {team=null, names={}, projector=false, title=""}={}) {
  const model = readPublicRecord(record);
  if (!model) { root.textContent="Menunggu pertandingan"; return; }
  const {game, view, scores} = model;
  if (model.status === "finished") {
    return renderResults(root, {game,scores,names,team,projector,title,eliminated:view.eliminated,
      winners:view.winners ?? (view.winner ? [view.winner] : [])});
  }
  const section = element("section", "", "pearl-live-display"+(projector ? " pearl-projector" : ""));
  section.setAttribute("aria-label", "Papan pertandingan");
  section.append(element("p", title || "COMPETITION ARENA", "pearl-arena-label"),
    element("h2", gameLabel(game)), phaseLabel(view));
  showGameDetails(section, view, {names,team,game});
  if (team && Object.hasOwn(scores, team)) section.append(element("p", "Skor Anda: "+scores[team], "pearl-own-score"));
  if (game !== "elimination-quiz") {
    section.append(element("h3", "Klasemen sementara", "pearl-ranking-title"), rankingList(standings(scores), names, team));
  }
  root.replaceChildren(section);
}
