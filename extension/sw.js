// Service worker. Its one job: keep the offscreen document (where listening
// happens) open, and hand it the settings. Everything else lives there.
importScripts("config.js");

async function ensureOffscreen() {
  const have = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (have.length) return;
  try {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["USER_MEDIA"],
      justification: "Listen to the microphone and turn speech into notes.",
    });
  } catch (e) {
    // Two callers racing: the second create fails because one already exists.
    if (!String(e).includes("Only a single offscreen")) throw e;
  }
}

async function settings() {
  return { ...NUTMEG_DEFAULTS, ...(await chrome.storage.local.get(Object.keys(NUTMEG_DEFAULTS))) };
}

chrome.runtime.onStartup.addListener(ensureOffscreen);
chrome.runtime.onInstalled.addListener(ensureOffscreen);
// The off switch: the toolbar icon, the shortcut (Alt+Shift+N, rebindable in
// chrome://extensions/shortcuts) and the minimap's pill all flip one setting.
async function toggleMic() {
  const { micOff } = await chrome.storage.local.get("micOff");
  await chrome.storage.local.set({ micOff: !micOff });
}
async function badge() {
  const { micOff } = await chrome.storage.local.get("micOff");
  await chrome.action.setBadgeText({ text: micOff ? "off" : "" });
  await chrome.action.setTitle({ title: micOff ? "Nutmeg is off: click to listen" : "Nutmeg is listening: click to turn off (right-click for options)" });
}
chrome.action.onClicked.addListener(toggleMic);
chrome.commands.onCommand.addListener(c => { if (c === "toggle-listening") toggleMic(); });
chrome.runtime.onStartup.addListener(badge);
chrome.runtime.onInstalled.addListener(badge);

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === "ensure") { ensureOffscreen().then(() => reply(true), e => reply(String(e))); return true; }
  if (msg.type === "settings") { settings().then(reply); return true; }
});

chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== "local") return;
  if ("micOff" in changes) badge();
  if (!("server" in changes || "lang" in changes || "micOff" in changes)) return;
  await ensureOffscreen();
  chrome.runtime.sendMessage({ type: "settings-changed", settings: await settings() }).catch(() => {});
});
