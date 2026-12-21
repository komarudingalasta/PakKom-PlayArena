import {hostActions} from "./competition-config.js";
import {phaseLabel, showGameDetails} from "./competition-display.js";
import {element, gameLabel, rankingList, standings, teamLabel} from "./results.js";

export function renderHostControls(root, record, {names={}, dispatch, onProjector, onExit}) {
  const {session, scores} = record;
  const {id, state:s} = session;
  const name = team => teamLabel(names, team);
  const actions = hostActions(session);
  const status = element("p");
  status.setAttribute("role", "status");
  root.classList.add("pearl-live-display");
  root.replaceChildren(element("p", "KONTROL HOST", "pearl-arena-label"),
    element("h2", gameLabel(id)), phaseLabel(s));

  let busy = false;
  function button(label, type, extra={}) {
    const b = element("button", label);
    b.type = "button";
    b.dataset.action = type;
    if (type === "judge") b.dataset.correct = String(extra.correct);
    b.onclick = async () => {
      if (busy) return;
      busy = true;
      b.disabled = true;
      status.textContent = "";
      try {
        await dispatch({game:id, sessionRevision:session.revision, turn:s.turn, revision:s.revision, type,
          ...(typeof extra === "function" ? extra() : extra)});
      } catch (error) {
        status.textContent = error.message || "Gagal menjalankan aksi.";
      } finally {
        busy = false;
        b.disabled = false;
      }
    };
    return b;
  }
  const select = actions.includes("select")
    ? (label,cell) => button(label,"select",{id:cell.id, cellId:cell.id}) : null;
  showGameDetails(root, s, {names,select,game:id});
  for (const type of actions) {
    if (type === "select") continue;
    if (type === "judge") {
      const contenders = id === "jeopardy" ? Object.keys(scores) : [s.teams[s.index]];
      for (const team of contenders) {
        const pair = element("div", "", "pearl-judgement");
        pair.append(button(name(team)+" · Benar", type, {team,correct:true}),
          button(name(team)+" · Salah", type, {team,correct:false}));
        root.append(pair);
      }
    } else if (type === "eliminate") {
      for (const team of s.remaining) root.append(button("Eliminasi "+name(team), type, {team}));
    } else if (type === "settle") {
      const input = element("input");
      input.placeholder = "Kunci jawaban";
      input.setAttribute("aria-label", input.placeholder);
      input.autocomplete = "off";
      input.maxLength = 512;
      const submit = button("Selesaikan penilaian", type, () => {
        if (!input.value.trim()) { input.focus(); throw Error("Isi kunci jawaban terlebih dahulu."); }
        return {acceptedAnswer:input.value};
      });
      input.onkeydown = event => { if (event.key === "Enter" && !event.isComposing) submit.click(); };
      root.append(input, submit);
    } else root.append(button(({open:"Buka soal", close:"Tutup soal", next:"Soal berikutnya"})[type] ?? type, type));
  }
  const tools = element("div", "", "pearl-actions");
  const canFinish = id !== "elimination-quiz" && record.status !== "finished" &&
    (s.phase === "ready" || (s.phase === "evaluated" && (id !== "speed-quiz" || session.settledTurn === s.turn)));
  if (canFinish) {
    const finish = button("Akhiri Pertandingan", "finish");
    finish.id = "finish";
    tools.append(finish);
  }
  for (const [label, action, callback] of [["Proyektor","projector",onProjector], ["Keluar","exit",onExit]]) {
    if (!callback) continue;
    const tool = element("button", label);
    tool.type = "button";
    tool.dataset.action = action;
    tool.onclick = callback;
    tools.append(tool);
  }
  root.append(status, tools);
  if (id !== "elimination-quiz") root.append(element("h3", "Klasemen sementara", "pearl-ranking-title"),
    rankingList(standings(scores), names));
}
