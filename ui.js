"use strict";
// The game screen. card-game.js holds the rules and the cards; this file only shows them and passes clicks on.
// The screen is redrawn after each action, not every frame.

// #region Things card-game.js calls

/** Adds a message to the log. */
function MessageAdd(Text) {
	LogAdd(Text);
}

/** Opens a popup. Modes: TEXT, SEARCH, TIERSELECTION, Deck. */
function CreatePopup(Mode, Data = {}) {
	// The NPC picks its own choices, it never gets a popup
	if ((Mode === "SEARCH" || Mode === "TIERSELECTION") && CurrentPlayer !== Players[0]) return;
	UI.popup = { Mode, Data };
	Render();
}

// #endregion

// #region Setup

/** Card art: what each group's card frame looks like */
const TierColor = ["#808080", "#FFFFFF", "#C6C6C6", "#D0FFD0", "#D0D0FF", "#FFD0D0"];
const GroupColor = {
	Elf: "#3f6b3a", Orc: "#7a3b2a", Troll: "#4d5a66", Undead: "#4b3a63", Hex: "#4b3a63", Goblin: "#5f6430",
	Dwarf: "#3e5674", Monster: "#2f6a68", Merfolk: "#2a5d86", Beast: "#7a5a32",
};
/** Groups that are rules, not a type shown on the card */
const HiddenGroups = ["TimedSpell", "ContinuousSpell", "Liability"];

const Keywords = [
	{ Words: ["Steal", "Steals"], Info: "Takes from the opponent (if they have it)." },
	{ Words: ["Ally", "Allies"], Info: "A member in your guild." },
	{ Words: ["Streets", "Street"], Info: "The discard pile, where cards go when they leave play or are discarded." },
	{ Words: ["Rival", "Rivals"], Info: "A member in the opponent's guild." },
	{ Words: ["Draw Action"], Info: "Using the draw button, which ends the turn." },
	{ Words: ["Drawn"], Info: "Triggers when the card goes from the deck to the hand." },
	{ Words: ["Summon", "Summons", "Summoned"], Info: "Puts a card straight into play without using an action." },
	{ Words: ["Negate", "Negates", "Negated"], Info: "The card's effect stops working." },
	{ Words: ["Discard", "Discards", "Discarded"], Info: "Sends a card to the streets, from the hand unless the card says otherwise." },
	{ Words: ["Visible"], Info: "In either guild, or revealed in either hand." },
];

const UI = {
	/** @type {null | object} the card shown big in the middle */
	focus: null,
	/** @type {null | { Mode: string, Data: object }} */
	popup: null,
	/** @type {Map<number, { el: HTMLElement, key: string }>} card elements kept between redraws */
	cards: new Map(),
};

const Game = document.getElementById("game");
Game.innerHTML = `
	<div class="zone zone-hand" id="hand-1"></div>
	<div class="zone zone-board" id="board-1"></div>
	<div id="separator"></div>
	<div class="zone zone-board" id="board-0"></div>
	<div class="zone zone-hand" id="hand-0"></div>
	<div class="player-info" id="info-1"></div>
	<div class="player-info" id="info-0"></div>
	<div id="keywords"></div>
	<div id="focus"></div>
	<button id="card-action" hidden></button>
	<button id="level-up" hidden></button>
	<div id="panel">
		<div id="log" aria-live="polite"></div>
		<button id="draw" title="Draw Action: draw a card and end your turn"></button>
		<p id="status"></p>
		<div id="panel-buttons">
			<button id="cancel">Cancel</button>
			<button id="streets">Streets</button>
			<button id="new-game">New game</button>
		</div>
	</div>
	<div id="popup" hidden></div>`;
const $ = id => document.getElementById(id);

function Me() { return Players[0]; }

function Slug(Name) {
	return Name.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Starts a game with the chosen deck against the NPC's deck */
function NewGame(DeckName) {
	UI.focus = null;
	UI.popup = null;
	UI.cards.clear();
	$("log").replaceChildren();
	Run(() => CreateGame(DeckName));
}

// #endregion

// #region Log, also from a few engine functions

function LogAdd(Text, CPlayer = null, Turn = false) {
	const line = document.createElement("p");
	line.textContent = Text;
	if (CPlayer) line.dataset.side = Players.indexOf(CPlayer).toString();
	if (Turn) line.dataset.turn = "";
	const log = $("log");
	log.append(line);
	log.scrollTop = log.scrollHeight;
}

// Wraps a few engine functions to write the log. card-game.js stays unchanged.
const EngineSummonCard = SummonCard;
SummonCard = function (CPlayer, Card) {
	const who = CPlayer === Me() ? "You" : "Opponent";
	LogAdd(`${who}: ${Card.Name}${Card.Type === "Spell" ? " (spell)" : ""}`, CPlayer);
	return EngineSummonCard(CPlayer, Card);
};

const EngineStartTurn = StartTurn;
StartTurn = function (CPlayer) {
	const last = GetOpponent(CPlayer);
	if (last.LastFamePerTurn != null) {
		LogAdd(`End of turn: ${Signed(last.LastFamePerTurn)} Fame, ${Signed(last.LastGoldPerTurn)} Gold.`, last);
	}
	LogAdd(CPlayer === Me() ? "Your turn" : "Opponent's turn", null, true);
	return EngineStartTurn(CPlayer);
};

// The NPC plays after a delay, so the screen is redrawn when it's done
const EngineNPCTurn = NPCTurn;
NPCTurn = function (CPlayer) {
	Run(() => EngineNPCTurn(CPlayer));
};

function Signed(Value) {
	return (Value >= 0 ? "+" : "") + Value;
}

// #endregion

// #region Actions

/** Runs a game action, then redraws once. An error in a card doesn't freeze the screen. */
function Run(Action) {
	try {
		Action();
	} catch (error) {
		console.error(error);
		LogAdd(`Error: ${error.message}`);
	}
	Render();
}

function IsMyTurn() {
	return !GameOver && CurrentPlayer === Me();
}

/** Is the pending card waiting for a target on the table or in hand (not a popup)? */
function IsTargeting() {
	return CardPending != null && CardPending.Prerequisite?.startsWith("Select") && CardPending.Prerequisite !== "SelectATier";
}

function ClickCard(Card) {
	if (IsMyTurn() && CardPending && CanSelectCard(Me(), Card)) {
		Run(() => {
			UI.focus = null;
			SelectCard(Me(), Card);
		});
		return;
	}
	UI.focus = (UI.focus === Card) ? null : Card;
	Render();
}

function PlayFocused() {
	const card = UI.focus;
	Run(() => {
		UI.focus = null;
		PlayCard(Me(), card);
	});
}

function CancelPending() {
	Run(() => {
		ClearSelection();
		UI.popup = null;
	});
}

$("focus").addEventListener("click", () => { UI.focus = null; Render(); });
$("card-action").addEventListener("click", PlayFocused);
$("level-up").addEventListener("click", () => Run(() => UpgradeGuildTier(Me())));
$("draw").addEventListener("click", () => Run(() => { UI.focus = null; EndTurn(Me(), true); }));
$("cancel").addEventListener("click", CancelPending);
$("new-game").addEventListener("click", OpenDeckSelection);
$("streets").addEventListener("click", () => { UI.popup = { Mode: "STREETS", Data: {} }; Render(); });
document.addEventListener("keydown", event => {
	if (event.key !== "Escape") return;
	if (UI.popup?.Mode === "STREETS" || UI.popup?.Mode === "TEXT") UI.popup = null;
	else if (CardPending) { CancelPending(); return; }
	else UI.focus = null;
	Render();
});

// #endregion

// #region Card element

function SplitKeywords(Text) {
	const words = Keywords.flatMap(keyword => keyword.Words.map(word => [word.toLowerCase(), keyword]));
	words.sort((a, b) => b[0].length - a[0].length);
	const pattern = new RegExp(`\\b(${words.map(w => w[0].replace(/ /g, "\\s")).join("|")})\\b`, "gi");
	const parts = [];
	let last = 0;
	for (const match of Text.matchAll(pattern)) {
		if (match.index > last) parts.push({ Text: Text.slice(last, match.index) });
		const keyword = words.find(w => w[0] === match[0].toLowerCase())?.[1];
		parts.push({ Text: match[0], Keyword: keyword });
		last = match.index + match[0].length;
	}
	if (last < Text.length) parts.push({ Text: Text.slice(last) });
	return parts;
}

function ShownGroups(Card) {
	return (Card.Group ?? []).filter(group => typeof group === "string" && !HiddenGroups.includes(group));
}

/** The frame color comes from the card's main group */
function CardGroupColor(Card) {
	const groups = ShownGroups(Card);
	for (const group of Object.keys(GroupColor)) if (groups.includes(group)) return GroupColor[group];
	return null;
}

function El(Tag, ClassName, Text) {
	const el = document.createElement(Tag);
	if (ClassName) el.className = ClassName;
	if (Text != null) el.textContent = Text;
	return el;
}

function CardArt(Card) {
	const img = El("img", "card-art");
	img.alt = "";
	img.draggable = false;
	img.decoding = "async";
	if (Card.Type === "Spell") img.src = `images/spells/${Slug(Card.Name)}.png`;
	else {
		img.src = `images/cards/${Slug(Card.Name)}.webp`;
		// One portrait is a png
		img.addEventListener("error", () => {
			if (img.src.endsWith(".webp")) img.src = img.src.replace(/\.webp$/, ".png");
			else img.style.visibility = "hidden";
		});
	}
	return img;
}

function BuildFace(Card, { Sleeve, OnBoard }) {
	const face = El("div", "card-face");
	if (Sleeve) return face;
	const tier = Card.RequiredGuildTier ?? 1;
	face.style.setProperty("--tier-color", TierColor[tier]);
	const color = CardGroupColor(Card);
	if (color) face.style.setProperty("--group-color", color);

	face.append(CardArt(Card), El("div", "card-title", Card.Name));
	if (OnBoard && Card.Time != null) face.append(El("div", "card-time", String(Card.Time)));

	const bubbles = [["tier", tier, "Guild tier needed to play this card."]];
	if (Card.FamePerTurn != null) bubbles.push(["fame", Card.FamePerTurn, "Fame gained at the end of your turn."]);
	if (Card.GoldPerTurn != null) bubbles.push(["gold", Card.GoldPerTurn, "Gold gained at the end of your turn."]);
	if (CardHasGroup(Card, "Liability")) bubbles.push(["liability", "!", "Liability: played into the opponent's guild."]);
	if (Card.Revealed && Card.Location?.endsWith("Hand")) bubbles.push(["revealed", "👁", "This card is visible in hand."]);
	bubbles.forEach(([kind, value, tip], i) => {
		const bubble = El("div", "card-bubble", String(value));
		bubble.dataset.kind = kind;
		bubble.style.setProperty("--i", String(i));
		bubble.title = tip;
		face.append(bubble);
	});

	const groups = ShownGroups(Card);
	if (Card.Text || groups.length) {
		face.append(El("div", "card-text-box"));
		if (groups.length) face.append(El("div", "card-groups", groups.join(" ")));
		const text = El("div", "card-text");
		if (groups.length) text.dataset.hasGroups = "";
		const span = El("span");
		const raw = Card.Text ?? "";
		if (raw.startsWith("<F>")) {
			text.dataset.flavor = "";
			span.textContent = raw.slice(3);
		} else {
			for (const part of SplitKeywords(raw)) span.append(part.Keyword ? El("span", "keyword", part.Text) : part.Text);
		}
		text.append(span);
		face.append(text);
	}
	return face;
}

/**
 * A card element, reused between redraws while nothing it shows changes.
 * Options: Sleeve, Targetable, Unplayable, Pending, NoCache
 */
function CardElement(Card, Options = {}) {
	const onBoard = /Board$|Spells$/.test(Card.Location ?? "");
	const key = JSON.stringify([
		Card.Name, Card.Text, Card.Group, Card.FamePerTurn, Card.GoldPerTurn, Card.RequiredGuildTier,
		!!Card.Revealed, Card.Location, onBoard ? Card.Time : null, !!Options.Sleeve,
	]);
	let cached = Options.NoCache ? null : UI.cards.get(Card.UniqueID);
	if (!cached || cached.key !== key) {
		const el = El("div", "card");
		el.append(BuildFace(Card, { Sleeve: Options.Sleeve, OnBoard: onBoard }));
		el.addEventListener("click", event => {
			event.stopPropagation();
			if (!el.hasAttribute("data-sleeve")) el.onCardClick?.();
		});
		cached = { el, key };
		if (!Options.NoCache) UI.cards.set(Card.UniqueID, cached);
	}
	const el = cached.el;
	el.dataset.type = Card.Type ?? "Member";
	el.setAttribute("aria-label", Options.Sleeve ? "Hidden card" : Card.Name);
	el.toggleAttribute("data-sleeve", !!Options.Sleeve);
	el.toggleAttribute("data-negated", !!Card.Negated);
	el.toggleAttribute("data-targetable", !!Options.Targetable);
	el.toggleAttribute("data-unplayable", !!Options.Unplayable);
	el.toggleAttribute("data-pending", !!Options.Pending);
	el.onCardClick = () => ClickCard(Card);
	return el;
}

// #endregion

// #region Render

function Slot(Child) {
	const slot = El("div", "slot");
	slot.append(Child);
	return slot;
}

function Targetable(Card) {
	return IsMyTurn() && IsTargeting() && CanSelectCard(Me(), Card);
}

function RenderZones() {
	Players.forEach((CPlayer, i) => {
		const board = $(`board-${i}`);
		const slots = CPlayer.Board.map(card => Slot(CardElement(card, { Targetable: Targetable(card) })));
		CPlayer.Spells.forEach((card, n) => {
			const slot = Slot(CardElement(card, { Targetable: Targetable(card) }));
			if (n === 0) slot.dataset.firstSpell = "";
			slots.push(slot);
		});
		board.replaceChildren(...slots);
		board.toggleAttribute("data-shadow", !GameOver && CurrentPlayer !== CPlayer);

		const hand = $(`hand-${i}`);
		hand.replaceChildren(...CPlayer.Hand.map(card => {
			const mine = i === 0;
			return Slot(CardElement(card, {
				Sleeve: !mine && !card.Revealed,
				Targetable: Targetable(card),
				Pending: card === CardPending,
				Unplayable: mine && (!IsMyTurn() || (!CardPending && !CanPlayCard(CPlayer, card))),
			}));
		}));
	});
}

function RenderInfo() {
	Players.forEach((CPlayer, i) => {
		const tier = CPlayer.GuildTier;
		const nextCost = tier <= TierCost.length ? CalculateGuildTierCost(CPlayer) : null;
		const liabilities = GroupInBoardCount(CPlayer, "Liability");
		const playsLeft = CurrentPlayer === CPlayer ? Math.max(0, CPlayer.Actions - TurnCardPlayed) : "-";
		const cells = [
			["name", i === 0 ? "You" : "Opponent", null],
			["fame", `Fame: ${CPlayer.Fame} (${Signed(CPlayer.LastFamePerTurn ?? 0)}) / 100`, "Fame now (gained last turn)"],
			["plays", `Plays: ${playsLeft}`, "Cards you can still play this turn."],
			["gold", `Gold: ${CPlayer.Gold} (${Signed(CPlayer.LastGoldPerTurn ?? 0)})`, "Gold now (gained last turn)"],
			["tier", `Tier ${tier} · ${CPlayer.Board.length}/${BoardLimit[tier - 1]} members`, nextCost != null ? `Next tier: ${nextCost} Gold` : "Highest tier reached."],
			["liability", `Liabilities: ${liabilities}/${LiabilityLimit[tier - 1]}`, "Liability slots limit."],
		];
		$(`info-${i}`).replaceChildren(...cells.map(([kind, text, tip]) => {
			const span = El("span", kind, text);
			if (tip) span.title = tip;
			if ((kind === "fame" && CPlayer.Fame < 0) || (kind === "gold" && CPlayer.Gold < 0)) span.dataset.negative = "";
			return span;
		}));
	});
}

function RenderFocus() {
	const card = UI.focus;
	const focus = $("focus");
	const action = $("card-action");
	// Forget a focused card that left the table or the hand
	if (card && !Players.some(CPlayer => [CPlayer.Hand, CPlayer.Board, CPlayer.Spells].some(pile => pile.includes(card)))) UI.focus = null;
	if (!UI.focus) {
		focus.replaceChildren();
		$("keywords").replaceChildren();
		action.hidden = true;
		return;
	}
	focus.replaceChildren(CardElement(card, { NoCache: true }));
	const found = [];
	if (!card.Text?.startsWith("<F>")) {
		for (const part of SplitKeywords(card.Text ?? "")) if (part.Keyword && !found.includes(part.Keyword)) found.push(part.Keyword);
	}
	$("keywords").replaceChildren(...found.map(keyword => {
		const box = El("div", "keyword-box");
		box.append(El("b", null, keyword.Words[0] + ":"), " " + keyword.Info);
		return box;
	}));
	const inMyHand = Me().Hand.includes(card);
	action.hidden = !inMyHand || !IsMyTurn() || CardPending != null;
	action.textContent = "Play";
	action.disabled = !CanPlayCard(Me(), card);
}

function RenderPanel() {
	const me = Me();
	const levelUp = $("level-up");
	levelUp.hidden = !IsMyTurn() || me.GuildTier > TierCost.length;
	if (!levelUp.hidden) {
		levelUp.textContent = `Upgrade to tier ${me.GuildTier + 1} (${CalculateGuildTierCost(me)} Gold)`;
		levelUp.disabled = CardPending != null || !CanUpgradeGuildTier(me);
	}

	const draw = $("draw");
	draw.replaceChildren(El("b", null, String(me.Deck.length)), "Draw");
	draw.disabled = !IsMyTurn() || CardPending != null;

	let status;
	if (GameOver) status = me.Fame >= 100 ? "You won!" : "You lost.";
	else if (!IsMyTurn()) status = "Opponent's turn";
	else if (IsTargeting()) status = SelectableCards(me).length ? `${CardPending.Name}: choose a target` : `${CardPending.Name}: nothing to choose, cancel it`;
	else if (CardPending) status = `${CardPending.Name}: make a choice`;
	else status = "Your turn: play a card or draw";
	$("status").textContent = status;
	$("cancel").disabled = CardPending == null;
}

function RenderPopup() {
	const popup = $("popup");
	const state = UI.popup;
	// A SEARCH or TIERSELECTION popup only makes sense while its card waits
	if (state && (state.Mode === "SEARCH" || state.Mode === "TIERSELECTION") && !CardPending) UI.popup = null;
	if (!UI.popup) {
		popup.hidden = true;
		popup.replaceChildren();
		return;
	}
	const { Mode, Data } = UI.popup;
	const box = El("div", "popup-box");
	const buttons = El("div", "popup-buttons");
	const button = (text, onClick) => {
		const b = El("button", null, text);
		b.addEventListener("click", onClick);
		buttons.append(b);
	};

	if (Mode === "Deck") {
		box.append(El("h2", null, "Choose your deck"));
		for (const deck of decks) if (deck.Name !== "NPCDeck") button(deck.Name, () => NewGame(deck.Name));
		if (Players.length) button("Cancel", () => { UI.popup = null; Render(); });
	} else if (Mode === "TEXT") {
		box.append(El("h2", null, Data.Text));
		button("New game", OpenDeckSelection);
		button("Close", () => { UI.popup = null; Render(); });
	} else if (Mode === "TIERSELECTION") {
		box.append(El("h2", null, `${CardPending.Name}: choose a tier`));
		for (let tier = 1; tier <= 5; tier++) {
			button(`Tier ${tier}`, () => Run(() => {
				UI.popup = null;
				TierSelection = tier;
				PlayCard(Me(), CardPending);
			}));
		}
		button("Cancel", CancelPending);
	} else if (Mode === "SEARCH") {
		box.append(El("h2", null, `${CardPending.Name}: choose a card`));
		const row = El("div", "popup-row");
		for (const card of Data.CardsPool ?? []) {
			const el = CardElement(card, { NoCache: true });
			el.onCardClick = () => Run(() => {
				UI.popup = null;
				CardSelection = card;
				PlayCard(Me(), CardPending);
			});
			row.append(el);
		}
		box.append(row);
		button("Cancel", CancelPending);
	} else if (Mode === "STREETS") {
		for (const [i, title] of [[1, "Opponent's streets"], [0, "Your streets"]]) {
			box.append(El("h2", null, `${title} (${Players[i].DiscardPile.length})`));
			const row = El("div", "popup-row");
			row.dataset.viewOnly = "";
			for (const card of Players[i].DiscardPile) {
				const el = CardElement(card, { NoCache: true });
				el.onCardClick = null;
				row.append(el);
			}
			box.append(row);
		}
		button("Close", () => { UI.popup = null; Render(); });
	}
	box.append(buttons);
	popup.replaceChildren(box);
	popup.hidden = false;
}

function Render() {
	RenderPopup();
	if (Players.length < 2) return;
	RenderZones();
	RenderInfo();
	RenderFocus();
	RenderPanel();
	// Forget elements of cards that are gone
	const shown = new Set(Players.flatMap(CPlayer => [...CPlayer.Board, ...CPlayer.Spells, ...CPlayer.Hand]).map(card => card.UniqueID));
	for (const id of UI.cards.keys()) if (!shown.has(id)) UI.cards.delete(id);
}

// #endregion

OpenDeckSelection();
