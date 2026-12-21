// Transfer of Power: draws every chart from DATA (made by build_data.py).
// Each chart is one function, so each can be read and changed on its own.

// ---------- Shared helpers ----------

// Read a color from style.css so the charts follow light/dark mode
function css(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Seasons are labeled by the year they end: 2022 -> "2021–22"
// "Patterns" viewing option: stripes for mid-majors, dots for majors
const patternsOn = () => document.documentElement.classList.contains("patterns");
function patternFor(color) {
  if (!patternsOn()) return undefined;
  if (color === "--mid") return { shape: "/", fillmode: "overlay", fgcolor: "#ffe6d8", fgopacity: 0.7, size: 8, solidity: 0.3 };
  if (color === "--major") return { shape: ".", fillmode: "overlay", fgcolor: "#e3eefc", fgopacity: 0.8, size: 8, solidity: 0.3 };
  return undefined;
}
function seasonLabel(year) {
  return `${year - 1}–${String(year).slice(2)}`;
}

// Phones get fewer tick labels and a legend instead of labels at line ends
const isNarrow = () => window.innerWidth < 600;

// Settings every chart shares: fonts, gridlines, no toolbar
function bumpFonts(o, f) {   // scale every font size in a layout
  if (!o || typeof o !== "object") return;
  if (Array.isArray(o)) { o.forEach(v => bumpFonts(v, f)); return; }
  Object.keys(o).forEach(k => {
    if (/font$/i.test(k) && o[k] && typeof o[k].size === "number") o[k].size = Math.round(o[k].size * f);
    else bumpFonts(o[k], f);
  });
}
function baseLayout(extra = {}) {
  const layout = {
    font: { family: "Barlow, system-ui, sans-serif", size: 14, color: css("--ink-2") },
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: "rgba(0,0,0,0)",
    margin: { l: 48, r: 24, t: 16, b: 40 },
    xaxis: { dtick: isNarrow() ? 2 : 1, tickangle: 0, ticklabelstandoff: isNarrow() ? 8 : 4, showgrid: false, zeroline: false, linecolor: css("--rule"), ticks: "", fixedrange: true },
    yaxis: { gridcolor: css("--grid"), zeroline: false, ticks: "", fixedrange: true },
    hoverlabel: { bgcolor: css("--card"), bordercolor: css("--rule"), font: { color: css("--ink"), family: "Barlow, sans-serif" } },
    showlegend: false,
    bargap: 0.35,
  };
  const out = deepMerge(layout, extra);
  if (document.documentElement.classList.contains("large-text")) bumpFonts(out, 1.2);   // "Larger text" viewing option
  return out;
}

function deepMerge(a, b) {
  for (const k in b) {
    if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a[k]) deepMerge(a[k], b[k]);
    else a[k] = b[k];
  }
  return a;
}

const CONFIG = { displayModeBar: false, responsive: true };

// A shaded band behind the 2022 season (first season under NIL + one-time transfer)
function nilBand(label = true) {
  const shape = {
    type: "rect", xref: "x", yref: "paper", x0: 2021.5, x1: 2022.5, y0: 0, y1: 1,
    fillcolor: css("--mid"), opacity: 0.08, line: { width: 0 }, layer: "below",
  };
  const note = {
    x: 2022, y: 1.0, xref: "x", yref: "paper", yanchor: "bottom", showarrow: false,
    text: "NIL + portal", font: { size: 12, color: css("--mid-text") },
  };
  return { shapes: [shape], annotations: label ? [note] : [] };
}

// "#257de0" -> "rgba(37,125,224,0.12)" so fills can be see-through
function withAlpha(hex, a) {
  const h = hex.trim().replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// A dashed line across one era, labeled with its average
// labelX / labelY say where its label sits, in an empty part of the chart
function eraLine(x0, x1, y, text, color, labelX, labelY) {
  return {
    shape: { type: "line", x0, x1, y0: y, y1: y, line: { color, width: 1.5, dash: "dash" } },
    note: { x: labelX, y: labelY, text, showarrow: false, font: { size: 12, color: css("--ink-2") } },
  };
}

// ---------- 01 Transfer rate ----------
function drawRate() {
  const rows = DATA.transfer_rate;
  const band = nilBand();
  Plotly.react("chart-rate", [{
    type: "bar",
    x: rows.map(r => r.season),
    y: rows.map(r => r.transfer_rate_pct),
    marker: { color: rows.map(r => (r.season >= 2022 ? css("--navy") : css("--muted-1"))) },
    text: rows.map(r => r.transfer_rate_pct + "%"),
    textposition: "outside",
    textfont: { color: css("--ink"), size: 12 },
    cliponaxis: false,
    customdata: rows.map(r => [seasonLabel(r.season), r.transfers, r.rotation_players]),
    hovertemplate: "<b>%{customdata[0]}</b><br>%{y}% transferred<br>%{customdata[1]} of %{customdata[2]} rotation players<extra></extra>",
  }], baseLayout({
    yaxis: { ticksuffix: "%", range: [0, 27] },
    ...band,
  }), CONFIG);
}

// ---------- 02 Transfer flows ----------
const FLOWS = [
  { key: "Mid-major -> Major", name: "Mid-major → Major", color: "--mid", width: 4 },
  { key: "Major -> Major", name: "Major → Major", color: "--major", width: 2 },
  { key: "Mid-major -> Mid-major", name: "Mid-major → Mid-major", color: "--muted-1", width: 2 },
  { key: "Major -> Mid-major", name: "Major → Mid-major", color: "--muted-1", width: 2, dash: "dot" },
];
let flowMode = "count";

function drawFlows() {
  const traces = FLOWS.map(f => {
    const rows = DATA.transfer_flows.filter(r => r.flow === f.key);
    const first = rows[0].players;
    const y = rows.map(r => (flowMode === "count" ? r.players : +(r.players / first).toFixed(2)));
    return {
      type: "scatter", mode: "lines+markers", name: f.name,
      x: rows.map(r => r.season), y,
      line: { color: css(f.color), width: f.width, dash: f.dash || "solid", shape: "spline", smoothing: 0.5 },
      marker: { size: f.width === 4 ? 9 : 7, color: css(f.color), line: { color: css("--card"), width: 2 } },
      customdata: rows.map(r => [seasonLabel(r.season), r.players]),
      hovertemplate: flowMode === "count"
        ? `<b>${f.name}</b><br>%{customdata[0]}: %{y} players<extra></extra>`
        : `<b>${f.name}</b><br>%{customdata[0]}: %{y}× the 2019 level (%{customdata[1]} players)<extra></extra>`,
    };
  });
  // Direct labels at the end of each line (so identity is never color alone)
  const labels = traces.map((t, i) => ({
    x: 2026, y: t.y[t.y.length - 1], xanchor: "left", xshift: 10, showarrow: false,
    text: FLOWS[i].name, font: { size: 12, color: css("--ink"), weight: i === 0 ? 700 : 400 },
  }));
  const narrow = isNarrow();
  const band = nilBand(!narrow);
  Plotly.react("chart-flows", traces, baseLayout({
    margin: { r: narrow ? 12 : 150, t: narrow ? 70 : 16 },
    showlegend: narrow,
    legend: { orientation: "h", x: 0, y: 1.25, font: { color: css("--ink"), size: 12 } },
    xaxis: { range: [2018.7, 2026.3] },
    yaxis: flowMode === "count" ? { title: { text: "" } } : { ticksuffix: "×" },
    shapes: band.shapes,
    annotations: narrow ? band.annotations : [...band.annotations, ...labels],
    hovermode: "x unified",
  }), CONFIG);
}

// ---------- 03 Gap and top 25 ----------
function drawGap() {
  const rows = DATA.gap_and_top25;
  const before = eraLine(2016.6, 2022.4, 21.8, "2017–22 average: <b>21.8</b>", css("--ink-3"), isNarrow() ? 2019.8 : 2019.5, 18.4);
  const after = eraLine(2022.6, 2026.4, 25.9, "2023–26 average: <b>25.9</b>", css("--major"), 2024.5, 28.6);
  const band = nilBand();
  // The "+4.1" bracket sits just right of the last season.
  // A dotted line carries the old average across, so the bracket compares like with like.
  const bx = 2026.75;
  const lift = { type: "line", x0: bx, x1: bx, y0: 21.8, y1: 25.9, line: { color: css("--major"), width: 2 } };
  const capLo = { type: "line", x0: bx - 0.12, x1: bx + 0.12, y0: 21.8, y1: 21.8, line: { color: css("--major"), width: 2 } };
  const capHi = { type: "line", x0: bx - 0.12, x1: bx + 0.12, y0: 25.9, y1: 25.9, line: { color: css("--major"), width: 2 } };
  const oldLevel = { type: "line", x0: 2022.4, x1: bx, y0: 21.8, y1: 21.8, line: { color: css("--ink-3"), width: 1, dash: "dot" } };
  const liftNote = {
    x: bx + 0.18, y: 23.85, xanchor: "left", showarrow: false,
    text: "<b>+4.1</b><br>pts", align: "left",
    font: { size: 13, color: css("--major-text") },
  };
  Plotly.react("chart-gap", [{
    type: "scatter", mode: "lines+markers",
    x: rows.map(r => r.season), y: rows.map(r => r.gap),
    fill: "tozeroy", fillcolor: withAlpha(css("--major"), 0.12),
    line: { color: css("--major"), width: 3 },
    marker: { size: 9, color: css("--major"), line: { color: css("--card"), width: 2 } },
    customdata: rows.map(r => [seasonLabel(r.season), EXTRA.n.rated_teams[r.season], (r.gap - (r.season >= 2023 ? 25.9 : 21.8)).toFixed(1)]),
    hovertemplate: "<b>%{customdata[0]}</b><br>Major teams rated %{y} points better<br>%{customdata[2]} vs. era average · %{customdata[1]} teams rated<extra></extra>",
  }], baseLayout({
    margin: { r: 56 },
    xaxis: { range: [2016.5, 2027.3], tickvals: rows.map(r => r.season).filter((y, i) => !isNarrow() || i % 2 === 0) },
    yaxis: { range: [0, 30], dtick: 10, ticksuffix: " pts" },
    shapes: [...band.shapes, before.shape, after.shape, oldLevel, lift, capLo, capHi],
    annotations: [...band.annotations, before.note, after.note, liftNote],
  }), CONFIG);

  // Top 25 as a grid: one square per ranked spot, one row per season
  const el = document.getElementById("chart-top25");
  if (!el) return;   // the top-25 grid was cut from the page
  const size = Math.max(5, Math.min(12, ((el.clientWidth || 320) - 100) / 25 * 0.8));
  const xs = [], ys = [], colors = [], hover = [], labels = [];
  rows.forEach(r => {
    const majors = Math.round(r.share_major_top25 * 25);
    for (let i = 1; i <= 25; i++) {
      xs.push(i);
      ys.push(r.season);
      colors.push(i <= majors ? css("--major") : css("--muted-2"));
      hover.push(`<b>${seasonLabel(r.season)}</b><br>${majors} of the 25 highest-rated teams were from major conferences`);
    }
    labels.push({
      xref: "paper", x: 1, xshift: 6, y: r.season, xanchor: "left", showarrow: false,
      text: majors === 25 ? "<b>25</b>/25" : `${majors}/25`,
      font: { size: 12, color: majors === 25 ? css("--major-text") : css("--ink-2") },
    });
  });
  Plotly.react("chart-top25", [{
    type: "scatter", mode: "markers",
    x: xs, y: ys,
    // in Patterns mode, non-major spots become hollow squares so the split never depends on color
    marker: { symbol: patternsOn() ? colors.map(c => (c === css("--major") ? "square" : "square-open")) : "square", size, color: colors },
    text: hover,
    hovertemplate: "%{text}<extra></extra>",
  }], baseLayout({
    margin: { l: 44, r: 44, t: 4, b: 4 },
    xaxis: { visible: false, range: [0.4, 25.6] },
    yaxis: { autorange: "reversed", dtick: 1, showgrid: false, tickfont: { size: 12 } },
    shapes: [{
      type: "rect", xref: "paper", yref: "y", x0: 0, x1: 1, y0: 2021.5, y1: 2022.5,
      fillcolor: css("--mid"), opacity: 0.08, line: { width: 0 }, layer: "below",
    }],
    annotations: labels,
  }), CONFIG);
}

// ---------- 04 Upsets ----------
function drawUpsets() {
  const rows = DATA.upsets;
  const before = eraLine(2016.6, 2022.4, 15.7, "2017–22 average: <b>15.7%</b>", css("--ink-3"), 2019.5, 19.8);
  const after = eraLine(2022.6, 2026.4, 11.8, "2023–26 average: <b>11.8%</b>", css("--mid"), 2024.5, 16.2);
  const band = nilBand();
  Plotly.react("chart-upsets", [{
    type: "bar",
    x: rows.map(r => r.season), y: rows.map(r => r.upset_rate_pct),
    marker: { color: rows.map(r => (r.season >= 2023 ? css("--mid") : css("--muted-1"))),
      pattern: patternsOn() ? { shape: rows.map(r => (r.season >= 2023 ? "/" : "")), fillmode: "overlay", fgcolor: "#ffe6d8", fgopacity: 0.7, size: 8, solidity: 0.3 } : undefined },
    customdata: rows.map(r => [seasonLabel(r.season), EXTRA.n.upset_games[r.season]]),
    hovertemplate: "<b>%{customdata[0]}</b><br>Mid-major won %{y}% of %{customdata[1]} games vs. major teams<extra></extra>",
  }], baseLayout({
    yaxis: { range: [0, 21], ticksuffix: "%" },
    xaxis: { range: [2016.4, 2026.6] },
    shapes: [...band.shapes, before.shape, after.shape],
    annotations: [...band.annotations, before.note, after.note],
  }), CONFIG);
}

// ---------- 05 The twist (dumbbell) ----------
let twistMeasure = "ppg";

function drawTwist() {
  if (!document.getElementById("chart-twist")) return;   // the dumbbell chart was cut; the stars show the same numbers
  const rows = DATA.twist;
  const unit = twistMeasure === "ppg" ? "points" : "minutes";
  const sep = isNarrow() ? "<br>" : " ";
  const eraName = r => (r.era.startsWith("before") ? "2019–22" : "2023–26") + `${sep}(${r.players} players)`;
  const y = rows.map(eraName);
  const before = rows.map(r => r[`${twistMeasure}_before_move`]);
  const after = rows.map(r => r[`${twistMeasure}_after_move`]);

  // One grey connector per era, then two dot series
  const connectors = rows.map((r, i) => ({
    type: "scatter", mode: "lines", x: [after[i], before[i]], y: [y[i], y[i]],
    line: { color: css("--muted-2"), width: 6 }, hoverinfo: "skip", showlegend: false,
  }));
  const dots = (vals, name, color, pos) => ({
    type: "scatter", mode: "markers+text", name, x: vals, y,
    marker: { size: 18, color: css(color), line: { color: css("--card"), width: 2 } },
    text: vals.map(v => v.toFixed(1)), textposition: pos,
    textfont: { size: 13, color: css("--ink") },
    hovertemplate: `<b>%{y}</b><br>${name}: %{x} ${unit} a game<extra></extra>`,
  });
  // Direct labels above the first row, instead of a legend
  const dotLabels = [
    { x: before[0], y: y[0], yshift: isNarrow() ? 40 : 22, text: "At the mid-major", font: { size: 12, color: css("--mid-text") }, showarrow: false },
    { x: after[0], y: y[0], yshift: 22, text: "At the major program", font: { size: 12, color: css("--major-text") }, showarrow: false },
  ];
  Plotly.react("chart-twist", [
    ...connectors,
    dots(before, "At the mid-major", "--mid", "middle right"),
    dots(after, "At the major program", "--major", "middle left"),
  ], baseLayout({
    margin: { l: Math.round((isNarrow() ? 90 : 150) * (document.documentElement.classList.contains("large-text") ? 1.25 : 1)), r: 30, t: isNarrow() ? 56 : 40, b: 50 },
    xaxis: { dtick: null, range: twistMeasure === "ppg" ? [0, 15] : [0, 34], gridcolor: css("--grid"), showgrid: true, ticklabelstandoff: 4, title: { text: `${unit} per game`, font: { size: 12 }, standoff: 12 } },
    yaxis: { autorange: "reversed", gridcolor: "rgba(0,0,0,0)" },
    annotations: dotLabels,
  }), CONFIG);
}

// ---------- 06 Built vs. bought ----------
// Share of minutes on major-conference rosters, split by where the player started.
function drawBought() {
  const B = EXTRA.built_bought;
  const yrs = Object.keys(B).map(Number).sort((a, b) => a - b);
  const fromMid = yrs.map(y => B[y].major[1]);
  const fromMajor = yrs.map(y => +(B[y].major[0] - B[y].major[1]).toFixed(1));
  const home = yrs.map(y => +(100 - B[y].major[0]).toFixed(1));
  const bar = (name, y, color, text) => ({
    type: "bar", name, x: yrs, y, marker: { color: css(color), pattern: patternFor(color) },
    text: text ? y.map(v => v + "%") : [], textposition: "inside", insidetextanchor: "middle",
    textfont: { size: 12, color: "#17100b" },
    customdata: yrs.map(seasonLabel),
    hovertemplate: `<b>%{customdata}</b><br>${name}: %{y}% of minutes<extra></extra>`,
  });
  const narrow = isNarrow();
  const last = yrs[yrs.length - 1];
  const labels = [
    { y: fromMid[fromMid.length - 1] / 2, t: "Transferred from a mid-major", c: "--mid-text" },
    { y: fromMid[fromMid.length - 1] + fromMajor[fromMajor.length - 1] / 2, t: "Transferred from a major", c: "--major-text" },
    { y: 100 - home[home.length - 1] / 2, t: "Started at the school", c: "--ink-2" },
  ].map(l => ({ x: last, y: l.y, xanchor: "left", xshift: 26, showarrow: false, text: l.t, font: { size: 12, color: css(l.c) } }));
  const band = nilBand(!narrow);
  Plotly.react("chart-bought", [
    bar("Transferred from a mid-major", fromMid, "--mid", !narrow),
    bar("Transferred from a major", fromMajor, "--major", false),
    bar("Started at the school", home, "--muted-2", false),
  ], baseLayout({
    barmode: "stack", bargap: 0.25, uniformtext: { mode: "hide", minsize: 12 },
    margin: { r: narrow ? 12 : 210, t: narrow ? 80 : 24 },
    showlegend: narrow, legend: { orientation: "h", x: 0, y: 1.32, traceorder: "normal", font: { color: css("--ink"), size: 12 } },
    xaxis: { range: [2018.5, 2026.5] },
    yaxis: { range: [0, 100], ticksuffix: "%", dtick: 25 },
    shapes: band.shapes,
    annotations: narrow ? band.annotations : [...band.annotations, ...labels],
  }), CONFIG);
}

// ---------- Mid-majors that lose a player to a major ----------
function drawMid() {
  const M = EXTRA.mid_major;
  const rows = [["2019–22", M.before, "--muted-1"], ["2023–26", M.after, "--mid"]];
  const fmtPts = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1);
  const narrow = isNarrow();
  Plotly.react("chart-mid", [{
    type: "scatter", mode: "markers", x: rows.map(r => r[1].est), y: rows.map(r => r[0]),
    marker: { size: 16, color: rows.map(r => css(r[2])), line: { width: 2, color: css("--bg") } },
    error_x: { type: "data", symmetric: false, array: rows.map(r => r[1].hi - r[1].est), arrayminus: rows.map(r => r[1].est - r[1].lo),
               color: css("--ink-2"), thickness: 2.5, width: 8 },
    customdata: rows.map(r => [r[1].lo, r[1].hi, r[1].lost, r[1].teams]),
    hovertemplate: "<b>%{y}</b><br>%{x:+.1f} points (95% range %{customdata[0]:+.1f} to %{customdata[1]:+.1f})<br>%{customdata[2]} of %{customdata[3]} team-seasons lost a player up<extra></extra>",
  }], baseLayout({
    margin: { l: 70, r: 20, t: 10, b: 56 },
    xaxis: { range: [-4.5, 2], zeroline: true, zerolinecolor: css("--ink-3"), zerolinewidth: 1.5, dtick: 1,
             title: { text: narrow ? "Rating change vs. similar teams" : "Rating change the next season vs. similar mid-majors (points)", font: { size: 13 } } },
    yaxis: { autorange: "reversed", tickfont: { size: 14 } },
    annotations: rows.map(r => ({ x: r[1].est, y: r[0], yshift: 20, showarrow: false, text: `<b>${fmtPts(r[1].est)}</b>`,
                                  font: { size: 14, color: css(r[2] === "--mid" ? "--mid-text" : "--ink-2") } })),
    showlegend: false,
  }), CONFIG);
}

// ---------- 07 Attendance ----------
function drawAttendance() {
  const rows = DATA.attendance;
  const series = [
    { key: "major_median", name: "Major conferences", color: "--major" },
    { key: "midmajor_median", name: "Mid-majors", color: "--mid" },
  ];
  const traces = series.map(s => ({
    type: "scatter", mode: "lines+markers", name: s.name,
    x: rows.map(r => r.season), y: rows.map(r => r[s.key]),
    line: { color: css(s.color), width: 3 },
    marker: { size: 8, color: rows.map(r => (r.season === 2021 ? css("--bg") : css(s.color))), line: { color: css(s.color), width: 2 } },
    customdata: rows.map(r => [seasonLabel(r.season), EXTRA.n.attendance_games[r.season][s.key === "major_median" ? 0 : 1].toLocaleString("en-US")]),
    hovertemplate: `<b>${s.name}</b><br>%{customdata[0]}: %{y:,.0f} fans (median of %{customdata[1]} games)<extra></extra>`,
  }));
  const labels = series.map((s, i) => ({
    x: 2026, y: rows[rows.length - 1][s.key], xanchor: "left", xshift: 10, showarrow: false,
    text: s.name, font: { size: 12, color: css("--ink") },
  }));
  // 2021: COVID season, most arenas closed or limited. A soft gray band, like the NIL band.
  const covidBand = { type: "rect", xref: "x", yref: "paper", x0: 2020.5, x1: 2021.5, y0: 0, y1: 1,
    fillcolor: css("--ink"), opacity: 0.05, line: { width: 0 }, layer: "below" };
  const covid = { x: 2021, y: 1, xref: "x", yref: "paper", yanchor: "bottom", showarrow: false,
    text: "COVID", font: { size: 12, color: css("--ink-3") } };
  const narrow = isNarrow();
  const band = nilBand(!narrow);
  Plotly.react("chart-attendance", traces, baseLayout({
    showlegend: narrow,
    legend: { orientation: "h", x: 0, y: 1.15, font: { color: css("--ink"), size: 12 } },
    xaxis: { range: [2019.7, 2026.3] },
    yaxis: { range: [0, 3700], tickformat: "," },
    margin: { r: narrow ? 12 : 140, t: narrow ? 40 : 24 },
    shapes: [covidBand, ...band.shapes],
    annotations: narrow ? band.annotations : [...band.annotations, ...labels, covid],
  }), CONFIG);
}

// ---------- 08 Robustness table ----------
function fillTable() {
  document.getElementById("robust-body").innerHTML = DATA.robustness.map((r, i) => `
    <tr class="${i === 0 ? "main" : ""}">
      <td>${r.definition}</td>
      <td>${r.gap_before.toFixed(1)}</td>
      <td class="up">${r.gap_after.toFixed(1)} <small>(+${(r.gap_after - r.gap_before).toFixed(1)})</small></td>
      <td>${r.upsets_before}</td>
      <td class="up">${r.upsets_after}</td>
    </tr>`).join("");
}

// ---------- Buttons ----------
function wireToggles(attr, onChange) {
  const buttons = document.querySelectorAll(`[data-${attr}]`);
  buttons.forEach(btn => btn.addEventListener("click", () => {
    buttons.forEach(b => { b.classList.remove("is-on"); b.setAttribute("aria-pressed", "false"); });
    btn.classList.add("is-on");
    btn.setAttribute("aria-pressed", "true");
    onChange(btn.dataset[attr]);
  }));
}
wireToggles("flowmode", v => { flowMode = v; drawFlows(); });
wireToggles("twist", v => { twistMeasure = v; drawTwist(); });

// ---------- Hero numbers count up once ----------
function countUp(el) {
  const target = parseFloat(el.dataset.countup);
  const decimals = (el.dataset.countup.split(".")[1] || "").length;
  const pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
  const start = performance.now(), ms = 1200;
  function step(now) {
    const t = Math.min(1, (now - start) / ms);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = pre + (target * eased).toFixed(decimals) + suf;
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll("[data-countup]").forEach(countUp);
}

// ---------- Draw everything (and redraw if light/dark mode changes) ----------
// Each chart is drawn the first time it comes near the screen, so the page loads fast.
// After that, drawAll() redraws only the charts already drawn (for dark mode or a phone-width change).
const DRAWERS = {
  "chart-rate": drawRate, "chart-flows": drawFlows, "chart-gap": drawGap,
  "chart-upsets": drawUpsets, "chart-twist": drawTwist, "chart-bought": drawBought, "chart-mid": drawMid, "chart-attendance": drawAttendance,
};
const drawn = new Set();
function drawAll() { drawn.forEach(id => DRAWERS[id]()); }
const lazy = new IntersectionObserver(entries => entries.forEach(e => {
  if (e.isIntersecting && !drawn.has(e.target.id)) { drawn.add(e.target.id); DRAWERS[e.target.id](); lazy.unobserve(e.target); }
}), { rootMargin: "600px 0px" });
Object.keys(DRAWERS).forEach(id => { const el = document.getElementById(id); if (el) lazy.observe(el); });
fillTable();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", drawAll);
// Also redraw if a page theme switch sets data-theme on <html>
// Redraw when the window crosses the phone width
let wasNarrow = isNarrow();
window.addEventListener("resize", () => { if (isNarrow() !== wasNarrow) { wasNarrow = isNarrow(); drawAll(); } });
new MutationObserver(drawAll).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
