# Nutmeg

**A football-watching companion for Claude.** You watch a match and say what you notice ("Saka keeps beating his man"). Claude answers in a couple of lines with figures from the match's event data, the match minute, and the betting market's price. It gives context only: Nutmeg never predicts a result or recommends a bet.

▶ **[Demo video](media/nutmeg-demo.mp4)**

## Use it: the `/nutmeg` skill for Claude in Chrome

You need [Claude in Chrome](https://claude.com/chrome) and any Claude plan.

1. Download [`nutmeg-skill.zip`](nutmeg-skill.zip).
2. In Claude, open **Settings → Capabilities** and turn on **Create and edit files** (this is what lets skills run).
3. Open **Plugins** in Claude's sidebar, click **Add**, upload `nutmeg-skill.zip`, and switch the skill on.

Then start a match:

1. Open your stream in Chrome.
2. Open Claude's side panel.
3. Type `/nutmeg Tottenham v Arsenal` (or paste the WhoScored and Polymarket links).

Claude opens the match pages and reads the lineups. After that, just talk. At half-time it asks for your read before it gives its own summary. At full time it can build a recap of your notes against the price.

### What it sounds like

A real session, looking back on Hull 2-0 Tottenham (14 Dec 2026), trimmed:

> **You:** spurs press felt really high in the second half but hull never conceded?
>
> **Claude:** Two different things show up here: where Spurs had the ball, and how they won it back.
>
> | Spurs | 1st half | 2nd half |
> |---|---|---|
> | Final-third touches | 97 | 185 |
> | Ball wins in Hull's last 40% of the pitch | 3 | 3 |
> | Hull passes allowed per defensive action | 17.8 | 11.6 |
>
> **For a high press:** Hull got fewer passes per Spurs challenge, and completed only 38 of 78 passes after the break. **Against:** Spurs won it high no more often than before. **Why no goal:** of 16 second-half shots, 5 were saved, 5 blocked and 6 off target. Only one was a big chance: Porro's, blocked at 93'. Hull made 29 clearances, up from 11.
>
> Data to 96' (full time). Price: settled at Hull 100%. I've logged that as your first note.
>
> **You:** who was hull's most involved player, and where did his touches come from?
>
> **Claude:** By touches it was the goalkeeper, Tzolakis, with 52 (48 in his own box). The most involved outfielder was Mendy, the left-sided centre-back, with 44: 25 in his own third, 18 in the middle, 1 in the final third. Hull's top four were the keeper and the three centre-backs.

Before it started, Claude noticed the match was over. It held back the score and asked whether you were watching a replay.

The skill is two text files:
- [`SKILL.md`](skill/nutmeg/SKILL.md): the rules;
- [`reference/lookup.md`](skill/nutmeg/reference/lookup.md): 57 kinds of remark, each mapped to the WhoScored figures that answer it.

## The prototype: a voice extension

[`extension/`](extension) is the Chrome extension from the demo.
- It listens through the microphone.
- It draws each answer on a small pitch in the corner of the page.
- The price sits beside it.

It talks to a local server, kept private, that keeps the match data and writes the answer. So it does nothing on its own. It's here to show how it works. To look at it: `chrome://extensions` → Developer mode → **Load unpacked** → choose the `extension` folder.

## Notes

- Personal use. Nutmeg reads only pages you open in your own browser, at a human pace.
- It isn't affiliated with WhoScored, Polymarket, SofaScore or Anthropic.
- Betting carries risk; Nutmeg gives none of that advice.

MIT licence.
