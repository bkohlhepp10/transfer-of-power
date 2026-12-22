// Transfer of Power: the custom visuals that aren't regular charts.
// Uses EXTRA (made by build_extra.py) and DATA (made by build_data.py).
// Sections: hero drain diagram, guess-first, shrinking stars, school explorer, data tables, chapter links.

let reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;   // can be changed in Viewing options
const SVGNS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(el);
  return el;
}
const fmt = n => n.toLocaleString("en-US");

// ---------- Hero: the drain diagram ----------
// One ribbon per major conference, from "Mid-major programs" on the left.
// Ribbon thickness = players, on the SAME scale for every season, so 2019 vs 2026 is a fair comparison.
// Each moving dot is one player.
const CONFS = ["SEC", "Big 12", "ACC", "Big Ten", "Big East", "Pac-12"];
let drainSeason = 2026;
let drainTimer = null;

function drainCounts(season) {
  const rows = EXTRA.sankey[season].filter(r => r.from === "Mid-majors" && r.to !== "Mid-majors");
  const out = {};
  CONFS.forEach(c => { out[c] = 0; });
  rows.forEach(r => { out[r.to] = r.n; });
  return out;
}

function drawDrain(animate) {
  const svg = document.getElementById("drain-svg");
  if (!svg) return;
  if (drainTimer) cancelAnimationFrame(drainTimer);
  svg.innerHTML = "";
  animate = animate && !reduceMotion;
  // Phones get a narrower drawing so labels stay readable (12px or more)
  const narrowSvg = matchMedia("(max-width: 640px)").matches;   // same breakpoint as the CSS aspect-ratio
  const W = narrowSvg ? 420 : 900, H = 400, k = 2.45, gap = 12;     // k = pixels per player
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const fs = narrowSvg ? 16 : 16, fsBig = narrowSvg ? 16 : 18;
  const counts = drainCounts(drainSeason);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  // Right side: fixed slots sized for 2026, so nodes don't jump between seasons
  const slotN = drainCounts(2026);
  let y = 18;
  const slots = CONFS.map(c => {
    const h = Math.max(slotN[c] * k, 10);
    const s = { conf: c, top: y, h };
    y += h + gap;
    return s;
  });
  const usedH = y - gap - 18;
  const leftTop = 18 + (usedH - total * k) / 2;
  const xL = narrowSvg ? 104 : 190, xR = narrowSvg ? W - 118 : 690, nodeW = 14;

  const ink = css("--hero-ink"), ink2 = css("--hero-ink-2");
  const orange = "#f47230", blue = "#338ced";
  const gRibbons = svgEl("g", {}, svg);
  const gDots = svgEl("g", {}, svg);
  const gNodes = svgEl("g", {}, svg);

  // Left node
  svgEl("rect", { x: xL - nodeW, y: leftTop, width: nodeW, height: Math.max(total * k, 2), fill: orange, rx: 3, class: "pm-mid" }, gNodes);
  const lt = svgEl("text", { x: xL - nodeW - 12, y: leftTop + total * k / 2 - 8, "text-anchor": "end", fill: ink, "font-size": fsBig, "font-weight": 700 }, gNodes);
  lt.textContent = narrowSvg ? "Mid-" : "Mid-major";
  const lt2 = svgEl("text", { x: xL - nodeW - 12, y: leftTop + total * k / 2 + 14, "text-anchor": "end", fill: ink, "font-size": fsBig, "font-weight": 700 }, gNodes);
  lt2.textContent = narrowSvg ? "majors" : "programs";

  const paths = [];
  let cursor = leftTop;
  slots.forEach(s => {
    const n = counts[s.conf];
    const h = n * k;
    const y0 = cursor, y1 = cursor + h;
    cursor = y1;
    const r0 = s.top, r1 = s.top + h;
    const cx = (xL + xR) / 2;
    if (n > 0) {
      const d = `M${xL},${y0} C${cx},${y0} ${cx},${r0} ${xR},${r0} L${xR},${r1} C${cx},${r1} ${cx},${y1} ${xL},${y1} Z`;
      const rib = svgEl("path", { d, fill: orange, "fill-opacity": animate ? 0.15 : 0.75, class: "ribbon pm-mid", "data-conf": s.conf }, gRibbons);
      const t = svgEl("title", {}, rib);
      t.textContent = `${n} mid-major rotation players moved to the ${s.conf} in ${seasonLabel(drainSeason)}`;
      paths.push({ rib, n, y0, y1, r0, r1 });
    }
    // Right node (always drawn, so an empty conference reads as zero)
    const gc = svgEl("g", { class: "drain-conf", "data-conf": s.conf, tabindex: 0, role: "button",
      "aria-label": `${s.conf}: ${n} mid-major players in ${seasonLabel(drainSeason)}. Press Enter to list the schools they came from.` }, gNodes);
    svgEl("rect", { x: xR - 4, y: s.top - 4, width: (narrowSvg ? 118 : 200), height: Math.max(h, 10) + 8, fill: "transparent", class: "hit" }, gc);
    svgEl("rect", { x: xR, y: s.top, width: nodeW, height: Math.max(h, 2), fill: blue, rx: 3, opacity: n ? 1 : 0.4, class: "pm-major" }, gc);
    const label = svgEl("text", { x: xR + nodeW + 12, y: s.top + Math.max(h, 10) / 2 + 6, fill: n ? ink : ink2, "font-size": fs }, gc);
    label.innerHTML = `<tspan font-weight="700">${s.conf}</tspan>  ${n}`;
  });


  document.getElementById("drain-total").textContent = total;
  document.getElementById("drain-season").textContent = seasonLabel(drainSeason);
  svg.setAttribute("aria-label",
    `Flow diagram for the ${seasonLabel(drainSeason)} season: ${total} mid-major rotation players moved to a major conference. ` +
    CONFS.map(c => `${c} ${counts[c]}`).join(", ") + ".");
  if (typeof wireDrainClicks === "function") wireDrainClicks();

  if (!animate) return;

  // Dots: one per player, each runs along its ribbon once
  const bez = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  };
  const dots = [];
  paths.forEach(p => {
    for (let i = 0; i < p.n; i++) {
      const f = (i + 0.5) / p.n;                    // spread dots across the ribbon's width
      dots.push({
        a: p.y0 + f * (p.y1 - p.y0), b: p.r0 + f * (p.r1 - p.r0),
        delay: Math.random() * 1800, dur: 1300 + Math.random() * 500,
        el: svgEl("circle", { r: 3.4, fill: "#fff3e8", opacity: 0 }, gDots),
      });
    }
  });
  const cx = (xL + xR) / 2;
  const start = performance.now();
  function frame(now) {
    const t0 = now - start;
    let running = false;
    dots.forEach(d => {
      const t = (t0 - d.delay) / d.dur;
      if (t < 0) { running = true; return; }
      if (t >= 1) { d.el.setAttribute("opacity", 0); return; }
      running = true;
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      d.el.setAttribute("cx", bez(xL, cx, cx, xR, e));
      d.el.setAttribute("cy", bez(d.a, d.a, d.b, d.b, e));
      d.el.setAttribute("opacity", 0.95);
    });
    const progress = Math.min(1, t0 / 2600);
    paths.forEach(p => p.rib.setAttribute("fill-opacity", 0.15 + 0.6 * progress));
    if (running || progress < 1) drainTimer = requestAnimationFrame(frame);
  }
  drainTimer = requestAnimationFrame(frame);
}

function wireDrain() {
  const box = document.getElementById("drain");
  if (!box) return;
  box.querySelectorAll("[data-drain]").forEach(btn => btn.addEventListener("click", () => {
    box.querySelectorAll("[data-drain]").forEach(b => { b.classList.toggle("is-on", b === btn); b.setAttribute("aria-pressed", b === btn); });
    drainSeason = +btn.dataset.drain;
    drawDrain(true);
  }));
  document.getElementById("drain-replay").addEventListener("click", () => drawDrain(true));
  if (reduceMotion) document.getElementById("drain-replay").hidden = true;
  // Play once, the first time the diagram is on screen
  let played = false;
  drawDrain(false);
  new IntersectionObserver((entries, obs) => {
    if (entries[0].isIntersecting && !played) { played = true; drawDrain(true); obs.disconnect(); }
  }, { threshold: 0.4 }).observe(box);
}

// ---------- Guess first (chapter 05) ----------
function wireGuess() {
  const input = document.getElementById("guess-input");
  if (!input) return;
  const out = document.getElementById("guess-value");
  const result = document.getElementById("guess-result");
  const btn = document.getElementById("guess-btn");
  const { up, n } = EXTRA.guess;
  const real = Math.round((100 * up) / n);
  input.addEventListener("input", () => { out.textContent = input.value + "%"; });
  btn.addEventListener("click", () => {
    const g = +input.value;
    const diff = g - real;
    const verdict = Math.abs(diff) <= 5 ? "Spot on." : diff > 0 ? `You guessed ${diff} points too high.` : `You guessed ${-diff} points too low.`;
    result.innerHTML = `<b>${real}%</b>. Only ${up} of ${n} players who moved up from 2023 to 2026 scored more at the major program. Among similar players who stayed, <b>${EXTRA.stayed.more_stay}%</b> did. ${verdict}`;
    document.getElementById("guess").classList.add("revealed");
    btn.disabled = true;
    input.disabled = true;
  });
}

// ---------- Shrinking stars (chapter 05) ----------
// Star AREA is proportional to the value, so the picture shows the real ratio.
function starPath(cx, cy, R) {
  const r = R * 0.45;
  let d = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    d += (i ? "L" : "M") + (cx + rad * Math.cos(a)).toFixed(1) + "," + (cy + rad * Math.sin(a)).toFixed(1);
  }
  return d + "Z";
}
function drawStars() {
  const svg = document.getElementById("stars-svg");
  if (!svg) return;
  svg.innerHTML = "";
  const after = DATA.twist.find(r => r.era.startsWith("after"));
  const m = typeof twistMeasure === "string" ? twistMeasure : "ppg";
  const before = after[`${m}_before_move`], now = after[`${m}_after_move`];
  const unit = m === "ppg" ? "points" : "minutes";
  const stay = EXTRA.stayed[`${m}_stay`];
  const ink = css("--ink"), ink2 = css("--ink-2");
  const R = v => 58 * Math.sqrt(v / before);   // star AREA matches the value
  const t = (x, y, txt, size, color, weight) => {
    const el = svgEl("text", { x, y, "text-anchor": "middle", "font-size": size, fill: color, "font-weight": weight || 400 }, svg);
    el.textContent = txt;
  };
  const star = (cx, cy, v, color, cls, label) => {
    svgEl("path", { d: starPath(cx, cy, R(v)), fill: css(color), class: cls }, svg);
    t(cx, cy + 78, `${v.toFixed(1)} ${unit}`, 20, ink, 700);
    t(cx, cy + 99, label, isNarrow() ? 17 : 14, ink2);   // stays 12px+ on phones
  };
  star(95, 150, before, "--mid", "pm-mid", "at the mid-major");
  star(375, 64, stay, "--mid", "pm-mid", "similar players who stayed");
  star(375, 246, now, "--major", "pm-major", "players who moved up");
  const arrow = { stroke: ink2, "stroke-width": 3, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
  svgEl("path", { d: "M175 132 L268 88 M254 85 L268 88 L262 101", ...arrow }, svg);
  svgEl("path", { d: "M175 172 L268 216 M262 203 L268 216 L254 219", ...arrow }, svg);
  svg.setAttribute("aria-label", `Three stars sized by ${unit} per game, 2023–26: ${before.toFixed(1)} at the mid-major before the move. The next season, ${now.toFixed(1)} for the players who moved up and ${stay.toFixed(1)} for similar players who stayed.`);
}

// ---------- Small helpers for colors ----------
function hexToRgb(h) { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function luminance(h) {
  return hexToRgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
}
function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
function cssHex(name) {   // a CSS color variable as #rrggbb
  const v = css(name);
  if (v.startsWith("#")) return v.length === 4 ? "#" + [...v.slice(1)].map(c => c + c).join("") : v;
  const m = v.match(/\d+/g); return "#" + m.slice(0, 3).map(n => (+n).toString(16).padStart(2, "0")).join("");
}

// ---------- 01: one jersey per player ----------
// Out of every 20 rotation players, how many moved? (4.9% -> 1, 23.6% -> about 5)
const JERSEY = "M8 2h2.5a1.5 2 0 0 0 3 0H16l3.5 2.5-1.8 3.2-1.7-.9V22H8V6.8l-1.7.9L4.5 4.5z";
function drawJerseys() {
  const box = document.getElementById("jerseys");
  if (!box) return;
  const rows = [DATA.transfer_rate[0], DATA.transfer_rate[DATA.transfer_rate.length - 1]];
  box.innerHTML = rows.map(r => {
    const moved = Math.round((r.transfer_rate_pct / 100) * 20);
    const icons = Array.from({ length: 20 }, (_, i) =>
      `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${i < moved ? "moved" : "stay"}" d="${JERSEY}"/></svg>`).join("");
    return `<div class="jersey-row"><span class="jr-year">${seasonLabel(r.season)}</span><div class="jr-icons">${icons}</div>
      <span class="jr-count">${moved} of 20 moved</span></div>`;
  }).join("") + `<p class="jersey-key">Each jersey is one rotation player, out of every 20. Dark = transferred.</p>`;
}

// ---------- 07: arena seats, one per 100 fans ----------
const SEAT = "M5 3h14a2 2 0 0 1 2 2v7H3V5a2 2 0 0 1 2-2zM2 13h20v4H2zM4 17h3v4H4zM17 17h3v4h-3z";
function drawArena() {
  const box = document.getElementById("arena");
  if (!box) return;
  const last = DATA.attendance[DATA.attendance.length - 1];
  const total = 40;   // two rows of 20 seats = 4,000 fans
  const row = (label, sub, fans, cls) => {
    const n = Math.round(fans / 100);
    const seats = Array.from({ length: total }, (_, i) =>
      `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${i < n ? cls : "seat-empty"}" d="${SEAT}"/></svg>`).join("");
    return `<div class="arena-row"><span class="ar-lab">${label}<small>${sub}: ${Math.round(fans).toLocaleString("en-US")} fans</small></span><div class="ar-seats">${seats}</div></div>`;
  };
  box.innerHTML = row("Major conference", "median home game", last.major_median, "seat-major")
    + row("Mid-major", "median home game", last.midmajor_median, "seat-mid")
    + `<p class="arena-key">${seasonLabel(last.season)}. Each filled seat is 100 fans; each section holds 4,000.</p>`;
}

// ---------- Pick your school ----------
function seasonsOf(team) { return Object.keys(team.s).map(Number).sort((a, b) => a - b); }

function eraAverages() {
  // Average rating of major and mid-major teams in each season, for comparison lines
  const acc = {};
  Object.values(EXTRA.teams).forEach(t => {
    for (const s in t.s) {
      const [, major, rating] = t.s[s];
      if (rating == null) continue;
      const a = (acc[s] = acc[s] || { maj: [0, 0], mid: [0, 0] });
      const b = major ? a.maj : a.mid;
      b[0] += rating; b[1] += 1;
    }
  });
  const out = {};
  for (const s in acc) out[s] = { maj: acc[s].maj[0] / acc[s].maj[1], mid: acc[s].mid[0] / acc[s].mid[1] };
  return out;
}
let AVG = null;

function fillSchoolSelect() {
  const sel = document.getElementById("school");
  if (!sel) return;
  const list = Object.entries(EXTRA.teams)
    .filter(([, t]) => t.s[2026])
    .map(([id, t]) => ({ id, name: t.name, major: t.s[2026][1], conf: t.s[2026][0] }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const group = (label, items) => `<optgroup label="${label}">` +
    items.map(t => `<option value="${t.id}">${t.name} (${t.conf})</option>`).join("") + "</optgroup>";
  sel.innerHTML = group("Major conferences", list.filter(t => t.major)) + group("Mid-majors", list.filter(t => !t.major));
  const wis = list.find(t => t.name === "Wisconsin");
  if (wis) sel.value = wis.id;
  sel.addEventListener("change", () => { markB10(); drawSchool(); });

  // Big Ten jersey buttons, in each school's own colors (from the dataset)
  const row = document.getElementById("b10-row");
  if (row) {
    const b10 = list.filter(t => t.conf === "Big Ten");
    row.innerHTML = b10.map(t => {
      const tm = EXTRA.teams[t.id];
      const bg = tm.c || "#333333";
      const fg = contrast(bg, "#ffffff") >= 4.5 ? "#ffffff" : "#111111";
      const stripe = tm.c2 && tm.c2.toLowerCase() !== bg.toLowerCase() ? tm.c2 : fg;
      return `<button type="button" class="b10-btn" data-team="${t.id}" aria-pressed="false" title="${t.name}"
        style="background:${bg};color:${fg};--stripe:${stripe}">${tm.ab || t.name}<span class="sr-only"> (${t.name})</span></button>`;
    }).join("");
    row.querySelectorAll(".b10-btn").forEach(b => b.addEventListener("click", () => {
      sel.value = b.dataset.team; markB10(); schoolDrawn = true; drawSchool();
    }));
    markB10();
  }
}

function markB10() {
  const v = document.getElementById("school").value;
  document.querySelectorAll(".b10-btn").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.team === v)));
}

function drawSchool() {
  const sel = document.getElementById("school");
  if (!sel) return;
  AVG = AVG || eraAverages();
  const id = sel.value, team = EXTRA.teams[id];
  const yrs = seasonsOf(team);
  const name = team.name;
  const out = EXTRA.moves.filter(m => String(m[1]) === id);
  const inn = EXTRA.moves.filter(m => String(m[2]) === id);
  const isMajor = (tid, season) => { const t = EXTRA.teams[tid]; return t && t.s[season] ? t.s[season][1] === 1 : null; };
  const kind = (tid, season) => { const m = isMajor(tid, season); return m === null ? "other" : m ? "major" : "mid"; };
  const outUp = out.filter(m => kind(m[2], m[0]) === "major").length;
  const inFromMid = inn.filter(m => kind(m[1], m[5]) === "mid").length;
  const nowConf = team.s[2026] ? team.s[2026][0] : team.s[yrs[yrs.length - 1]][0];

  document.getElementById("school-summary").innerHTML =
    `<b>${name}</b> (${nowConf}) · Since 2019: <b>${out.length}</b> rotation players left, ` +
    `<b>${outUp}</b> of them for a major conference. <b>${inn.length}</b> arrived, <b>${inFromMid}</b> of them from mid-majors.`;

  // Rating over time vs the major and mid-major averages
  const traces = [
    { key: "maj", name: "Average major team", color: css("--major"), dash: "dot", width: 2 },
    { key: "mid", name: "Average mid-major", color: css("--mid"), dash: "dot", width: 2 },
  ].map(s => ({
    type: "scatter", mode: "lines", name: s.name, x: yrs, y: yrs.map(y => AVG[y] ? +AVG[y][s.key].toFixed(1) : null),
    line: { color: s.color, dash: s.dash, width: s.width }, hovertemplate: `${s.name}: %{y}<extra></extra>`,
  }));
  // The school's own color, if it stands out enough from the page (3:1); otherwise its second color, else ink
  const page = cssHex("--bg");
  const teamColor = [team.c, team.c2].find(c => c && contrast(c, page) >= 3) || css("--ink");
  document.querySelectorAll(".boxscore h3").forEach(h => h.style.setProperty("--team", teamColor));
  traces.push({
    type: "scatter", mode: "lines+markers", name, x: yrs, y: yrs.map(y => team.s[y][2]),
    line: { color: teamColor, width: 4 }, marker: { size: 8, color: teamColor, line: { color: css("--bg"), width: 2 } },
    customdata: yrs.map(y => [seasonLabel(y), team.s[y][0]]),
    hovertemplate: `<b>${name}</b> %{customdata[0]}<br>Rating %{y} (%{customdata[1]})<extra></extra>`,
  });
  const narrow = isNarrow();
  const last = yrs[yrs.length - 1];
  const band = nilBand(!narrow);
  Plotly.react("chart-school-rating", traces, baseLayout({
    margin: { r: narrow ? 12 : 150, t: narrow ? 56 : 16 },
    showlegend: narrow, legend: { orientation: "h", x: 0, y: 1.3, font: { color: css("--ink"), size: 12 } },
    xaxis: { range: [2016.6, 2026.4], dtick: (document.getElementById("chart-school-rating").clientWidth < 560 ? 2 : 1) },
    yaxis: { ticksuffix: "", zeroline: true, zerolinecolor: css("--rule"), title: { text: "Rating (points)", font: { size: 12 } } },
    shapes: band.shapes,
    annotations: narrow ? band.annotations : [...band.annotations,
      ...traces.map(t => ({ x: last, y: t.y[t.y.length - 1], xanchor: "left", xshift: 10, showarrow: false, text: t.name.replace("Average ", "Avg. "), font: { size: 12, color: css("--ink") } }))],
  }), CONFIG);
  document.getElementById("chart-school-rating").setAttribute("aria-label",
    `Line chart of ${name}'s schedule-adjusted rating by season, from ${team.s[yrs[0]][2]} in ${yrs[0]} to ${team.s[last][2]} in ${last}, compared with the average major and mid-major team.`);

  // Box scores: one row per player who left or arrived
  const row = (m, otherId, season) => {
    const k = kind(otherId, season);
    const t = EXTRA.teams[otherId];
    const tag = k === "major" ? `<span class="tag tag-major">major</span>` : k === "mid" ? `<span class="tag tag-mid">mid-major</span>` : "";
    const before = m[3], after = m[4];
    const cls = after > before ? "up2" : "down";
    return `<tr><td>${seasonLabel(m[0])}</td><td>${t ? t.name : "Unknown"} ${tag}</td>` +
      `<td class="pts ${cls}">${before.toFixed(1)} → ${after.toFixed(1)}</td></tr>`;
  };
  const rows = (list, otherIdx, seasonFn, empty) => list.length
    ? list.slice().reverse().map(m => row(m, m[otherIdx], seasonFn(m))).join("")
    : `<tr><td colspan="3" class="empty">${empty}</td></tr>`;
  document.getElementById("school-out").innerHTML = rows(out, 2, m => m[0], "No rotation players left by transfer.");
  document.getElementById("school-in").innerHTML = rows(inn, 1, m => m[5], "No rotation players arrived by transfer.");
  document.getElementById("school-out-n").textContent = out.length;
  if (typeof updateDashboard === "function") updateDashboard(id);
  document.getElementById("school-in-n").textContent = inn.length;
}

// ---------- "View data table" under each chart ----------
const TABLES = {
  "chart-mid": () => [["Seasons", "Rating change vs. similar mid-majors", "95% range", "Team-seasons that lost a player up", "All mid-major team-seasons"],
    [["2019–22", EXTRA.mid_major.before], ["2023–26", EXTRA.mid_major.after]].map(([lab, m]) =>
      [lab, (m.est > 0 ? "+" : "") + m.est.toFixed(1), `${m.lo.toFixed(1)} to ${m.hi.toFixed(1)}`, m.lost, fmt(m.teams)])],
  "chart-rate": () => [["Season", "Transfers", "Rotation players", "Transfer rate"],
    DATA.transfer_rate.map(r => [seasonLabel(r.season), r.transfers, fmt(r.rotation_players), r.transfer_rate_pct + "%"])],
  "chart-flows": () => {
    const seasons = [...new Set(DATA.transfer_flows.map(r => r.season))];
    const keys = ["Mid-major -> Major", "Major -> Major", "Mid-major -> Mid-major", "Major -> Mid-major"];
    return [["Season", ...keys.map(k => k.replace("->", "→"))],
      seasons.map(s => [seasonLabel(s), ...keys.map(k => DATA.transfer_flows.find(r => r.season === s && r.flow === k).players)])];
  },
  "chart-gap": () => [["Season", "Rating gap (points)", "Teams rated"],
    DATA.gap_and_top25.map(r => [seasonLabel(r.season), r.gap.toFixed(1), EXTRA.n.rated_teams[r.season]])],
  "chart-top25": () => [["Season", "Major-conference teams in the top 25"],
    DATA.gap_and_top25.map(r => [seasonLabel(r.season), `${Math.round(r.share_major_top25 * 25)} of 25`])],
  "chart-upsets": () => [["Season", "Mid-major win rate", "Predicted by the gap", "Games"],
    DATA.upsets.map(r => [seasonLabel(r.season), r.upset_rate_pct + "%", EXTRA.upset_model.by_season[r.season][1] + "%", EXTRA.n.upset_games[r.season]])],
  "chart-bought": () => [["Season", "From a mid-major", "From a major", "Started at the school"],
    Object.keys(EXTRA.built_bought).map(Number).sort().map(y => { const m = EXTRA.built_bought[y].major;
      return [seasonLabel(y), m[1] + "%", (m[0] - m[1]).toFixed(1) + "%", (100 - m[0]).toFixed(1) + "%"]; })],
  "stars-svg": () => [["Era", "Players", "Points before", "Points after", "Minutes before", "Minutes after"],
    [...DATA.twist.map(r => [(r.era.startsWith("before") ? "2019–22" : "2023–26") + " movers", r.players, r.ppg_before_move, r.ppg_after_move, r.mpg_before_move, r.mpg_after_move]),
     ["2023–26 similar stayers", "matched to " + EXTRA.stayed.n, EXTRA.stayed.ppg_stay_before, EXTRA.stayed.ppg_stay, EXTRA.stayed.mpg_stay_before, EXTRA.stayed.mpg_stay]]],
  "chart-attendance": () => [["Season", "Major median", "Mid-major median", "Games (major / mid-major)"],
    DATA.attendance.map(r => [seasonLabel(r.season), fmt(Math.round(r.major_median)), fmt(Math.round(r.midmajor_median)),
      EXTRA.n.attendance_games[r.season].map(fmt).join(" / ")])],
  "drain-svg": () => [["Conference", "2018–19", "2025–26"],
    CONFS.map(c => [c, drainCounts(2019)[c], drainCounts(2026)[c]])],
};
function addDataTables() {
  for (const id in TABLES) {
    const chart = document.getElementById(id);
    if (!chart) continue;
    const fig = chart.closest("figure") || chart.parentElement;
    const [head, rows] = TABLES[id]();
    // A placeholder already in the page (so nothing shifts on load) is filled in; otherwise one is added
    const existing = fig.querySelector(`details[data-for="${id}"]`);
    const det = existing || document.createElement("details");
    det.className = "data-table";
    det.innerHTML = `<summary>View data table</summary><div class="table-wrap"><table>
      <thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
    if (!existing) fig.appendChild(det);
  }
}

// ---------- A link icon on each chapter, for sharing one chart ----------
function addChapterLinks() {
  document.querySelectorAll("section.chapter[id] h2, #explorer h2").forEach(h => {
    const id = h.closest("section").id;
    const a = document.createElement("a");
    a.className = "anchor";
    a.href = `#${id}`;
    a.setAttribute("aria-label", `Link to this section: ${h.textContent}`);
    a.textContent = "#";
    h.appendChild(a);
  });
}

// ---------- Start ----------
function drawExtras() { drawDrain(false); drawStars(); if (schoolDrawn) drawSchool(); }
wireDrain();
wireGuess();
drawJerseys();
drawArena();
fillSchoolSelect();
drawStars();
// The explorer chart is drawn when it first comes near the screen
let schoolDrawn = false;
new IntersectionObserver((entries, obs) => {
  if (entries[0].isIntersecting) { schoolDrawn = true; drawSchool(); obs.disconnect(); }
}, { rootMargin: "600px 0px" }).observe(document.getElementById("explorer"));
document.getElementById("school").addEventListener("change", () => { schoolDrawn = true; });
addDataTables();
addChapterLinks();
// Redraw with the rest when colors or width change
document.querySelectorAll("[data-twist]").forEach(b => b.addEventListener("click", () => setTimeout(drawStars)));
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", drawExtras);
window.addEventListener("resize", () => { clearTimeout(window.__rs); window.__rs = setTimeout(() => { if (schoolDrawn) drawSchool(); drawDrain(false); }, 200); });

// A link to a collapsed answer ("How do we know?") opens it
function openTarget() {
  const el = location.hash && document.getElementById(location.hash.slice(1));
  if (el && el.tagName === "DETAILS") el.open = true;
}
window.addEventListener("hashchange", openTarget);
openTarget();
