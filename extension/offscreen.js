// The offscreen document: an invisible extension page that stays open while
// Chrome runs. It listens, sends each remark to the server, watches the
// server's health, and holds all of Nutmeg's state. Every minimap (one per
// tab) connects here by a port and draws whatever state it is sent.
//
// Why here and not in the video page: the microphone is allowed once for the
// extension and works on every site, whatever that site's own permissions;
// a page navigating or reloading does not stop listening. (Measured 10 Dec:
// an offscreen document cannot show the permission prompt itself, so the
// options page asks once; after that it listens with no prompt.)

const KEEP_NOTES = 8;          // the minimap shows the newest; the expanded view lists a few more
const HEALTH_EVERY_MS = 5000;  // a dead server shows within about 5 s
const HEALTH_WAIT_MS = 4000;   // an answer slower than this counts as unreachable (shorter than the interval)
const START_GAP_MS = 1000;     // listening is (re)started at most once a second
// An answer not back in 30 s is marked failed: above brain's own worst case
// (its model call times out at 10 s and retries once, plus up to 5 s for the
// Keychain read), so only a hung server reaches it.
const NOTE_WAIT_MS = 30000;

// The mark is red when nothing has listened for 2 s. Chrome ends sessions by
// itself all the time: after ~8 s of silence, and every 5 minutes with a
// "network" error (measured over 45 min, 10 Dec). Each restarts within a
// second, so those never show; a real stop shows within ~3 s.
const RED_AFTER_MS = 2000;
// A session with no result for 15 s is restarted (checked every second). A
// healthy one rarely gets there: Chrome ends a silent session itself after
// ~8 s. A deaf one does: once in 45 min a session stayed open 155 s hearing
// speech and returning nothing. Measured 11 Dec with remarks 45-90 s apart over
// a noise floor: it fired 3 times in 23 min, cost no remark, and a restart
// takes 20 ms (median of 141). The restart also takes a fresh microphone track
// (see freshTrack below).
const DEAF_AFTER_MS = 15000;

// Why nothing is listening, for the red mark.
const STOPPED_BY = {
  "not-allowed": "microphone not allowed: open Nutmeg's options and allow it",
  "service-not-allowed": "speech recognition not allowed in this Chrome",
  "audio-capture": "no microphone found",
  "network": "speech service unreachable (network)",
  "language-not-supported": "language not supported",
};

let settings = null;
const state = {
  mic: { on: false, why: "starting", off: false }, // off: the user switched listening off (the microphone is released)
  server: { ok: null, why: "not checked yet", data_minute: null },
  notes: [], // newest first: {id, text, heard_at, status: sending|answered|failed, answer, why, answered_at}
  tab: null, // the WhoScored tab lane: null while the server asks for nothing, else {ok, why, outcome}
};

// ---------- the minimaps ----------
const ports = new Set();
function sendAll(m) {
  for (const p of ports) { try { p.postMessage(m); } catch { ports.delete(p); } }
}
const broadcast = () => sendAll({ type: "state", state });
chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "nutmeg") return;
  ports.add(port);
  port.onDisconnect.addListener(() => ports.delete(port));
  port.postMessage({ type: "state", state });
});

function setMic(on, why = "") {
  const off = !!settings?.micOff;
  if (state.mic.on === on && state.mic.why === why && state.mic.off === off) return;
  state.mic = { on, why, off };
  broadcast();
}

let listening = false, why = "starting", redTimer = null;
function listeningNow(yes, reason) {
  if (reason) why = reason;
  listening = yes;
  if (yes) { clearTimeout(redTimer); redTimer = null; return setMic(true); }
  if (!state.mic.on) return setMic(false, why); // already red: keep the reason current
  if (!redTimer) redTimer = setTimeout(() => { redTimer = null; if (!listening) setMic(false, why); }, RED_AFTER_MS);
}

// ---------- listening ----------
let track = null, rec = null, lastStart = 0, startTimer = null, lastResult = 0;

function startSoon() {
  if (startTimer) return;
  const wait = Math.max(0, lastStart + START_GAP_MS - Date.now());
  startTimer = setTimeout(() => { startTimer = null; listen(); }, wait);
}

// One session at a time, including while the microphone is being asked for: a
// device change or mute during a pending getUserMedia would otherwise start a
// second session, and every remark would be sent twice.
let starting = false;
async function listen() {
  if (rec || starting || !settings || settings.micOff) return;
  starting = true;
  try { await startSession(); } finally { starting = false; }
}

async function startSession() {
  lastStart = Date.now();
  if (!track || track.readyState === "ended") {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (settings.micOff) { stream.getTracks().forEach(t => t.stop()); return; } // switched off while asking
      track = stream.getAudioTracks()[0];
      track.addEventListener("ended", () => listeningNow(false, "microphone disconnected"));
      track.addEventListener("mute", freshTrack);
      meter(track);
    } catch (e) {
      track = null;
      listeningNow(false, e.name === "NotAllowedError" ? STOPPED_BY["not-allowed"]
        : e.name === "NotFoundError" ? STOPPED_BY["audio-capture"] : `microphone: ${e.name}`);
      return startSoon();
    }
  }
  const r = new webkitSpeechRecognition();
  r.continuous = true;     // one session holds many remarks
  r.interimResults = true; // words in progress are shown as he talks; a note is still one final result (Chrome ends it at a pause)
  r.maxAlternatives = 3;   // Chrome's other readings go with the note: brain picks the one that fits this match's names
  r.lang = settings.lang;
  r.onaudiostart = () => { lastResult = Date.now(); listeningNow(true); };
  let unsaid = []; // the session's newest unfinished words, with their alternatives
  r.onresult = e => {
    lastResult = Date.now();
    let interim = "";
    unsaid = [];
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) heard([...e.results[i]].map(a => a.transcript));
      else { interim += e.results[i][0].transcript; unsaid = [interim]; }
    }
    sendAll({ type: "interim", text: interim.trim() });
  };
  r.onerror = e => {
    why = STOPPED_BY[e.error] || `speech recognition: ${e.error}`;
    if (STOPPED_BY[e.error]) {
      if (e.error === "audio-capture" || e.error === "not-allowed") track = null; // ask for the device again
    }
  };
  // A session can end mid-remark (its 5-minute "network" end, a restart, the off
  // switch); Chrome then never finalises the words so far. They are sent as a note.
  r.onend = () => {
    if (rec === r) rec = null;
    if (unsaid.length) { heard(unsaid, true); unsaid = []; }
    sendAll({ type: "interim", text: "" });
    if (settings.micOff) return;
    listeningNow(false); startSoon();
  };
  rec = r;
  try { r.start(track); } catch (e) { rec = null; listeningNow(false, `could not start: ${e.message}`); startSoon(); }
}

setInterval(() => { if (rec && listening && Date.now() - lastResult > DEAF_AFTER_MS) freshTrack(); }, 1000);

// One rule for a microphone that stays open but goes silent: drop the track and
// open a fresh one (the system's input as it is now) whenever the devices change,
// the track goes muted, or a session has gone 15 s with no result. Seen 14 Dec:
// after the user switched macOS input and output (a Bluetooth headset going to call
// mode and back), the panel said listening and no note reached the server for
// 35 min; the old track was never replaced because it never "ended".
function freshTrack() {
  if (settings?.micOff) return;
  if (track) { track.stop(); track = null; }
  meter(null);
  if (rec) rec.abort(); // its end starts listening again, on a fresh track
  else startSoon();
}
navigator.mediaDevices.addEventListener("devicechange", freshTrack);

// ---------- the off switch ----------
// Off releases the microphone (the track is stopped, so macOS shows it unused),
// it does not just ignore what is heard. On asks for it again.
function switchMic() {
  if (!settings.micOff) { setMic(false, "starting"); return listen(); }
  clearTimeout(startTimer); startTimer = null;
  clearTimeout(redTimer); redTimer = null; listening = false;
  if (rec) { const r = rec; rec = null; r.abort(); }
  if (track) { track.stop(); track = null; }
  meter(null);
  sendAll({ type: "interim", text: "" });
  setMic(false, "off");
}

// ---------- the level meter ----------
// The microphone's own level, about 10 times a second, so the user sees it is
// hearing him. Read with an AnalyserNode on the same track recognition uses.
const LEVEL_EVERY_MS = 100;
// Shown from -60 dBFS (a quiet room) to -10 dBFS (loud speech close to the mic):
// unmeasured on most headsets; the meter is relative, so only its spread depends on it.
const LEVEL_FLOOR_DB = -60, LEVEL_TOP_DB = -10;
let audio = null, source = null, levelTimer = null;
function meter(t) {
  clearInterval(levelTimer); levelTimer = null;
  if (source) { source.disconnect(); source = null; }
  if (!t) return sendAll({ type: "level", level: 0 });
  audio = audio || new AudioContext();
  if (audio.state === "suspended") audio.resume().catch(() => {});
  source = audio.createMediaStreamSource(new MediaStream([t]));
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  levelTimer = setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    const db = 10 * Math.log10(sum / buf.length + 1e-12);
    sendAll({ type: "level", level: Math.min(1, Math.max(0, (db - LEVEL_FLOOR_DB) / (LEVEL_TOP_DB - LEVEL_FLOOR_DB))) });
  }, LEVEL_EVERY_MS);
}

// ---------- notes ----------
let nextId = 1;
// alternatives: Chrome's readings of one remark, best first.
// cut: the session ended before Chrome finalised these words.
function heard(alternatives, cut = false) {
  const alts = alternatives.map(a => a.trim()).filter(Boolean);
  if (!alts.length) return;
  const n = { id: nextId++, text: alts[0], alternatives: alts, heard_at: Date.now(), status: "sending", ...(cut ? { cut } : {}) };
  state.notes.unshift(n);
  state.notes.length = Math.min(state.notes.length, KEEP_NOTES);
  broadcast();
  send(n);
}

async function send(n) {
  try {
    const r = await fetch(`${settings.server}/note`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note: n.text, alternatives: n.alternatives }),
      signal: AbortSignal.timeout(NOTE_WAIT_MS),
    });
    if (!r.ok) throw new Error(`server answered HTTP ${r.status}`);
    n.answer = await r.json();
    n.status = "answered";
  } catch (e) {
    n.status = "failed";
    n.why = e instanceof TypeError ? "server unreachable"
      : e.name === "TimeoutError" ? `nothing back in ${NOTE_WAIT_MS / 1000} s` : e.message;
    if (e instanceof TypeError) setServer({ ok: false, why: "unreachable", data_minute: state.server.data_minute });
  }
  n.answered_at = Date.now();
  broadcast();
}

// ---------- server health ----------
function setServer(s) {
  const same = JSON.stringify(s) === JSON.stringify(state.server);
  state.server = s;
  if (!same) broadcast();
}
async function health() {
  if (!settings) return;
  try {
    const r = await fetch(`${settings.server}/health`, { signal: AbortSignal.timeout(HEALTH_WAIT_MS) });
    const j = await r.json();
    if (r.ok && j.ok === true) setServer({ ok: true, why: "", data_minute: j.data_minute ?? null });
    else setServer({ ok: false, why: "server not ready", data_minute: j.data_minute ?? null });
  } catch {
    setServer({ ok: false, why: "unreachable", data_minute: state.server.data_minute });
  }
}

// ---------- the WhoScored tab lane ----------
// The server says what to fetch and when;
// a whoscored.com tab fetches it and this posts the result back. The rules
// (cadence, jitter, which match, when to stop) are all the server's. The
// waiting is here and not in the tab: Chrome slows a hidden tab's timers,
// while this document's 1 s check ran each second through 45-min runs.
const LANE_RETRY_MS = 30000;     // the shape's rule: no good reply, post {} again after 30 s
const TAB_FETCH_WAIT_MS = 20000; // a tab that gives nothing back in 20 s is reported, so one hung request never stops the lane
const tabs = [];                 // connected whoscored.com tabs, oldest first; the oldest fetches
let waiting = null, seq = 0;

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "nutmeg-tab") return;
  tabs.push(port);
  port.onMessage.addListener(m => { if (m.type === "fetched" && waiting && m.seq === waiting.seq) waiting.done(m.result); });
  port.onDisconnect.addListener(() => {
    tabs.splice(tabs.indexOf(port), 1);
    if (waiting && waiting.port === port) waiting.done(failedFetch(waiting.url, "the whoscored.com tab closed"));
  });
});

const failedFetch = (url, error) => ({ url, status: null, text: null, error, ms: null });
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Every URL the server names gets an answer, a failed one included, so the
// server keeps the beat and can stop asking; no tab open is one more failure.
function fetchInTab(port, next) {
  if (!port) return Promise.resolve(failedFetch(next.url, "no whoscored.com tab open"));
  return new Promise(resolve => {
    const done = r => { clearTimeout(timer); waiting = null; resolve(r); };
    const timer = setTimeout(() => done(failedFetch(next.url, `nothing back from the tab in ${TAB_FETCH_WAIT_MS / 1000} s`)), TAB_FETCH_WAIT_MS);
    waiting = { seq: ++seq, port, url: next.url, done };
    try { port.postMessage({ type: "fetch", seq: waiting.seq, url: next.url, headers: next.headers || {} }); }
    catch { done(failedFetch(next.url, "the whoscored.com tab closed")); }
  });
}

async function ask(body) {
  for (;;) {
    try {
      const r = await fetch(`${settings.server}/whoscored`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        signal: AbortSignal.timeout(NOTE_WAIT_MS),
      });
      const j = r.ok ? await r.json() : null;
      if (j && j.next && typeof j.next.in_s === "number") return j;
    } catch {}
    body = {};
    await sleep(LANE_RETRY_MS);
  }
}

function setTab(t) {
  if (JSON.stringify(t) === JSON.stringify(state.tab)) return;
  state.tab = t;
  broadcast();
}

async function lane() {
  let reply = await ask({});
  if (!reply.next.url) setTab(null);
  for (;;) {
    await sleep(reply.next.in_s * 1000);
    const r = reply.next.url ? await fetchInTab(tabs[0], reply.next) : {};
    reply = await ask(r);
    // The mark shows only while the server asks the tab to fetch, and says how the last fetch went.
    setTab(!reply.next.url ? null : !r.url ? state.tab : { ok: !r.error && r.status === 200, outcome: reply.outcome || "",
      why: !tabs.length ? "open a whoscored.com tab" : r.error || (r.status === 200 ? "" : `HTTP ${r.status}`) });
  }
}

// ---------- settings ----------
chrome.runtime.onMessage.addListener(msg => {
  if (msg.type !== "settings-changed") return;
  const langChanged = settings && settings.lang !== msg.settings.lang;
  const offChanged = settings && settings.micOff !== msg.settings.micOff;
  settings = msg.settings;
  health();
  if (offChanged) return switchMic();
  if (langChanged && rec) rec.abort(); // ends the session; it restarts in the new language
});

(async () => {
  settings = await chrome.runtime.sendMessage({ type: "settings" });
  if (settings.micOff) setMic(false, "off"); else listen();
  health();
  setInterval(health, HEALTH_EVERY_MS);
  lane();
})();
