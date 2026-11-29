// KAGURA interactive charts. Each <div class="kchart" data-chart="NAME"> is drawn by CHARTS[NAME].
// Real-data charts read docs/learning/data/kagura_monthly.json, generated locally from the frozen
// vintage by `make docs-figures` (gitignored). Illustrative charts say so in their captions.
(function () {
  // Restrained editorial palette: indigo ink, vermilion, slate teal (see kagura.css)
  const COLORS = {
    light: { s1: "#2f4b8f", s2: "#c0452b", s3: "#2f7d6d", band: "rgba(47,75,143,0.14)", band2: "rgba(192,69,43,0.14)" },
    dark: { s1: "#8fa8e6", s2: "#ee8b6e", s3: "#6cc2ad", band: "rgba(143,168,230,0.20)", band2: "rgba(238,139,110,0.20)" },
  };
  let dataPromise = null, researchPromise = null;

  // Resolve the data file relative to this script, so it works at any page depth.
  const SCRIPT_SRC = document.currentScript.src;
  const dataUrl = () => new URL("../learning/data/kagura_monthly.json", SCRIPT_SRC).href;
  function loadData() {
    // Public build (mkdocs.public.yml): the monthly series derived from FRED, MOF and BIS data are
    // not redistributed until their terms are confirmed, so these charts explain why they are absent.
    if (window.KAGURA_PUBLIC) return Promise.reject(new Error("This chart plots monthly series derived from FRED, MOF and BIS source data. It is shown only in the local build until the redistribution terms of those sources are confirmed (see Reproducibility → Data provenance)."));
    if (!dataPromise) dataPromise = fetch(dataUrl()).then((r) => {
      if (!r.ok) throw new Error("chart data missing: run make docs-figures");
      return r.json();
    });
    return dataPromise;
  }
  // Values from committed public outputs (make_figures.py → research.json)
  function loadResearch() {
    if (!researchPromise) researchPromise = fetch(new URL("../learning/data/research.json", SCRIPT_SRC).href).then((r) => {
      if (!r.ok) throw new Error("chart data missing: run make docs-figures");
      return r.json();
    });
    return researchPromise;
  }
  function theme() {
    const dark = document.body.getAttribute("data-md-color-scheme") === "slate";
    const css = getComputedStyle(document.body);
    const v = (n) => css.getPropertyValue(n).trim();
    return {
      dark, c: dark ? COLORS.dark : COLORS.light,
      ink: v("--k-ink"), muted: v("--k-muted"), grid: v("--k-border"), surface: v("--k-surface"),
    };
  }
  function layout(t, extra) {
    return Object.assign({
      paper_bgcolor: "rgba(0,0,0,0)", plot_bgcolor: "rgba(0,0,0,0)",
      font: { family: "IBM Plex Sans, system-ui, sans-serif", size: 12, color: t.ink },
      margin: { l: 56, r: 16, t: 8, b: 40 },
      hovermode: "x unified",
      hoverlabel: { bgcolor: t.surface, bordercolor: t.grid, font: { color: t.ink } },
      xaxis: { gridcolor: t.grid, linecolor: t.grid, zeroline: false, tickfont: { color: t.muted } },
      yaxis: { gridcolor: t.grid, linecolor: t.grid, zeroline: false, tickfont: { color: t.muted } },
      showlegend: false,
    }, extra || {});
  }
  const toDate = (m) => m + "-15";
  const CONFIG = { responsive: true, displaylogo: false, modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d"] };
  const axisTitle = (t, ax, text, extra) => Object.assign(layout(t)[ax], { title: { text, font: { color: t.muted } } }, extra || {});
  const legendTop = (t) => ({ showlegend: true, legend: { orientation: "h", y: 1.14, font: { color: t.ink } } });

  // Seeded normal draws, so illustrative simulations look the same on every visit
  function rng(seed) {
    let a = seed >>> 0;
    const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
  }
  // OLS of y on a constant and x: slope, intercept, slope t-stat (classical se)
  function ols(x, y) {
    const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
    let sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); }
    const b = sxy / sxx, a = my - b * mx;
    let rss = 0;
    for (let i = 0; i < n; i++) rss += (y[i] - a - b * x[i]) ** 2;
    return { b, a, t: b / Math.sqrt(rss / (n - 2) / sxx) };
  }
  const normPdf = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);

  const CHARTS = {
    // ---------- Research charts: values from research.json (committed public outputs) ----------

    // Findings §1 / Data: daily slope by fixed H1a era or by estimated (exploratory) regime
    "slopes-periods": async (el, t) => {
      const d = await loadResearch();
      const mode = el.dataset.mode || "eras", z = 1.959964, traces = [];
      const seg = (r, name, c, band, show) => {
        const lo = r.beta - z * r.se, hi = r.beta + z * r.se;
        traces.push({ x: [r.start, r.end, r.end, r.start], y: [lo, lo, hi, hi], fill: "toself", fillcolor: band,
          mode: "lines", line: { width: 0 }, hoverinfo: "skip", showlegend: false, legendgroup: name });
        traces.push({ x: [r.start, r.end], y: [r.beta, r.beta], mode: "lines", line: { color: c, width: 3 }, name,
          legendgroup: name, showlegend: show,
          hovertemplate: (r.era || r.start.slice(0, 7) + " → " + r.end.slice(0, 7)) + "<br>β = " + r.beta.toFixed(2) +
            " % per pp<br>95 % " + (r.era ? "HAC" : "nominal") + " [" + lo.toFixed(2) + ", " + hi.toFixed(2) + "]<extra></extra>" });
      };
      const shapes = [];
      if (mode === "eras") {
        d.eras.forEach((r, i) => seg(r, "H1a era slope (95 % HAC)", t.c.s1, t.c.band, i === 0));
        const ref = d.eras.find((e) => e.era === "2013–2021").beta;
        shapes.push({ type: "line", x0: "2022-01-01", x1: "2026-09-11", y0: ref * 2 / 3, y1: ref * 2 / 3, line: { color: t.c.s2, dash: "dash", width: 1.5 } });
        el._ann = [{ x: "2021-10-01", y: ref * 2 / 3, xanchor: "right", showarrow: false, text: "⅔ × 2013–21 slope = " + (ref * 2 / 3).toFixed(2) + " →",
          font: { color: t.c.s2, size: 11 } }];
      } else {
        d.regimes.full_m1.forEach((r, i) => seg(r, "Full sample 1981–2026, m = 1 (BIC and LWZ)", t.c.s1, t.c.band, i === 0));
        d.regimes.recent_m1.forEach((r, i) => seg(r, "Recent 2013–2026, m = 1 (BIC only; LWZ: none)", t.c.s2, t.c.band2, i === 0));
      }
      Plotly.react(el, traces, layout(t, Object.assign(legendTop(t), {
        hovermode: "closest", margin: { l: 52, r: 12, t: 44, b: 36 }, shapes, annotations: mode === "eras" ? el._ann : [],
        yaxis: axisTitle(t, "yaxis", "β, % per pp", { zeroline: true, zerolinecolor: t.muted }),
        xaxis: Object.assign(layout(t).xaxis, { type: "date", range: ["1980-06-01", "2027-03-01"] }),
      })), CONFIG);
    },

    // Findings §2: correlation and differential volatility by period, 95 % block-bootstrap intervals
    "components": async (el, t) => {
      const d = await loadResearch();
      const order = ["1981-2004m3", "2004m4-2012", "2013-2017m9", "2017m10-2021", "H1a ref 2013-2021", "2022-2026"];
      const label = { "1981-2004m3": "1981–2004·3", "2004m4-2012": "2004·4–2012", "2013-2017m9": "2013–2017·9",
        "2017m10-2021": "2017·10–2021", "H1a ref 2013-2021": "2013–2021 ref", "2022-2026": "2022–2026" };
      const get = (p, s) => d.components.find((r) => r.block === "21" && r.period === p && r.stat === s);
      const tr = (stat, ax, name) => {
        const pts = order.map((p) => get(p, stat));
        return { x: order.map((p) => label[p]), y: pts.map((r) => r.est), xaxis: "x" + ax, yaxis: "y" + ax, type: "scatter", mode: "markers", name,
          marker: { size: 10, color: order.map((p) => (p === "H1a ref 2013-2021" ? t.surface : p === "2022-2026" ? t.c.s2 : t.c.s1)),
            line: { color: order.map((p) => (p === "2022-2026" ? t.c.s2 : t.c.s1)), width: 2 } },
          error_y: { type: "data", symmetric: false, array: pts.map((r) => r.hi95 - r.est), arrayminus: pts.map((r) => r.est - r.lo95), color: t.muted, thickness: 1.5, width: 4 },
          customdata: pts.map((r) => [r.lo95, r.hi95, r.rows]),
          hovertemplate: "%{x}<br>" + name + " %{y:.3f}<br>95 % [%{customdata[0]:.3f}, %{customdata[1]:.3f}]<br>%{customdata[2]} rows<extra></extra>" };
      };
      const narrow = el.clientWidth < 560;
      Plotly.react(el, [tr("corr", "", "correlation"), tr("sd_dd", "2", "sd of daily Δd (pp)")], layout(t, {
        hovermode: "closest", margin: { l: 52, r: 12, t: 28, b: narrow ? 100 : 84 },
        grid: { rows: 1, columns: 2, pattern: "independent", xgap: 0.12 },
        xaxis: Object.assign(layout(t).xaxis, { tickangle: narrow ? -50 : -30 }), xaxis2: Object.assign(layout(t).xaxis, { tickangle: narrow ? -50 : -30 }),
        yaxis: axisTitle(t, "yaxis", "correlation of Δs, Δd", { range: [0, 0.55] }), yaxis2: axisTitle(t, "yaxis", "sd Δd, pp per day", { range: [0, 0.11] }),
        annotations: [
          { xref: "x domain", yref: "paper", x: 0, y: 1.07, showarrow: false, xanchor: "left", text: "Correlation", font: { size: 12, color: t.ink } },
          { xref: "x2 domain", yref: "paper", x: 0, y: 1.07, showarrow: false, xanchor: "left", text: "Volatility of the differential", font: { size: 12, color: t.ink } },
        ],
      }), CONFIG);
    },

    // Findings §2: Δln slope = Δln corr + Δln sd Δs − Δln sd Δd, with 95 % block-bootstrap intervals
    "decomposition": async (el, t) => {
      const d = await loadResearch();
      const from = el.dataset.mode || "H1a ref 2013-2021";
      const terms = [["dln_corr", "Δ ln correlation"], ["dln_sd_fx", "Δ ln sd Δs (FX volatility)"], ["minus_dln_sd_dd", "− Δ ln sd Δd (differential volatility)"], ["dln_slope", "= Δ ln slope"]];
      const rowsOf = d.decomposition.filter((r) => r.block === "21" && r.from === from && r.to === "2022-2026");
      const pts = terms.map(([k]) => rowsOf.find((r) => r.term === k));
      const narrow = el.clientWidth < 560;
      const lab = terms.map(([, l]) => (narrow ? l.replace(/ \(.*\)/, "") : l));
      Plotly.react(el, [{
        type: "bar", orientation: "h", y: lab, x: pts.map((r) => r.est),
        marker: { color: pts.map((r, i) => (i === 3 ? t.ink : r.est < 0 ? t.c.s2 : t.c.s1)) },
        error_x: { type: "data", symmetric: false, array: pts.map((r) => r.hi95 - r.est), arrayminus: pts.map((r) => r.est - r.lo95), color: t.muted, thickness: 1.5, width: 5 },
        customdata: pts.map((r) => [r.lo95, r.hi95]),
        hovertemplate: "%{y}: %{x:.2f}<br>95 % [%{customdata[0]:.2f}, %{customdata[1]:.2f}]<extra></extra>",
      }], layout(t, {
        hovermode: "closest", margin: { l: narrow ? 128 : 230, r: 16, t: 8, b: 44 },
        xaxis: axisTitle(t, "xaxis", "log change, " + (from.startsWith("H1a") ? "2013–2021" : "2017·10–2021") + " → 2022–2026", { zeroline: true, zerolinecolor: t.ink, range: [-1.15, 0.6] }),
        yaxis: Object.assign(layout(t).yaxis, { autorange: "reversed" }),
      }), CONFIG);
    },

    // Findings §3 / Overview: the daily slope falls, the monthly slope rises
    "frequency": async (el, t) => {
      const d = await loadResearch();
      const eras = ["ref 2013-2021", "new 2022-"], xl = ["2013–2021", "2022–2026"];
      const pick = (s) => eras.map((e) => d.frequency.find((r) => r.era === e && r.series.startsWith(s)));
      const daily = pick("daily"), monthly = pick("monthly"), summed = pick("daily changes summed");
      const se = ["2013–2021", "2022–"].map((e) => d.eras.find((r) => r.era === e).se * 1.959964);
      const line = (pts, name, c, dash, err) => ({ x: xl, y: pts.map((r) => r.slope), name, mode: "lines+markers+text", type: "scatter",
        line: { color: c, width: 3, dash }, marker: { size: 11, color: c, line: { color: t.surface, width: 2 } },
        text: pts.map((r) => r.slope.toFixed(2)), textposition: ["middle left", "middle right"], textfont: { color: c, size: 12 },
        error_y: err ? { type: "data", array: err, color: c, thickness: 1.2, width: 4 } : undefined, cliponaxis: false,
        customdata: pts.map((r) => [r.rows, r.corr]), hovertemplate: name + "<br>%{x}: β = %{y:.2f}<br>%{customdata[0]} rows, corr %{customdata[1]:.2f}<extra></extra>" });
      Plotly.react(el, [
        line(daily, "Daily changes (H1a primary, 95 % HAC)", t.c.s1, "solid", se),
        line(monthly, "Monthly, month-end levels (R2)", t.c.s2, "solid"),
        line(summed, "Daily changes summed by month", t.c.s2, "dot"),
      ], layout(t, Object.assign(legendTop(t), {
        hovermode: "closest", margin: { l: 52, r: 24, t: el.clientWidth < 560 ? 84 : 48, b: 36 },
        legend: { orientation: "h", y: 1.02, yanchor: "bottom", font: { color: t.ink } },
        xaxis: Object.assign(layout(t).xaxis, { range: [-0.45, 1.45] }),
        yaxis: axisTitle(t, "yaxis", "slope β, % USD/JPY per pp", { range: [0, 9.5] }),
      })), CONFIG);
    },

    // Findings §4: BIC vs LWZ, one break vs none, primary recent sample, total-sample (× n) scale
    "ic-breakdown": async (el, t) => {
      const d = await loadResearch(), ic = d.ic;
      const narrow = el.clientWidth < 560;
      const cats = narrow ? ["Fit gain", "Penalty", "df term", "Net"] : ["Fit gain, n·ln(S₁/S₀)", "Penalty for one break", "Degrees-of-freedom term", "Net change (< 0 favours a break)"];
      const bar = (name, vals, c) => ({ type: "bar", orientation: "h", name, y: cats, x: vals, marker: { color: c },
        text: vals.map((v) => (v == null ? "" : (v > 0 ? "+" : "") + v.toFixed(1))), textposition: "outside", textfont: { color: t.ink }, cliponaxis: false,
        hovertemplate: name + " · %{y}: %{x:.2f}<extra></extra>" });
      Plotly.react(el, [
        bar("BIC: selects 1 break", [ic.fit, ic.bic.penalty, null, ic.bic.net], t.c.s1),
        bar("LWZ: selects no break", [ic.fit, ic.lwz.penalty, ic.lwz.df, ic.lwz.net], t.c.s2),
      ], layout(t, Object.assign(legendTop(t), {
        barmode: "group", hovermode: "closest", margin: { l: narrow ? 72 : 200, r: 40, t: 40, b: 44 },
        xaxis: axisTitle(t, "xaxis", "change in criterion × n (n = " + ic.n.toLocaleString("en") + ")", { zeroline: true, zerolinecolor: t.ink, range: [-55, 95] }),
        yaxis: Object.assign(layout(t).yaxis, { autorange: "reversed" }),
      })), CONFIG);
    },

    // Findings §4: single-break SSR profile over the 115 eligible dates (post hoc S4)
    "break-profile": async (el, t) => {
      const d = await loadResearch(), p = d.profile.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
      const grp = (f) => p.filter(f);
      const tr = (pts, name, c) => ({ x: pts.map((r) => r.date), y: pts.map((r) => 100 * r.share), mode: "markers", type: "scatter", name,
        marker: { size: 7, color: c, line: { color: t.surface, width: 1 } }, customdata: pts.map((r) => [r.rank, r.dbic * 3052]),
        hovertemplate: "%{x|%Y-%m-%d}: %{y:.1f} % of best<br>rank %{customdata[0]} of 115<br>ΔBIC × n %{customdata[1]:.1f}<extra></extra>" });
      const mark = (date, text, ay) => { const r = p.find((q) => q.date === date);
        return { x: date, y: 100 * r.share, text, showarrow: true, arrowhead: 0, arrowcolor: t.muted, ax: 0, ay, font: { size: 11, color: t.ink } }; };
      Plotly.react(el, [
        tr(grp((r) => r.dbic < 0), "BIC prefers this break to none", t.c.s1),
        tr(grp((r) => r.dbic >= 0), "BIC prefers no break", t.muted),
      ], layout(t, Object.assign(legendTop(t), {
        hovermode: "closest", margin: { l: 52, r: 16, t: 44, b: 36 },
        xaxis: Object.assign(layout(t).xaxis, { type: "date" }),
        yaxis: axisTitle(t, "yaxis", "SSR reduction, % of best date", { range: [0, 112] }),
        annotations: [mark("2017-10-02", "2017-10-02 · rank 1", -34), mark("2022-01-05", "2022-01-05 · rank 31", -40),
          { xref: "paper", yref: "paper", x: 1, y: 1, xanchor: "right", yanchor: "top", showarrow: false, text: "LWZ prefers no break at every date", font: { size: 11, color: t.c.s2 } }],
      })), CONFIG);
    },

    // Findings §5: descriptive random-date percentiles of the 12 published Phase C cells
    "event-percentiles": async (el, t) => {
      const d = await loadResearch(), cells = d.events.cells;
      const narrow = el.clientWidth < 560;
      const lab = (c) => (narrow ? c.id + " " + c.class + (c.obs === "same_day" ? " sd" : "") :
        c.id + " " + c.break.slice(0, 7) + " · " + c.class + " " + c.class_label + (c.obs === "same_day" ? " (same-day)" : ""));
      Plotly.react(el, [{
        x: cells.map((c) => c.percentile), y: cells.map(lab), mode: "markers", type: "scatter",
        marker: { size: 11, color: cells.map((c) => (c.id === "HC1" ? t.c.s1 : t.c.s2)), line: { color: t.surface, width: 2 } },
        customdata: cells.map((c) => [c.nearest, c.distance, c.in_interval]),
        hovertemplate: "%{y}<br>percentile %{x:.1f} (not a p-value)<br>nearest %{customdata[0]}, %{customdata[1]} rows<br>events in nominal interval: %{customdata[2]}<extra></extra>",
      }], layout(t, {
        hovermode: "closest", margin: { l: narrow ? 92 : 330, r: 16, t: 8, b: 48 },
        xaxis: axisTitle(t, "xaxis", "nearest-event distance, percentile of random-date baseline", { range: [0, 100], dtick: 10 }),
        yaxis: Object.assign(layout(t).yaxis, { autorange: "reversed", tickfont: { size: 11, color: t.muted } }),
        shapes: [{ type: "rect", xref: "x", yref: "paper", x0: 0, x1: 5, y0: 0, y1: 1, fillcolor: t.c.band2, line: { width: 0 }, layer: "below" }],
        annotations: [{ xref: "x", yref: "paper", x: 5, y: 1, xanchor: "left", yanchor: "top", showarrow: false, text: " lowest 5 %", font: { size: 10, color: t.c.s2 } }],
      }), CONFIG);
    },

    // Home: USD/JPY 1981–2026, nominal level or real index, with ADR 0004 events and eras
    "usdjpy-history": async (el, t) => {
      const d = await loadData();
      const mode = el.dataset.mode || "nominal";
      const x = d.month.map(toDate);
      const q0 = d.q[0];
      const y = mode === "nominal" ? d.s.map((v) => Math.exp(v / 100))
                                   : d.q.map((v) => 100 * Math.exp((v - q0) / 100));
      const name = mode === "nominal" ? "USD/JPY" : "Real index (1981-01 = 100)";
      const fmt = mode === "nominal" ? "¥%{y:.1f} per $" : "%{y:.1f}";
      const shapes = d.eras.map((e, i) => ({
        type: "rect", xref: "x", yref: "paper", x0: e.start, x1: e.end > "2030" ? x[x.length - 1] : e.end,
        y0: 0, y1: 1, fillcolor: i % 2 ? t.grid : "rgba(0,0,0,0)", opacity: 0.35, line: { width: 0 }, layer: "below",
      }));
      const eraLabels = d.eras.map((e) => ({
        xref: "x", yref: "paper", x: e.start, y: 1, xanchor: "left", yanchor: "top", showarrow: false,
        text: e.label, font: { size: 10, color: t.muted },
      }));
      const ev = d.events.map((e) => {
        const i = d.month.indexOf(e.date.slice(0, 7));
        return i < 0 ? null : { x: x[i], y: y[i], label: e.label };
      }).filter(Boolean);
      Plotly.react(el, [
        { x, y, type: "scatter", mode: "lines", name, line: { color: t.c.s1, width: 2 }, hovertemplate: fmt + "<extra></extra>" },
        { x: ev.map((e) => e.x), y: ev.map((e) => e.y), type: "scatter", mode: "markers", name: "ADR 0004 event",
          marker: { size: 9, color: t.c.s2, line: { color: t.surface, width: 2 } },
          text: ev.map((e) => e.label), hovertemplate: "%{text}<extra></extra>" },
      ], layout(t, {
        shapes, annotations: eraLabels,
        yaxis: Object.assign(layout(t).yaxis, { type: mode === "nominal" ? "log" : "linear",
          title: { text: mode === "nominal" ? "yen per dollar (log scale)" : "index", font: { color: t.muted } } }),
        hovermode: "closest",
      }), CONFIG);
    },

    // Chapter: s, x and q in log-points relative to 1981-01
    "sxq": async (el, t) => {
      const d = await loadData();
      const x = d.month.map(toDate);
      const rel = (a) => a.map((v) => (v == null ? null : v - a[0]));
      const series = [["s (nominal)", d.s, t.c.s1], ["x (relative CPI)", d.x, t.c.s3], ["q = s − x (real)", d.q, t.c.s2]];
      Plotly.react(el, series.map(([n, a, c]) => ({
        x, y: rel(a), name: n, type: "scatter", mode: "lines", line: { color: c, width: 2 },
        hovertemplate: n + ": %{y:.1f}<extra></extra>", connectgaps: false,
      })), layout(t, {
        showlegend: true, legend: { orientation: "h", y: 1.12, font: { color: t.ink } },
        yaxis: Object.assign(layout(t).yaxis, { title: { text: "log-points vs 1981-01", font: { color: t.muted } } }),
        shapes: [{ type: "line", xref: "x", yref: "paper", x0: "2022-01-01", x1: "2022-01-01", y0: 0, y1: 1, line: { color: t.muted, dash: "dot", width: 1 } }],
      }), CONFIG);
    },

    // Chapter: decomposition Δs = Δq + Δx between two months (default 2021-12 → 2026-07)
    "decomp": async (el, t) => {
      const d = await loadData();
      const a = d.month.indexOf(el.dataset.from || "2021-12"), b = d.month.indexOf(el.dataset.to || "2026-07");
      const ds = d.s[b] - d.s[a], dx = d.x[b] - d.x[a], dq = d.q[b] - d.q[a];
      const labels = ["Δq real", "Δx relative prices", "Δs nominal"];
      Plotly.react(el, [{
        type: "waterfall", orientation: "h", y: labels, x: [dq, dx, ds], measure: ["relative", "relative", "total"],
        text: [dq, dx, ds].map((v) => (v > 0 ? "+" : "") + v.toFixed(2)), textposition: "outside",
        textfont: { color: t.ink }, connector: { line: { color: t.grid } },
        increasing: { marker: { color: t.c.s2 } }, decreasing: { marker: { color: t.c.s3 } }, totals: { marker: { color: t.c.s1 } },
        hovertemplate: "%{y}: %{x:.2f} log-points<extra></extra>",
      }], layout(t, {
        margin: { l: 130, r: 24, t: 8, b: 40 }, hovermode: "closest",
        xaxis: Object.assign(layout(t).xaxis, { range: [Math.min(0, ds, dq) - 2, Math.max(ds, dq, ds - dx) * 1.18], title: { text: "log-points, " + d.month[a] + " → " + d.month[b], font: { color: t.muted } } }),
        yaxis: Object.assign(layout(t).yaxis, { autorange: "reversed" }),
      }), CONFIG);
    },

    // Chapter (illustrative): percentage change vs log-point change
    "log-vs-pct": async (el, t) => {
      const r = [], lp = [];
      for (let p = -60; p <= 150; p += 1) { r.push(p); lp.push(100 * Math.log(1 + p / 100)); }
      Plotly.react(el, [
        { x: r, y: r, name: "if log-points equalled %", mode: "lines", line: { color: t.muted, dash: "dot", width: 1.5 }, hovertemplate: "%{x}%<extra></extra>" },
        { x: r, y: lp, name: "100·ln(1 + r)", mode: "lines", line: { color: t.c.s1, width: 2.5 }, hovertemplate: "%{x}% change = %{y:.1f} log-points<extra></extra>" },
      ], layout(t, {
        showlegend: true, legend: { orientation: "h", y: 1.12, font: { color: t.ink } }, hovermode: "closest",
        xaxis: Object.assign(layout(t).xaxis, { title: { text: "percentage change r (%)", font: { color: t.muted } } }),
        yaxis: Object.assign(layout(t).yaxis, { title: { text: "log-point change", font: { color: t.muted } } }),
      }), CONFIG);
    },

    // Journal: simulated null rejection ranges at nominal 2.5 % (ADR 0008 §4–§5, synthetic data)
    "size-ranges": async (el, t) => {
      const rows = [
        ["Andrews–Kim P test", 0.047, 0.107],
        ["WW FM-OLS, Andrews bw, d I(1)", 0.018, 0.028],
        ["WW FM-OLS, Andrews bw, d I(0)", 0.043, 0.077],
        ["WW D-OLS, d I(1)", 0.02, 0.23],
        ["WW FM-OLS, fixed NW bw, d I(1)", 0.02, 0.90],
      ];
      const traces = rows.map(([n, lo, hi]) => ({
        x: [lo, hi], y: [n, n], mode: "lines+markers", line: { color: t.c.s1, width: 4 },
        marker: { size: 9, color: t.c.s1, line: { color: t.surface, width: 2 } },
        hovertemplate: n + ": %{x:.3f}<extra></extra>",
      }));
      const vline = (v, txt, dash) => ({ type: "line", xref: "x", yref: "paper", x0: v, x1: v, y0: 0, y1: 1, line: { color: t.muted, dash, width: 1 } });
      Plotly.react(el, traces, layout(t, {
        margin: { l: 210, r: 16, t: 24, b: 44 }, hovermode: "closest",
        xaxis: Object.assign(layout(t).xaxis, { type: "log", range: [Math.log10(0.012), Math.log10(1)], tickvals: [0.025, 0.05, 0.1, 0.25, 0.5, 0.9], tickangle: 0,
          ticktext: ["2.5%", "5%", "10%", "25%", "50%", "90%"], title: { text: "simulated null rejection rate (log scale)", font: { color: t.muted } } }),
        shapes: [vline(0.025, "nominal", "solid"), vline(0.0375, "screen", "dash")],
        annotations: [
          { x: Math.log10(0.025), y: 1.02, xref: "x", yref: "paper", text: "nominal", showarrow: false, font: { size: 10, color: t.muted }, yanchor: "bottom" },
          { x: Math.log10(0.0375), y: 1.02, xref: "x", yref: "paper", text: "screen", showarrow: false, font: { size: 10, color: t.muted }, yanchor: "bottom", xanchor: "left" },
        ],
      }), CONFIG);
    },

    // Chapter 2: monthly Δs against Δd2 in two eras, with each era's OLS line (real data)
    "monthly-scatter": async (el, t) => {
      const d = await loadData();
      const eras = [["2013–2021", "2013-01", "2021-12", t.c.s1], ["2022–2026-07", "2022-01", "9999", t.c.s2]];
      const traces = [];
      eras.forEach(([name, lo, hi, c]) => {
        const xs = [], ys = [], lab = [];
        for (let i = 1; i < d.month.length; i++) {
          const m = d.month[i];
          if (m < lo || m > hi || d.d2[i] == null || d.d2[i - 1] == null) continue;
          xs.push(d.d2[i] - d.d2[i - 1]); ys.push(d.s[i] - d.s[i - 1]); lab.push(m);
        }
        const f = ols(xs, ys), lo2 = Math.min(...xs), hi2 = Math.max(...xs);
        traces.push({ x: xs, y: ys, text: lab, mode: "markers", type: "scatter", name: name + " months",
          marker: { size: 8, color: c, opacity: 0.75, line: { color: t.surface, width: 1 } },
          hovertemplate: "%{text}<br>Δd %{x:.2f} pp, Δs %{y:.2f}<extra></extra>" });
        traces.push({ x: [lo2, hi2], y: [f.a + f.b * lo2, f.a + f.b * hi2], mode: "lines", type: "scatter",
          name: name + " fit: slope " + f.b.toFixed(2), line: { color: c, width: 2.5 }, hoverinfo: "skip" });
      });
      Plotly.react(el, traces, layout(t, Object.assign(legendTop(t), {
        hovermode: "closest", margin: { l: 56, r: 16, t: 40, b: 44 },
        xaxis: axisTitle(t, "xaxis", "monthly change in 2Y differential Δd (pp)", { zeroline: true, zerolinecolor: t.grid }),
        yaxis: axisTitle(t, "yaxis", "monthly change in USD/JPY Δs (log-points)", { zeroline: true, zerolinecolor: t.grid }),
      })), CONFIG);
    },

    // Chapter 3: the level of s and its monthly change, stacked (real data)
    "levels-changes": async (el, t) => {
      const d = await loadData();
      const x = d.month.map(toDate);
      const lvl = d.s.map((v) => v - d.s[0]);
      const chg = d.s.map((v, i) => (i ? v - d.s[i - 1] : null));
      Plotly.react(el, [
        { x, y: lvl, type: "scatter", mode: "lines", name: "level", line: { color: t.c.s1, width: 2 }, hovertemplate: "level %{y:.1f}<extra></extra>" },
        { x, y: chg, type: "scatter", mode: "lines", name: "monthly change", xaxis: "x2", yaxis: "y2", line: { color: t.c.s3, width: 1.2 }, hovertemplate: "change %{y:.2f}<extra></extra>" },
      ], layout(t, {
        margin: { l: 56, r: 16, t: 24, b: 32 },
        xaxis: Object.assign(layout(t).xaxis, { anchor: "y", showticklabels: false }),
        xaxis2: Object.assign(layout(t).xaxis, { anchor: "y2", matches: "x" }),
        yaxis: axisTitle(t, "yaxis", "s − s₁₉₈₁₋₀₁", { domain: [0.55, 1] }),
        yaxis2: axisTitle(t, "yaxis", "Δs", { domain: [0, 0.42] }),
        annotations: [
          { xref: "paper", yref: "paper", x: 0, y: 1.04, showarrow: false, xanchor: "left", text: "Level of s: wanders, no fixed mean", font: { size: 11, color: t.muted } },
          { xref: "paper", yref: "paper", x: 0, y: 0.47, showarrow: false, xanchor: "left", text: "Monthly change Δs: fluctuates around zero", font: { size: 11, color: t.muted } },
        ],
      }), CONFIG);
    },

    // Chapter 3 (illustrative): one shock sequence fed through AR(1) processes with different φ
    "rw-vs-ar": async (el, t) => {
      const z = rng(7), T = 300, e = Array.from({ length: T }, z);
      const path = (phi) => { const y = [0]; for (let i = 1; i < T; i++) y.push(phi * y[i - 1] + e[i]); return y; };
      const idx = [...Array(T).keys()];
      const series = [["φ = 1 (random walk, unit root)", 1, t.c.s1], ["φ = 0.95 (persistent, stationary)", 0.95, t.c.s2], ["φ = 0.5 (quickly mean-reverting)", 0.5, t.c.s3]];
      Plotly.react(el, series.map(([n, p, c]) => ({ x: idx, y: path(p), name: n, mode: "lines", line: { color: c, width: 2 }, hovertemplate: n + ": %{y:.1f}<extra></extra>" })),
        layout(t, Object.assign(legendTop(t), { margin: { l: 48, r: 16, t: 48, b: 40 },
          xaxis: axisTitle(t, "xaxis", "period"), yaxis: axisTitle(t, "yaxis", "y_t", { zeroline: true, zerolinecolor: t.muted }) })), CONFIG);
    },

    // Chapter 3 (illustrative): t-statistics from regressing independent series on each other
    "spurious": async (el, t) => {
      const z = rng(11), R = 1000, T = 200, tw = [], tr = [];
      for (let r = 0; r < R; r++) {
        const ex = [], ey = [], rx = [0], ry = [0];
        for (let i = 0; i < T; i++) { const a = z(), b = z(); ex.push(a); ey.push(b); if (i) { rx.push(rx[i - 1] + a); ry.push(ry[i - 1] + b); } }
        tw.push(ols(ex, ey).t); tr.push(ols(rx, ry).t);
      }
      const share = (a) => (100 * a.filter((v) => Math.abs(v) > 1.96).length / a.length).toFixed(0) + " %";
      const bins = { start: -40, end: 40, size: 1 };
      Plotly.react(el, [
        { x: tw, type: "histogram", xbins: bins, name: "independent white noise: |t| > 1.96 in " + share(tw), marker: { color: t.c.s1, line: { color: t.surface, width: 1 } }, opacity: 0.85 },
        { x: tr, type: "histogram", xbins: bins, name: "independent random walks: |t| > 1.96 in " + share(tr), marker: { color: t.c.s2, line: { color: t.surface, width: 1 } }, opacity: 0.7 },
      ], layout(t, Object.assign(legendTop(t), { barmode: "overlay", hovermode: "closest", margin: { l: 56, r: 16, t: 56, b: 44 },
        xaxis: axisTitle(t, "xaxis", "OLS t-statistic of the slope (classical se), 1,000 simulations, T = 200", { range: [-40, 40] }),
        yaxis: axisTitle(t, "yaxis", "number of simulations"),
        shapes: [-1.96, 1.96].map((v) => ({ type: "line", xref: "x", yref: "paper", x0: v, x1: v, y0: 0, y1: 1, line: { color: t.muted, dash: "dot", width: 1 } })),
      })), CONFIG);
    },

    // Chapter 4: H1a test S on the z scale. δ̂ and se(δ̂) from notebook 02 (−0.241770, 0.461512)
    "z-test": async (el, t) => {
      const zObs = -0.241770 / 0.461512, c = 1.959964, xs = [], ys = [];
      for (let v = -4; v <= 4.0001; v += 0.02) { xs.push(v); ys.push(normPdf(v)); }
      const area = (lo, hi) => { const ax = [lo], ay = [0]; xs.forEach((v, i) => { if (v >= lo && v <= hi) { ax.push(v); ay.push(ys[i]); } }); ax.push(hi); ay.push(0); return [ax, ay]; };
      const [px, py] = area(-4, zObs), [rx, ry] = area(-4, -c);
      Plotly.react(el, [
        { x: px, y: py, fill: "toself", mode: "lines", line: { width: 0 }, fillcolor: t.c.s1, opacity: 0.35, name: "p_S = Φ(z) = 0.30", hoverinfo: "skip" },
        { x: rx, y: ry, fill: "toself", mode: "lines", line: { width: 0 }, fillcolor: t.c.s2, opacity: 0.8, name: "rejection region of S (2.5 %)", hoverinfo: "skip" },
        { x: xs, y: ys, mode: "lines", line: { color: t.ink, width: 2 }, name: "N(0, 1): distribution of z if δ = 0", hovertemplate: "z = %{x:.2f}<extra></extra>" },
      ], layout(t, Object.assign(legendTop(t), { hovermode: "closest", margin: { l: 48, r: 16, t: 64, b: 44 },
        xaxis: axisTitle(t, "xaxis", "z = δ̂ / se(δ̂)"), yaxis: axisTitle(t, "yaxis", "density"),
        shapes: [{ type: "line", xref: "x", yref: "paper", x0: zObs, x1: zObs, y0: 0, y1: 0.92, line: { color: t.c.s1, width: 2.5 } }],
        annotations: [{ x: zObs, y: 0.92, yref: "paper", text: "observed z = −0.52", showarrow: false, yanchor: "bottom", font: { color: t.ink, size: 11 } },
          { x: -c, y: 0.12, text: "−1.96", showarrow: false, xanchor: "right", font: { color: t.muted, size: 10 } }],
      })), CONFIG);
    },

    // Chapter 4 / cheatsheet: 95 % intervals for δ at three materiality thresholds (notebook 02 output)
    "delta-intervals": async (el, t) => {
      const rows = [["decline ≥ ¼ (sensitivity)", -0.778821, -1.744951, 0.187309, "inconclusive"],
        ["decline ≥ ⅓ (primary)", -0.241770, -1.146316, 0.662777, "inconclusive"],
        ["decline ≥ ½ (sensitivity)", 0.832333, 0.039577, 1.625089, "decline ruled out"]];
      Plotly.react(el, rows.map(([n, est, lo, hi, v], i) => ({
        x: [lo, est, hi], y: [n, n, n], mode: "lines+markers", type: "scatter", name: n,
        line: { color: i === 1 ? t.c.s1 : t.muted, width: 4 }, marker: { size: [9, 13, 9], color: i === 1 ? t.c.s1 : t.muted, line: { color: t.surface, width: 2 } },
        hovertemplate: n + "<br>δ̂ = " + est.toFixed(2) + ", 95 % [" + lo.toFixed(2) + ", " + hi.toFixed(2) + "]<br>" + v + "<extra></extra>",
      })), layout(t, { hovermode: "closest", margin: { l: 170, r: 110, t: 16, b: 44 },
        xaxis: axisTitle(t, "xaxis", "δ = β_new − (1 − threshold)·β_ref, % per pp"),
        shapes: [{ type: "line", xref: "x", yref: "paper", x0: 0, x1: 0, y0: 0, y1: 1, line: { color: t.ink, width: 1.5 } }],
        annotations: rows.map(([n, , , hi, v]) => ({ x: hi, y: n, text: "  " + v, showarrow: false, xanchor: "left", font: { size: 11, color: t.ink } })),
      }), CONFIG);
    },

    // Chapter 4 (illustrative): 50 simulated 95 % intervals for a known mean
    "ci-coverage": async (el, t) => {
      const z = rng(3), mu = 2, n = 25, K = 50, hit = { x: [], y: [], lo: [], hi: [] }, miss = { x: [], y: [], lo: [], hi: [] };
      for (let k = 0; k < K; k++) {
        let s = 0, ss = 0; const v = [];
        for (let i = 0; i < n; i++) { const d = mu + z(); v.push(d); s += d; }
        const m = s / n; v.forEach((d) => (ss += (d - m) ** 2));
        const h = 2.064 * Math.sqrt(ss / (n - 1) / n), g = m - h <= mu && mu <= m + h ? hit : miss;
        g.x.push(m); g.y.push(k + 1); g.lo.push(m - h); g.hi.push(m + h);
      }
      const tr = (g, name, c) => ({ x: g.x, y: g.y, mode: "markers", type: "scatter", name: name + " (" + g.x.length + ")",
        marker: { color: c, size: 7 }, error_x: { type: "data", symmetric: false, array: g.hi.map((h, i) => h - g.x[i]), arrayminus: g.x.map((m, i) => m - g.lo[i]), color: c, thickness: 2, width: 0 },
        hovertemplate: "sample %{y}: [%{customdata[0]:.2f}, %{customdata[1]:.2f}]<extra></extra>", customdata: g.lo.map((l, i) => [l, g.hi[i]]) });
      Plotly.react(el, [tr(hit, "covers the true mean", t.c.s1), tr(miss, "misses", t.c.s2)], layout(t, Object.assign(legendTop(t), {
        hovermode: "closest", margin: { l: 48, r: 16, t: 40, b: 44 },
        xaxis: axisTitle(t, "xaxis", "sample mean and 95 % interval (true mean = 2)"), yaxis: axisTitle(t, "yaxis", "sample number"),
        shapes: [{ type: "line", xref: "x", yref: "paper", x0: mu, x1: mu, y0: 0, y1: 1, line: { color: t.ink, dash: "dot", width: 1.5 } }],
      })), CONFIG);
    },
  };

  function drawAll() {
    if (!window.Plotly) return;
    const t = theme();
    document.querySelectorAll(".kchart[data-chart]").forEach((el) => {
      const f = CHARTS[el.dataset.chart];
      if (f) f(el, t).catch((e) => { el.innerHTML = '<p class="kchart-error">' + e.message + "</p>"; });
    });
  }
  // Toggle buttons: <button data-target="ID" data-mode="real">
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest(".kchart-toggle button");
    if (!b) return;
    const el = document.getElementById(b.dataset.target);
    el.dataset.mode = b.dataset.mode;
    b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    CHARTS[el.dataset.chart](el, theme());
  });
  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(drawAll, 250); });
  new MutationObserver(drawAll).observe(document.body, { attributes: true, attributeFilter: ["data-md-color-scheme"] });
  if (window.document$) window.document$.subscribe(drawAll); else document.addEventListener("DOMContentLoaded", drawAll);
})();
