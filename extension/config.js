// The settings and their defaults, shared by every part of the extension.
// Stored in chrome.storage.local; the options page writes them.
const NUTMEG_DEFAULTS = {
  server: "http://127.0.0.1:8811", // the Nutmeg server (the stand-in or the real one)
  lang: "en-GB",                   // the language speech recognition listens for
  corner: "top-right",             // where the minimap sits
  priceHidden: false,              // hidden means never drawn, anywhere
  micOff: false,                   // the off switch: the microphone is released until the user turns it on
  collapsed: true,                 // the minimap shrunk to one small pill; a fresh install starts so, and opens on a click
                                   // (the open panel can cover a page's own controls)
};
