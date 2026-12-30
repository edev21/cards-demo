# Guild Cards

A fantasy card game for the browser: build a guild, earn Gold and Fame, and be the first to reach 100 Fame. You play one of four decks against a computer opponent.

This is a demo of a larger card game I worked on and whose team I managed. It holds about a third of the full game: 138 cards (106 members and 32 spells) in four playable decks.

## About the code

The original game was written by hand. For this demo I reused the code I wrote myself and rewrote the parts that other people wrote. Most of the demo is hand-written too; I used AI tools to speed up turning the original into this demo.

- Plain JavaScript, HTML and CSS. No framework, no build step, no dependencies.
- `cards.d.ts` types the cards and players, and `jsconfig.json` checks the engine against it in strict mode (VS Code does this on its own).
- The layout scales with the window: a 2:1 table on wide screens, and a single column on phones and tall windows.

## Play

Open `index.html` in a browser. It also works from any static host, such as GitHub Pages.

## Rules

- **Goal:** reach 100 Fame.
- **Your turn:** play a card (one per turn unless a card gives more actions), or press **Draw** to draw a card and end your turn. Using your last action ends the turn too.
- **Members** join your guild and give the Fame (blue) and Gold (yellow) shown on their left at the end of each of your turns.
- **Guild tier** (the square number) limits which cards you can play and how many members fit in your guild. Upgrading costs 10, 20, 30 and then 40 Gold, and doesn't use an action.
- **Spells** either act once or stay in play for the number of turns shown on them.
- **Liabilities** (red **!**) are played into the opponent's guild and hurt them.
- **Debt:** if you end your turn with negative Gold, you gain no Fame that turn.
- **The streets** are the discard pile. The **Streets** button shows both players' streets.

Cards you can play glow blue. Click any card to see it up close, then press **Play card**. If it needs a target, the valid ones glow green: click one, then press **Select card**. **Cancel** or Escape takes the card back.

Keywords in a card's text, like *Steal*, *Draw Action* or *Negate*, are explained next to it. Hover the icons on the card, or the numbers above each guild, to see what they mean. The **Info** button sums up the rules.

## How it works

| File | Contents |
|---|---|
| `card-game.js` | The rules engine and every card |
| `ui.js` | The game screen. It shows the game state and passes clicks to the engine |
| `style.css` | Card and table layout, including the phone layout |
| `cards.d.ts` | Types for cards, players and the card effect hooks |
| `CREDITS.md` | Art sources and licenses |

Each card is a plain object with its stats and the events it reacts to:

```js
{
	ID: 2001,
	Type: "Member",
	Name: "Tipsy Elf Scout",
	Text: "You Draw: -2 Fame.",
	Revealed: true,
	Group: ["Liability", "Elf"],
	RequiredGuildTier: 2,
	OnDrawCard: function(CCPlayer) {
		AddFame(CCPlayer, -2);
	}
},
```

When something happens (a card is played or drawn, a turn ends, a guild upgrades), the engine tells every card on both boards. Each card gets its owner as the player, so effects like "Opponent Draws" or "Ally Enters" need no special code in the engine. The screen updates once after each action and keeps the card elements, so cards slide from their old place to the new one.

## Not in this demo

- The original is played online against other people. The demo is single-player only, against the computer.
- The computer opponent plays a random playable card each time; it has no strategy.
- No customizations of sleeves or boards

## Credits

Character portraits are from [Battle for Wesnoth](https://www.wesnoth.org/) (GPL 2+). Spell icons are J. W. Bjerk's [Painterly Spell Icons](https://opengameart.org/content/painterly-spell-icons-part-1) (CC BY 3.0). See [CREDITS.md](CREDITS.md) for every image and its source.
