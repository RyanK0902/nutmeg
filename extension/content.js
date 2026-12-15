// The minimap, drawn on the page being watched. It holds no state of its
// own: the offscreen document sends the whole state and this draws it.
//
// Over full screen: the minimap is a popover="manual". A popover is shown in
// the top layer, and "the last element in the top layer is rendered on top of
// everything else" (CSS Position 4, Top Layer). Entering full screen moves
// the full-screen element to the end of the top layer, so on every
// fullscreenchange the minimap is shown again, which puts it back on top.
// Full screen hides only auto popovers ("Only Auto and Hint popovers are
// considered"), never a manual one.
(() => {
  if (window.top !== window || document.querySelector("nutmeg-minimap")) return;


  const CSS = `
    :host { all: initial; position: fixed !important; inset: auto; margin: 0; padding: 0; border: 0;
            background: transparent; overflow: visible; color: #fff; z-index: 2147483647; }
    .box { font: 12px/1.35 -apple-system, system-ui, sans-serif; color: #f2f2f2; width: 250px; user-select: none;
           background: rgba(12, 18, 14, .84); border-radius: 8px; padding: 6px 8px 8px; cursor: pointer;
           box-shadow: 0 2px 10px rgba(0,0,0,.5); }
    .box.expanded { width: 400px; max-height: 85vh; overflow-y: auto; }
    .bar { display: flex; align-items: flex-start; gap: 6px; }
    .marks { display: flex; flex-wrap: wrap; gap: 2px 8px; flex: 1; font-size: 11px; }
    .mark.on { color: #6fdc8c; }
    .mic.off { color: #fff; background: #d32f2f; padding: 1px 5px; border-radius: 4px; font-weight: 700; }
    .srv.off { color: #111; background: #ffb300; padding: 1px 5px; border-radius: 4px; font-weight: 700; }
    .srv.unknown { color: #aaa; }
    .mic { cursor: pointer; }
    .mic.idle { color: #eee; background: #616161; padding: 1px 5px; border-radius: 4px; font-weight: 700; }
    .meter { display: inline-flex; align-items: flex-end; gap: 1px; height: 10px; vertical-align: middle; }
    .meter i { width: 3px; height: 2px; background: rgba(255,255,255,.35); border-radius: 1px; } /* silence: a flat line */
    .meter i.lit { height: var(--h); background: #6fdc8c; }
    .interim { color: #cfd8dc; font-style: italic; font-size: 11px; margin: 3px 0 1px; }
    .interim:empty { display: none; }
    .interim::before { content: "hearing: "; font-style: normal; color: #9aa5ab; }
    .collapse { font: 11px system-ui; background: #333; color: #eee; border: 1px solid #555; border-radius: 4px; padding: 0 5px; cursor: pointer; }
    .box.collapsed { width: auto; padding: 4px 8px; border-radius: 12px; }
    .box.collapsed .bar { align-items: center; }
    .tab.off { color: #111; background: #ffb300; padding: 1px 5px; border-radius: 4px; font-weight: 700; }
    .minute { color: #cfd8dc; }
    .price-toggle { font: 11px system-ui; background: #333; color: #eee; border: 1px solid #555; border-radius: 4px;
                    padding: 0 5px; cursor: pointer; }
    .pitch { width: 100%; display: block; margin: 5px 0 2px; }
    .pitch .dir { font-size: 3.4px; fill: rgba(255,255,255,.6); }
    .pitch .zone { fill: rgba(255, 213, 74, .45); stroke: #ffd54a; stroke-width: .4; }
    .pitch .arrow { stroke: #ffd54a; stroke-width: 1; }
    .pitch .spot { fill: #fff; stroke: #111; stroke-width: .4; }
    .pitch .spot-label { font-size: 3.6px; fill: #fff; }
    .pitch-caption { color: #ffd54a; font-size: 11px; margin-bottom: 3px; }
    .note q { font-style: italic; color: #fff; }
    .note q::before { content: "“"; } .note q::after { content: "”"; }
    .age { color: #9aa5ab; font-size: 11px; }
    .answer-minute { color: #9aa5ab; font-size: 11px; margin: 1px 0 2px; }
    .lines { margin: 3px 0; padding-left: 16px; }
    .lines li { margin: 1px 0; }
    .old { opacity: .5; }
    .pending { color: #b0bec5; font-style: italic; margin-top: 3px; }
    .failed { color: #ffb300; margin-top: 3px; }
    table { border-collapse: collapse; width: 100%; margin-top: 4px; font-size: 11px; }
    td, th { padding: 1px 3px; text-align: right; } td:first-child, th:first-child { text-align: left; }
    th { color: #9aa5ab; font-weight: 400; }
    .price { border-top: 1px solid rgba(255,255,255,.15); }
    .price .market { color: #e0e0e0; }
    .price .age { font-size: 10px; }
    .earlier { margin-top: 6px; border-top: 1px solid rgba(255,255,255,.15); padding-top: 3px; }
    .earlier .label { color: #9aa5ab; font-size: 10px; text-transform: uppercase; }
    .earlier-note { color: #b0bec5; font-size: 11px; margin: 2px 0; }
    .earlier-note q::before { content: "“"; } .earlier-note q::after { content: "”"; }
  `;

  const OLD_AFTER_S = 60; // an answer to a note older than this is dimmed: the play has moved on
  const FOLDED_NUMBERS = 4; // with no lines, the folded minimap shows this many numbers (about two lines' room); expanded shows all

  // ---------- small DOM helpers (text only, never HTML from the server) ----------
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") el.className = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
    return el;
  };
  const SVG = "http://www.w3.org/2000/svg";
  const s = (tag, attrs = {}, ...kids) => {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    for (const k of kids) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return el;
  };

  // ---------- the host element, in the top layer ----------
  const host = document.createElement("nutmeg-minimap");
  host.setAttribute("popover", "manual");
  const root = host.attachShadow({ mode: "open" });
  root.append(h("style", {}, CSS));
  const box = h("div", { class: "box", part: "box" });
  root.append(box);
  document.documentElement.append(host);

  // Where the minimap lives: inside the full-screen element when that element
  // can hold children, else at the document's root. Measured 10 Dec (Chrome
  // 158): in full screen, a top-layer popover outside the full-screen element
  // is drawn on top but clicks pass through it; inside it, it is clickable.
  // A <video> or an <iframe> cannot hold it: there it is drawn, not clickable.
  function raise() {
    const fs = document.fullscreenElement;
    const home = fs && !["VIDEO", "IFRAME", "IMG", "CANVAS", "EMBED", "OBJECT"].includes(fs.tagName) ? fs : document.documentElement;
    if (host.parentNode !== home) home.append(host);
    if (host.matches(":popover-open")) host.hidePopover();
    host.showPopover(); // last in the top layer: drawn above the full-screen element
  }
  document.addEventListener("fullscreenchange", raise);
  document.addEventListener("webkitfullscreenchange", raise);
  raise();

  // ---------- state ----------
  let state = null;          // from the offscreen document
  let connected = false;
  let settings = {};
  let expanded = false;

  chrome.storage.local.get(null).then(v => { settings = { ...NUTMEG_DEFAULTS, ...v }; draw(); }); // config.js: one set of defaults
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== "local") return;
    for (const [k, { newValue }] of Object.entries(ch)) settings[k] = newValue;
    draw();
  });

  function connect() {
    // After the extension is reloaded, this old copy's chrome.runtime throws:
    // it stays "not running (reload the page)" and stops trying.
    if (!chrome.runtime?.id) { connected = false; draw(); return; }
    chrome.runtime.sendMessage({ type: "ensure" }).then(() => {
      const port = chrome.runtime.connect({ name: "nutmeg" });
      port.onMessage.addListener(m => {
        if (m.type === "state") { connected = true; state = m.state; draw(); }
        else if (m.type === "level") showLevel(m.level);
        else if (m.type === "interim") interimEl.textContent = m.text;
      });
      port.onDisconnect.addListener(() => { connected = false; draw(); setTimeout(connect, 2000); });
    }).catch(() => { connected = false; draw(); setTimeout(connect, 2000); });
  }
  connect();
  // Every second: ages tick, and a page that re-rendered the minimap away gets it back.
  setInterval(() => { if (!host.isConnected || !host.matches(":popover-open")) raise(); if (state && state.notes.length) draw(); }, 1000);

  // ---------- drawing ----------
  const ago = ms => {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return `${s} s ago`;
    if (s < 3600) return `${Math.floor(s / 60)} min ${s % 60} s ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min ago`;
    return `${Math.floor(s / 86400)} days ago`;
  };
  const cents = v => (v == null ? "–" : `${Math.round(v * 100)}¢`);
  const minute = m => (m == null ? "no data yet" : `data to ${m}'`);

  function marks() {
    const mic = !connected ? { on: false, why: "Nutmeg is not running (reload the page)" } : state.mic;
    const srv = state ? state.server : { ok: null, why: "not checked yet" };
    const tab = state && state.tab;
    return h("div", { class: "marks" }, micPill(mic), meterEl,
      h("span", { class: `mark srv ${srv.ok ? "on" : srv.ok === false ? "off" : "unknown"}`, title: srv.ok ? "server reachable" : `server: ${srv.why}` },
        srv.ok ? "◆ server" : `◆ server ${srv.why}`),
      tab ? h("span", { class: `mark tab ${tab.ok ? "on" : "off"}`, title: tab.outcome || tab.why },
        tab.ok ? "◆ WhoScored tab" : `◆ WhoScored tab: ${tab.why}`) : null, // only while the server asks the tab to fetch
      h("span", { class: "minute" }, minute(srv.data_minute)));
  }

  // The off switch: click the pill (or the toolbar icon, or Alt+Shift+N).
  // In the collapsed pill it is not a switch: a click anywhere on the pill opens the panel.
  function micPill(mic, toggles = true) {
    const flip = !toggles ? null : e => { e.stopPropagation(); chrome.storage.local.set({ micOff: !settings.micOff }); };
    const click = flip ? { onclick: flip } : {};
    if (connected && mic.off) return h("span", { class: "mark mic idle", title: "off: click to listen", ...click }, "○ off");
    return h("span", { class: `mark mic ${mic.on ? "on" : "off"}`, ...click,
      title: mic.on ? "listening: click to turn off" : `not listening: ${mic.why}` }, mic.on ? "● listening" : `● NOT LISTENING: ${mic.why}`);
  }

  // The microphone's level, as the offscreen document measures it (about 10 a second).
  const BARS = 5;
  const meterEl = h("span", { class: "meter", title: "microphone level" },
    Array.from({ length: BARS }, (_, i) => h("i", { style: `--h: ${4 + i * 1.5}px` })));
  function showLevel(level) {
    [...meterEl.children].forEach((bar, i) => bar.classList.toggle("lit", level > i / BARS));
  }
  // The words Chrome has so far, while he is talking; the note replaces them when it is final.
  const interimEl = h("div", { class: "interim" });

  // The pill keeps every fault in sight (it is the default view): the server,
  // amber when it is down or the newest finished note got no answer, and the
  // tab lane while the server asks it to fetch. All well, they are bare marks.
  function pillMarks() {
    if (!state) return [];
    const srv = state.server, done = state.notes.find(n => n.status !== "sending");
    const why = srv.ok === false ? srv.why : done && done.status === "failed" ? `no answer: ${done.why}` : "";
    return [
      h("span", { class: `mark srv ${why ? "off" : srv.ok ? "on" : "unknown"}`, title: why || (srv.ok ? "server reachable" : srv.why) }, why ? `◆ ${why}` : "◆"),
      state.tab ? h("span", { class: `mark tab ${state.tab.ok ? "on" : "off"}`, title: state.tab.outcome || state.tab.why },
        state.tab.ok ? "◆ tab" : `◆ WhoScored tab: ${state.tab.why}`) : null,
    ];
  }

  function collapseButton() {
    return h("button", { class: "collapse", title: "shrink to a pill",
      onclick: e => { e.stopPropagation(); chrome.storage.local.set({ collapsed: true }); } }, "–");
  }

  function priceToggle() {
    return h("button", {
      class: "price-toggle", title: settings.priceHidden ? "show the price" : "hide the price",
      onclick: e => { e.stopPropagation(); chrome.storage.local.set({ priceHidden: !settings.priceHidden }); },
    }, settings.priceHidden ? "¢ off" : "¢ on");
  }

  function priceRows(price) {
    if (settings.priceHidden || !Array.isArray(price) || !price.length) return null;
    return h("table", { class: "price" },
      price.map(p => h("tr", {},
        h("td", { class: "market" }, p.market),
        h("td", {}, `${cents(p.bid)} / ${cents(p.ask)}`),
        h("td", { class: "age" }, p.as_of ? ago(Date.parse(p.as_of)) : ""))));
  }

  // Two shapes (hq's ruling, 11 Dec): {label, home, away} is a figure per
  // team (a player's figure has the other side null); {label, value} is one
  // for the whole match. Values are drawn as given; null is drawn as nothing.
  function numbers(nums, teams) {
    if (!Array.isArray(nums) || !nums.length) return null;
    const v = x => (x == null ? "" : String(x));
    const perTeam = nums.filter(n => !("value" in n)), whole = nums.filter(n => "value" in n);
    return h("table", { class: "numbers" },
      perTeam.length ? h("tr", {}, h("th", {}, ""), h("th", {}, teams?.home || "home"), h("th", {}, teams?.away || "away")) : null,
      perTeam.map(n => h("tr", {}, label(n), h("td", {}, v(n.home)), h("td", {}, v(n.away)))),
      whole.map(n => h("tr", {}, label(n), h("td", { colspan: 2 }, v(n.value)))));
  }
  // The short label is drawn; the full definition (`detail`, brain #567) is its hover text.
  function label(n) {
    return h("td", n.detail && n.detail !== n.label ? { title: n.detail } : {}, n.label);
  }

  // The remark as quoted: what brain says was meant (the match's names put
  // right), with what Chrome heard on hover; with no "meant", as heard.
  function said(n) {
    const meant = n.status === "answered" && n.answer && n.answer.meant;
    return meant && meant !== n.text ? h("q", { title: `heard: ${n.text}` }, meant) : h("q", {}, n.text);
  }

  // The newest note always leads, as heard. Its answer, the previous answer,
  // or a failure follows; an answer never appears under a note it doesn't answer.
  function newest(full) {
    const n = state.notes[0];
    const head = h("div", { class: "note" }, said(n), h("span", { class: "age" }, ` heard ${ago(n.heard_at)}`));
    if (n.status === "sending") return h("div", {}, head, h("div", { class: "pending" }, "waiting for the answer…"));
    if (n.status === "failed") return h("div", {}, head, h("div", { class: "failed" }, `no answer: ${n.why}`));
    const a = n.answer || {};
    const old = (Date.now() - n.heard_at) / 1000 > OLD_AFTER_S;
    const lines = a.lines && a.lines.length ? a.lines : null;
    return h("div", { class: old ? "old" : "" }, head,
      h("div", { class: "answer-minute" }, minute(a.data_minute), a.nodes && a.nodes.length ? ` · ${a.nodes.map(x => x.label).join(" · ")}` : " · no matching node"),
      lines ? h("ul", { class: "lines" }, lines.map(l => h("li", {}, l))) : null, // short, at most three (brain #567)
      priceRows(a.price), // before the numbers: a long table must never push the price out of sight
      full ? numbers(a.numbers, a.teams) : !lines ? numbers((a.numbers || []).slice(0, FOLDED_NUMBERS), a.teams) : null);
  }

  function earlier() {
    const rest = state.notes.slice(1);
    if (!rest.length) return null;
    return h("div", { class: "earlier" }, h("div", { class: "label" }, "earlier"),
      rest.map(n => h("div", { class: "earlier-note" }, said(n), ` ${ago(n.heard_at)} · `,
        n.status === "answered" ? (n.answer.lines?.[0] || "answered") : n.status === "failed" ? `no answer: ${n.why}` : "waiting…")));
  }

  function draw() {
    const [v, side] = (settings.corner || "top-right").split("-");
    if (!dragging) host.style.cssText = `${v}: 12px; ${side}: 12px;`; // mid-drag it follows the pointer
    if (settings.collapsed) { // one small pill: listening or off, and the level
      box.className = "box collapsed";
      const mic = !connected ? { on: false, why: "Nutmeg is not running (reload the page)" } : state.mic;
      return box.replaceChildren(h("div", { class: "bar", title: "click to open" }, micPill(mic, false), meterEl, ...pillMarks()));
    }
    box.className = `box ${expanded ? "expanded" : ""}`;
    const a = state && state.notes[0] && state.notes[0].status === "answered" ? state.notes[0].answer : null;
    box.replaceChildren(...[
      h("div", { class: "bar" }, marks(), priceToggle(), collapseButton()),
      interimEl,
      drawPitch(a && a.pitch, a && a.teams),
      !state || !state.notes.length ? h("div", { class: "pending" }, "Say what you see.") : newest(expanded),
      expanded && state ? earlier() : null,
    ].filter(Boolean)); // replaceChildren would write a null as the text "null"
  }
  box.addEventListener("click", () => {
    if (dragged) { dragged = false; return; } // the end of a drag is not a click
    if (settings.collapsed) return chrome.storage.local.set({ collapsed: false });
    expanded = !expanded; draw();
  });

  // Drag the minimap to another corner: it lands in the corner nearest where it
  // is let go, and that is the same corner setting the options page writes.
  // The drag is followed on the whole page: the pointer leaves the box at once
  // (measured 14 Dec: the first move already lands outside it). Once it is a
  // drag, the pointer is captured: over a cross-origin iframe the page gets no
  // events at all (measured: the release over one was lost).
  let dragging = false, dragged = false;
  box.addEventListener("pointerdown", e => {
    dragged = false; // a press starts fresh: only the click ending a drag is swallowed
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY;
    let x = x0, y = y0;
    const move = ev => {
      if (ev.buttons === 0) return end(); // no button held: the release went somewhere unseen (over an iframe)
      if (!dragging && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return; // a click wobbles a little
      if (!dragging) { dragging = true; try { box.setPointerCapture(ev.pointerId); } catch {} }
      x = ev.clientX; y = ev.clientY;
      host.style.cssText = `left: ${x - 20}px; top: ${y - 10}px;`;
    };
    // The drag ends on whichever comes first: the release, a cancel, the capture ending, or a
    // move with no button held. It lands by the last place it was dragged to. (Measured 14 Dec
    // with CDP's synthetic mouse: a release over a cross-origin iframe reached none of the first three.)
    const end = () => {
      removeEventListener("pointermove", move, true);
      for (const t of ["pointerup", "pointercancel"]) removeEventListener(t, end, true);
      box.removeEventListener("lostpointercapture", end);
      if (!dragging) return;
      dragging = false; dragged = true;
      chrome.storage.local.set({ corner: `${y < innerHeight / 2 ? "top" : "bottom"}-${x < innerWidth / 2 ? "left" : "right"}` });
      draw();
    };
    addEventListener("pointermove", move, true);
    for (const t of ["pointerup", "pointercancel"]) addEventListener(t, end, true);
    box.addEventListener("lostpointercapture", end);
  });

  // ---------- the pitch ----------
  // Drawn 105 x 68, home attacking left to right. Coordinates are WhoScored's,
  // for the team named in pitch.team: x 0->100 from own goal to the opponent's,
  // y 0->100 right to left. The away team's are mirrored onto the same picture.
  function toPitch(team, x, y) {
    const away = team === "away";
    const X = away ? 100 - x : x, Y = away ? y : 100 - y;
    return [X * 1.05, Y * 0.68];
  }

  function drawPitch(p, teams) {
    const W = 105, H = 68, line = { fill: "none", stroke: "rgba(255,255,255,.55)", "stroke-width": 0.5 };
    const svg = s("svg", { viewBox: `-2 -2 ${W + 4} ${H + 4}`, class: "pitch" },
      s("rect", { x: 0, y: 0, width: W, height: H, fill: "#1f5f34", stroke: "rgba(255,255,255,.7)", "stroke-width": 0.6 }),
      s("line", { x1: W / 2, y1: 0, x2: W / 2, y2: H, ...line }),
      s("circle", { cx: W / 2, cy: H / 2, r: 9.15, ...line }),
      s("rect", { x: 0, y: (H - 40.3) / 2, width: 16.5, height: 40.3, ...line }),
      s("rect", { x: W - 16.5, y: (H - 40.3) / 2, width: 16.5, height: 40.3, ...line }),
      s("text", { x: 3, y: H - 3, class: "dir" }, `${teams?.home || "home"} →`),
      s("text", { x: W - 3, y: H - 3, class: "dir", "text-anchor": "end" }, `← ${teams?.away || "away"}`));
    if (p) {
      const team = p.team || "home";
      for (const z of p.zones || []) {
        const [ax, ay] = toPitch(team, z.x0, z.y0), [bx, by] = toPitch(team, z.x1, z.y1);
        svg.append(s("rect", { x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay), class: "zone" }));
      }
      for (const r of p.arrows || []) {
        const [ax, ay] = toPitch(team, r.x0, r.y0), [bx, by] = toPitch(team, r.x1, r.y1);
        svg.append(s("line", { x1: ax, y1: ay, x2: bx, y2: by, class: "arrow", "marker-end": "url(#nm-head)" }));
      }
      for (const sp of p.spots || []) {
        const [x, y] = toPitch(team, sp.x, sp.y);
        svg.append(s("circle", { cx: x, cy: y, r: 1.8, class: "spot" }));
        if (sp.label) svg.append(s("text", { x: x + 2.5, y: y + 1.5, class: "spot-label" }, sp.label));
      }
      svg.prepend(s("defs", {}, s("marker", { id: "nm-head", viewBox: "0 0 6 6", refX: 5, refY: 3, markerWidth: 4, markerHeight: 4, orient: "auto" },
        s("path", { d: "M0,0 L6,3 L0,6 z", fill: "#ffd54a" }))));
    }
    // The caption is whatever of highlight and players is present; with neither, no caption.
    const said = p ? [p.highlight, (p.players || []).join(", ")].filter(Boolean).join(" · ") : "";
    const caption = said ? h("div", { class: "pitch-caption" }, said) : null;
    return h("div", { class: "pitch-wrap" }, svg, caption);
  }
})();
