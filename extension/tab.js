// The WhoScored tab lane's hands, in every whoscored.com tab. It decides
// nothing: the offscreen document hands it a URL (the server chose it and
// when), it fetches that URL from this tab, same-origin with the tab's own
// cookies, and hands back exactly what came. Why a tab: a person's Chrome tab
// gets the page where a script's request is challenged. 
// Why the waiting is not here: Chrome slows the timers of a tab hidden for a
// while; the offscreen document keeps time, and a message wakes this tab.
(() => {
  function connect() {
    if (!chrome.runtime?.id) return; // the extension was reloaded: this old copy stops
    chrome.runtime.sendMessage({ type: "ensure" }).then(() => {
      const port = chrome.runtime.connect({ name: "nutmeg-tab" });
      port.onMessage.addListener(async m => {
        if (m.type !== "fetch") return;
        const t0 = performance.now();
        let out;
        try {
          // no-store: like the direct fetcher, every read goes to WhoScored, never to the browser's cache
          const r = await fetch(m.url, { headers: m.headers || {}, credentials: "include", cache: "no-store" });
          out = { url: m.url, status: r.status, text: await r.text(), error: null };
        } catch (e) {
          out = { url: m.url, status: null, text: null, error: String(e) };
        }
        out.ms = Math.round(performance.now() - t0);
        try { port.postMessage({ type: "fetched", seq: m.seq, result: out }); } catch {}
      });
      port.onDisconnect.addListener(() => setTimeout(connect, 2000));
    }).catch(() => setTimeout(connect, 2000));
  }
  connect();
})();
