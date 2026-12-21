// Transfer of Power: the linked dashboard.
// Picking a school (extras.js -> drawSchool) calls updateDashboard(id), which redraws
// the stat strip, the transfer web and the in/out flow. Also here: clicking a conference
// in the hero flow diagram, "Keys to the game", viewing options and keyboard help.

const T = EXTRA.teams;
const teamName = id => (T[id] ? T[id].name : "Unknown");
const isMajorIn = (id, season) => { const t = T[id]; return t && t.s[season] ? t.s[season][1] === 1 : null; };
const inSelect = id => !!document.querySelector(`#school option[value="${id}"]`);
const shortName = id => { const t = T[id]; if (!t) return "?"; return t.name.length <= 11 ? t.name : (t.ab || t.name.slice(0, 10)); };

// Jump to a school from anywhere (web, feeder list): same path as the jersey buttons
function selectSchool(id, { scroll = false } = {}) {
  if (!inSelect(id)) return;
  const sel = document.getElementById("school");
  sel.value = String(id);
  if (typeof markB10 === "function") markB10();
  schoolDrawn = true;
  drawSchool();
  if (scroll) document.getElementById("explorer").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

function updateDashboard(id) {
  const out = EXTRA.moves.filter(m => String(m[1]) === String(id));
  const inn = EXTRA.moves.filter(m => String(m[2]) === String(id));
  drawStrip(id, out, inn);
  drawFlow(id, out, inn);
  drawWeb(id, out, inn);
}

// ---------- Stat strip: four numbers for the selected school ----------
function drawStrip(id, out, inn) {
  const t = T[id];
  const last = Object.keys(t.s).map(Number).sort((a, b) => b - a)[0];
  const [conf, major, rating] = t.s[last];
  const upOut = out.filter(m => isMajorIn(m[2], m[0]) === true).length;
  const midIn = inn.filter(m => isMajorIn(m[1], m[5]) === false).length;
  const net = inn.length - out.length;
  const cell = (num, label) => `<div class="ss-cell"><span class="ss-num">${num}</span><span class="ss-lab">${label}</span></div>`;
  document.getElementById("school-strip").innerHTML =
    `<div class="ss-team" style="--team:${t.c || "#333"}"><b>${t.name}</b><span>${conf} · ${major ? "major" : "mid-major"}</span></div>` +
    cell(out.length, `left since 2019 · ${upOut} for a major`) +
    cell(inn.length, `arrived · ${midIn} from mid-majors`) +
    cell((net > 0 ? "+" : "") + net, "net transfers") +
    cell(rating == null ? "–" : rating.toFixed(1), `rating in ${seasonLabel(last)}`);
}

// ---------- In/out flow: arrivals -> school -> departures ----------
function drawFlow(id, out, inn) {
  const svg = document.getElementById("flow-svg");
  svg.innerHTML = "";
  const t = T[id];
  const groups = (list, idx, seasonIdx) => {
    let maj = 0, mid = 0;
    list.forEach(m => { const k = isMajorIn(m[idx], m[seasonIdx]); if (k === true) maj++; else if (k === false) mid++; });
    return { maj, mid };
  };
  const gi = groups(inn, 1, 5), go = groups(out, 2, 0);
  const k = Math.min(8, 150 / Math.max(1, gi.maj + gi.mid, go.maj + go.mid));   // px per player, same both sides
  const narrow = matchMedia("(max-width: 640px)").matches;   // phones get a narrower drawing so text stays 12px+
  const W = narrow ? 360 : 520, cx = W / 2, top = 24, edge = narrow ? 104 : 120;
  svg.setAttribute("viewBox", `0 0 ${W} 200`);
  const ink = css("--ink"), ink2 = css("--ink-2");
  const team = t.c || "#333";
  const totalIn = (gi.maj + gi.mid) * k, totalOut = (go.maj + go.mid) * k;
  const hMid = Math.max(totalIn, totalOut, 24);
  const yMid = top + (150 - hMid) / 2;
  svgEl("rect", { x: cx - 9, y: yMid, width: 18, height: hMid, rx: 3, fill: team }, svg);
  const lab = svgEl("text", { x: cx, y: top + 150 + 22, "text-anchor": "middle", fill: ink, "font-size": 15, "font-weight": 700 }, svg);
  lab.textContent = t.name;
  const side = (g, dir) => {   // dir -1 = arrivals on the left, +1 = departures on the right
    const rows = [["mid", g.mid, "--mid", "mid-majors"], ["maj", g.maj, "--major", "majors"]];
    let y = top, yc = yMid + (hMid - (g.maj + g.mid) * k) / 2;
    rows.forEach(([key, n, color, word]) => {
      const h = n * k;
      const xEdge = dir < 0 ? edge : W - edge;
      if (n > 0) {
        const xa = dir < 0 ? xEdge + 10 : cx + 9, xb = dir < 0 ? cx - 9 : xEdge - 10;
        const y0a = dir < 0 ? y : yc, y1a = dir < 0 ? y + h : yc + h;
        const y0b = dir < 0 ? yc : y, y1b = dir < 0 ? yc + h : y + h;
        const mx = (xa + xb) / 2;
        svgEl("path", { d: `M${xa},${y0a} C${mx},${y0a} ${mx},${y0b} ${xb},${y0b} L${xb},${y1b} C${mx},${y1b} ${mx},${y1a} ${xa},${y1a} Z`,
          fill: css(color), "fill-opacity": 0.55, class: key === "mid" ? "flow-mid" : "flow-major" }, svg);
        svgEl("rect", { x: dir < 0 ? xEdge : xEdge - 10, y, width: 10, height: Math.max(h, 2), rx: 2, fill: css(color), class: key === "mid" ? "flow-mid" : "flow-major" }, svg);
      }
      const tx = svgEl("text", { x: dir < 0 ? xEdge - 8 : xEdge + 8, y: y + Math.max(h, 12) / 2 + 5, "text-anchor": dir < 0 ? "end" : "start", fill: n ? ink : ink2, "font-size": 14 }, svg);
      tx.innerHTML = `<tspan font-weight="700">${n}</tspan> ${narrow ? "" : (dir < 0 ? "from " : "to ")}${word}`;
      y += Math.max(h, 14) + 18; yc += h;
    });
  };
  side(gi, -1); side(go, 1);
  const head = (x, txt, anchor) => { const e = svgEl("text", { x, y: 14, "text-anchor": anchor, fill: ink2, "font-size": 13, "font-weight": 700 }, svg); e.textContent = txt; };
  head(8, narrow ? "ARRIVED FROM" : "ARRIVED", "start"); head(W - 8, narrow ? "LEFT FOR" : "LEFT", "end");
  svg.setAttribute("aria-label", `${t.name} since 2019: ${gi.mid} arrived from mid-majors and ${gi.maj} from majors; ${go.maj} left for majors and ${go.mid} for mid-majors.`);
}

// ---------- Transfer web: the selected school in the middle, partners around it ----------
let webNodes = [];
function drawWeb(id, out, inn) {
  const svg = document.getElementById("web-svg");
  svg.innerHTML = "";
  const narrow = matchMedia("(max-width: 640px)").matches;
  const partners = {};
  inn.forEach(m => { const p = (partners[m[1]] = partners[m[1]] || { id: m[1], in: 0, out: 0, season: m[5] }); p.in++; });
  out.forEach(m => { const p = (partners[m[2]] = partners[m[2]] || { id: m[2], in: 0, out: 0, season: m[0] }); p.out++; });
  const byCount = (a, b) => (b.in + b.out) - (a.in + a.out) || teamName(a.id).localeCompare(teamName(b.id));
  const all = Object.values(partners);
  // Two columns: schools it mostly took players from (left), schools it mostly lost players to (right)
  const CAP = 13;
  const leftAll = all.filter(p => p.in >= p.out).sort(byCount), rightAll = all.filter(p => p.in < p.out).sort(byCount);
  const left = leftAll.slice(0, CAP), right = rightAll.slice(0, CAP);
  const extra = all.length - left.length - right.length;
  const rowH = narrow ? 30 : 30, rows = Math.max(left.length, right.length, 5);
  const W = narrow ? 360 : 640, H = 50 + rows * rowH + (extra ? 24 : 6);
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const cx = W / 2, cy = 40 + (rows * rowH) / 2;
  const xL = narrow ? 96 : 190, xR = W - xL;
  const col = (arr, x) => arr.forEach((p, i) => { p.x = x; p.y = 40 + rowH / 2 + (i + (rows - arr.length) / 2) * rowH; });
  col(left, xL); col(right, xR);
  const list = [...left, ...right];
  const ink = css("--ink"), ink2 = css("--ink-2"), ink3 = css("--ink-3");
  const gEdges = svgEl("g", {}, svg), gNodes = svgEl("g", {}, svg);
  const major = p => isMajorIn(p.id, p.season) === true;
  list.forEach(p => {
    const n = p.in + p.out, mx = (cx + p.x) / 2;
    svgEl("path", { d: `M${cx},${cy} C${mx},${cy} ${mx},${p.y} ${p.x},${p.y}`, fill: "none", stroke: p.in >= p.out ? ink2 : ink3,
      "stroke-width": 1.2 + 1.4 * n, "stroke-opacity": 0.5, "stroke-dasharray": p.in >= p.out ? "" : "6 5" }, gEdges);
  });
  webNodes = [];
  list.forEach(p => {
    const n = p.in + p.out, r = 5 + 2.2 * Math.sqrt(n);
    const ok = inSelect(p.id), onRight = p.x > cx;
    const g = svgEl("g", { class: "web-node" + (ok ? "" : " web-off"), role: ok ? "button" : "img",
      "aria-label": `${teamName(p.id)} (${major(p) ? "major" : "mid-major"}): ${p.in} arrived from here, ${p.out} left for here.${ok ? " Press Enter to jump to it." : ""}` }, gNodes);
    // generous invisible hit area covering the dot and the name
    svgEl("rect", { x: onRight ? p.x - 12 : p.x - (narrow ? 92 : 170), y: p.y - rowH / 2 + 2, width: narrow ? 104 : 182, height: rowH - 4, fill: "transparent" }, g);
    svgEl("circle", { cx: p.x, cy: p.y, r, class: major(p) ? "node-major" : "node-mid", stroke: css("--bg"), "stroke-width": 2 }, g);
    const tx = svgEl("text", { x: p.x + (onRight ? r + 6 : -r - 6), y: p.y + 4.5, "text-anchor": onRight ? "start" : "end", fill: ink, "font-size": 13 }, g);
    tx.textContent = (narrow ? shortName(p.id) : teamName(p.id)) + (n > 1 ? ` ×${n}` : "");
    if (!narrow && tx.getComputedTextLength && tx.getComputedTextLength() > 150) tx.textContent = shortName(p.id) + (n > 1 ? ` ×${n}` : "");
    const tt = svgEl("title", {}, g); tt.textContent = `${teamName(p.id)}: ${p.in} in, ${p.out} out`;
    if (ok) {
      g.addEventListener("click", () => selectSchool(p.id));
      g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); selectSchool(p.id); } });
      webNodes.push(g);
    }
  });
  // the selected school in the middle
  const t = T[id];
  const c = svgEl("g", { class: "web-center", tabindex: 0, role: "img", "aria-label": `${t.name}. ${all.length} partner schools. Use the arrow keys to move between them.` }, gNodes);
  svgEl("circle", { cx, cy, r: narrow ? 28 : 34, fill: t.c || "#333", stroke: t.c2 || css("--bg"), "stroke-width": 4 }, c);
  const fg = contrast(t.c || "#333333", "#ffffff") >= 4.5 ? "#fff" : "#111";
  const ct = svgEl("text", { x: cx, y: cy + 6, "text-anchor": "middle", fill: fg, "font-size": narrow ? 15 : 17, "font-weight": 700 }, c);
  ct.textContent = t.ab || t.name.slice(0, 5);
  const note = (x, txt, anchor) => { const e = svgEl("text", { x, y: 18, "text-anchor": anchor, fill: ink2, "font-size": 12, "font-weight": 700, "letter-spacing": ".04em" }, svg); e.textContent = txt; };
  note(8, "MOSTLY ARRIVED FROM", "start"); note(W - 8, "MOSTLY LEFT FOR", "end");
  if (extra) { const e = svgEl("text", { x: W / 2, y: H - 8, "text-anchor": "middle", fill: ink3, "font-size": 12 }, svg); e.textContent = `+${extra} more schools in the box scores below`; }
  if (!all.length) { const e = svgEl("text", { x: cx, y: cy + 56, "text-anchor": "middle", fill: ink2, "font-size": 14 }, svg); e.textContent = "No rotation-player transfers in or out since 2019"; }
  // keyboard: arrow keys walk down the left column, then the right; Home returns to the center
  const order = [...webNodes];
  const move = (from, step) => { const i = order.indexOf(from); const nxt = order[(i + step + order.length) % order.length]; if (nxt) nxt.focus(); };
  c.addEventListener("keydown", ev => { if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(ev.key) && order.length) { ev.preventDefault(); order[0].focus(); } });
  order.forEach(g => {
    g.setAttribute("tabindex", "-1");
    g.addEventListener("keydown", ev => {
      if (ev.key === "ArrowRight" || ev.key === "ArrowDown") { ev.preventDefault(); move(g, 1); }
      if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") { ev.preventDefault(); move(g, -1); }
      if (ev.key === "Home" || ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); c.focus(); }
    });
  });
}

// ---------- Hero flow diagram: click a conference to list the schools that fed it ----------
let feederConf = null;
function showFeeders(conf) {
  feederConf = conf;
  const box = document.getElementById("feeders");
  const season = drainSeason;
  const rows = {};
  EXTRA.moves.forEach(m => {
    if (m[0] !== season) return;
    const to = T[m[2]], from = T[m[1]];
    if (!to || !to.s[season] || to.s[season][0] !== conf || to.s[season][1] !== 1) return;
    if (isMajorIn(m[1], m[5]) !== false) return;
    rows[m[1]] = (rows[m[1]] || 0) + 1;
  });
  const list = Object.entries(rows).sort((a, b) => b[1] - a[1] || teamName(a[0]).localeCompare(teamName(b[0])));
  const total = list.reduce((a, r) => a + r[1], 0);
  if (!total) { box.innerHTML = `<p class="feeders-hint">No mid-major rotation players moved to the ${conf} in ${seasonLabel(season)}.</p>`; return; }
  box.innerHTML = `<p class="feeders-title"><b>${conf}, ${seasonLabel(season)}:</b> ${total} ${total === 1 ? "player" : "players"} from ${list.length} mid-major ${list.length === 1 ? "school" : "schools"}</p>
    <div class="feeders-list">${list.map(([id, n]) =>
      `<button type="button" class="feeder" data-team="${id}" ${inSelect(id) ? "" : "disabled"}>${teamName(id)}${n > 1 ? ` <b>×${n}</b>` : ""}</button>`).join("")}</div>
    <p class="feeders-hint">Click a school to open it in the explorer.</p>`;
  box.querySelectorAll(".feeder:not([disabled])").forEach(b => b.addEventListener("click", () => selectSchool(b.dataset.team, { scroll: true })));
}
// make the conference ribbons and nodes clickable each time the diagram is drawn
function wireDrainClicks() {
  const svg = document.getElementById("drain-svg");
  if (!svg) return;
  svg.querySelectorAll("[data-conf]").forEach(el => {
    el.addEventListener("click", () => showFeeders(el.dataset.conf));
    el.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); showFeeders(el.dataset.conf); } });
  });
  if (feederConf) showFeeders(feederConf);
}

// ---------- Keys to the game (first visit), viewing options, keyboard help ----------
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked: fine */ } },
};
function setKeys(open) {
  document.getElementById("keys").hidden = !open;
  document.getElementById("keys-open").setAttribute("aria-expanded", String(open));
}
document.getElementById("keys-open").addEventListener("click", () => setKeys(document.getElementById("keys").hidden));
document.getElementById("keys-close").addEventListener("click", () => { setKeys(false); store.set("td-keys-seen", "1"); });
if (!store.get("td-keys-seen")) setKeys(true);

const PREFS = [["pref-patterns", "patterns"], ["pref-large", "large-text"], ["pref-calm", "calm"]];
function applyPrefs(redraw) {
  PREFS.forEach(([id, cls]) => document.documentElement.classList.toggle(cls, document.getElementById(id).checked));
  reduceMotion = document.getElementById("pref-calm").checked;
  if (redraw) { drawAll(); drawExtras(); if (schoolDrawn) drawSchool(); }
}
PREFS.forEach(([id, cls]) => {
  const box = document.getElementById(id);
  const saved = store.get("td-" + cls);
  box.checked = saved === null ? (cls === "calm" && reduceMotion) : saved === "1";
  box.addEventListener("change", () => { store.set("td-" + cls, box.checked ? "1" : "0"); applyPrefs(true); });
});
applyPrefs(false);

const help = document.getElementById("help-card");
document.addEventListener("keydown", ev => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (ev.key === "?" && !typing) { help.hidden = !help.hidden; ev.preventDefault(); }
  else if (ev.key === "Escape") { help.hidden = true; setKeys(false); document.getElementById("viewing").open = false; }
  else if ((ev.key === "p" || ev.key === "P") && !typing && !ev.ctrlKey && !ev.metaKey) {
    const b = document.getElementById("pref-patterns"); b.checked = !b.checked; b.dispatchEvent(new Event("change"));
  }
});

// the hero diagram was first drawn before this file loaded
wireDrainClicks();
