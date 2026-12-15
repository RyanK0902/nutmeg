const $ = id => document.getElementById(id);

(async () => {
  const s = { ...NUTMEG_DEFAULTS, ...(await chrome.storage.local.get(Object.keys(NUTMEG_DEFAULTS))) };
  for (const k of ["server", "lang", "corner"]) $(k).value = s[k];
  $("priceHidden").checked = s.priceHidden;
})();

function save(k, v) {
  chrome.storage.local.set({ [k]: v });
  $("saved").textContent = `Saved ${new Date().toLocaleTimeString()}.`;
}
$("server").addEventListener("change", () => {
  const v = $("server").value.trim().replace(/\/+$/, "");
  if (!/^http:\/\/[^/]+$/.test(v)) { $("saved").textContent = "The address looks like http://127.0.0.1:8811 (http, a host, a port)."; return; }
  $("server").value = v; save("server", v);
});
for (const k of ["lang", "corner"]) $(k).addEventListener("change", () => save(k, $(k).value));
$("priceHidden").addEventListener("change", () => save("priceHidden", $("priceHidden").checked));

// Microphone permission belongs to the extension's origin, so asking here
// (a visible extension page) is what lets the offscreen listener use it.
$("allow-mic").addEventListener("click", async () => {
  const out = $("mic-result");
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: true });
    const label = st.getAudioTracks()[0]?.label || "microphone";
    st.getTracks().forEach(t => t.stop());
    out.className = "ok"; out.textContent = ` Allowed: ${label}.`;
  } catch (e) {
    out.className = "bad";
    out.textContent = e.name === "NotFoundError" ? " No microphone is connected to this computer."
      : ` Not allowed (${e.name}). If Chrome stopped asking, click the icon at the left of the address bar and set Microphone to Allow.`;
  }
});
