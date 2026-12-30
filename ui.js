"use strict";
// The game screen. card-game.js holds the rules and the cards; this file only shows them and passes clicks on.
// The screen is updated after each action, not every frame. Card elements are kept, so cards can slide when they move.

// #region Things card-game.js calls

/** Adds a message to the log. */
function MessageAdd(Text) {
	LogAdd(Text);
}

/** Opens a popup. Modes used by the engine: TEXT, SEARCH, TIERSELECTION, Deck. */
function CreatePopup(Mode, Data = {}) {
	// The NPC picks its own choices, it never gets a popup
	if ((Mode === "SEARCH" || Mode === "TIERSELECTION") && CurrentPlayer !== Players[0]) return;
	OpenPopup(Mode, Data);
}

// #endregion

// #region Setup

/** Card art: what each group's card frame looks like */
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

const FocusSlideTime = 150;
const CardSlideTime = 300;
const GlowTime = 5000;
const ReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const UI = {
	/** @type {null | object} the card shown big in the middle */
	focus: null,
	/** @type {null | { Mode: string, Data: object }} */
	popup: null,
	/** Cards in the decks at the last update. A new hand card from here slides out of the deck. Null deals the whole hand. */
	deckIDs: null,
	/** Cards that just entered play, they glow once */
	entered: new Set(),
	/** @type {null | HTMLElement} the log box of the current turn */
	logTurn: null,
};

/** What each card element shows */
const CardState = new WeakMap();

const InfoCells = ["name", "fame", "plays", "gold", "guild"];
const PlayerInfoHTML = id => `
	<div class="player-info" id="info-${id}">
		${InfoCells.map(cell => `<div><span class="${cell}"${cell === "name" ? "" : " tabindex=\"0\""}></span></div>`).join("")}
	</div>`;

const Game = document.getElementById("game");
Game.innerHTML = `
	<div id="table">
		<div class="side" id="side-1">
			<div class="zone zone-hand" id="hand-1"></div>
			<div class="zone zone-board" id="board-1"></div>
			${PlayerInfoHTML(1)}
		</div>
		<div class="side" id="side-0">
			${PlayerInfoHTML(0)}
			<div class="zone zone-board" id="board-0"></div>
			<div class="zone zone-hand" id="hand-0"></div>
		</div>
		<button id="level-up" hidden></button>
		<div id="popup" hidden></div>
		<button id="focus" class="card-button" hidden></button>
		<div id="keywords"></div>
		<div id="pending" hidden></div>
		<button id="card-action" hidden></button>
	</div>
	<div id="panel">
		<div id="log" role="log"></div>
		<div id="buttons">
			<p id="status" role="status"></p>
			<button id="draw" data-tip="Draw Action: draw a card and end your turn."><b></b>Draw</button>
			<button id="streets" data-tip="Show both discard piles.">Streets</button>
			<button id="cancel"></button>
			<button id="info" data-tip="How to play.">Info</button>
			<button id="new-game" data-tip="Choose a deck and start over.">New game</button>
			${[1, 2, 3, 4, 5].map(tier => `<button class="tier-button" data-tier="${tier}" data-tip="Random tier ${tier} card.">T${tier}</button>`).join("")}
		</div>
	</div>`;
const $ = id => document.getElementById(id);

function Me() { return Players[0]; }

function Slug(Name) {
	return Name.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function Signed(Value) {
	return (Value >= 0 ? "+" : "") + Value;
}

function El(Tag, ClassName, Text) {
	const el = document.createElement(Tag);
	if (ClassName) el.className = ClassName;
	if (Text != null) el.textContent = Text;
	return el;
}

/** Sets an element's text if it changed */
function SyncText(Element, Text) {
	if (Element.textContent !== Text) Element.textContent = Text;
}

/** Starts a game with the chosen deck against the NPC's deck */
function NewGame(DeckName) {
	ClosePopup();
	UI.focus = null;
	UI.deckIDs = null;
	UI.logTurn = null;
	UI.entered.clear();
	$("log").replaceChildren();
	CreateGame(DeckName);
}

// #endregion

// #region Log, also from a few engine functions

/** Adds a line to the log, in the box of the current turn. "+3 Fame" and "-2 Gold" get their color. */
function LogAdd(Text, CPlayer = null) {
	const line = El("p");
	for (const part of Text.split(/([+-]?\d+ (?:Fame|Gold)\b)/)) {
		const stat = part.match(/^[+-]?\d+ (Fame|Gold)$/)?.[1];
		line.append(stat ? El("span", `log-${stat.toLowerCase()}`, part) : part);
	}
	if (CPlayer) line.dataset.side = Players.indexOf(CPlayer).toString();
	(UI.logTurn ?? $("log")).append(line);
	$("log").scrollTop = $("log").scrollHeight;
	return line;
}

// Wraps a few engine functions to write the log. card-game.js stays unchanged.
const EngineSummonCard = SummonCard;
SummonCard = function (CPlayer, Card) {
	const who = CPlayer === Me() ? "You" : "Opponent";
	LogAdd(`${who}: ${Card.Name}${Card.Type === "Spell" ? " (spell)" : ""}`, CPlayer);
	UI.entered.add(Card.UniqueID);
	return EngineSummonCard(CPlayer, Card);
};

const EngineStartTurn = StartTurn;
StartTurn = function (CPlayer) {
	const last = GetOpponent(CPlayer);
	if (last.LastFamePerTurn != null) {
		LogAdd(`End of turn: ${Signed(last.LastFamePerTurn)} Fame, ${Signed(last.LastGoldPerTurn)} Gold.`, last);
	}
	UI.logTurn = El("div", "log-turn");
	$("log").append(UI.logTurn);
	LogAdd(CPlayer === Me() ? "Your turn" : "Opponent's turn").dataset.turn = "";
	return EngineStartTurn(CPlayer);
};

// The NPC plays after a delay, so the screen is updated when it's done
const EngineNPCTurn = NPCTurn;
NPCTurn = function (CPlayer) {
	Run(() => EngineNPCTurn(CPlayer));
};

// #endregion

// #region Actions

/** Runs an action, then updates the screen once. An error in a card doesn't freeze the screen. */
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
	return Players.length === 2 && !GameOver && CurrentPlayer === Me();
}

/** Is the pending card waiting for a target on the table or in hand (not a popup)? */
function IsTargeting() {
	return CardPending != null && CardPending.Prerequisite?.startsWith("Select") && CardPending.Prerequisite !== "SelectATier";
}

/** Focused and pending cards are shown larger, their place in the row stays empty */
function IsShownLarger(Card) {
	return Card === UI.focus || Card === CardPending;
}

/** Shows a clicked card in the middle. With a popup open, only the popup's own cards. */
function ClickCard(Card, Zone) {
	if (UI.popup && !$("popup").contains(Zone)) return;
	UI.focus = Card;
}

/** What the button on the focused card does: "play", "select" or null */
function CardAction() {
	const card = UI.focus;
	if (!card || !IsMyTurn()) return null;
	if (UI.popup?.Mode === "SEARCH") return "select";
	if (UI.popup) return null;
	if (CardPending) return IsTargeting() && CanSelectCard(Me(), card) ? "select" : null;
	return CanPlayCard(Me(), card) ? "play" : null;
}

function ClickCardAction() {
	const card = UI.focus;
	const action = CardAction();
	const searching = UI.popup?.Mode === "SEARCH";
	UI.focus = null;
	if (action === "play") PlayCard(Me(), card);
	else if (action === "select" && searching) {
		ClosePopup();
		CardSelection = card;
		PlayCard(Me(), CardPending);
	} else if (action === "select") SelectCard(Me(), card);
}

/** Cancels the pending card, or closes the popup */
function Cancel() {
	UI.focus = null;
	ClosePopup();
	if (CardPending) ClearSelection();
}

function CanCancel() {
	if (CardPending) return true;
	return UI.popup != null && (UI.popup.Mode !== "Deck" || Players.length > 0);
}

function ClickNewGame() {
	if (GameOver) OpenDeckSelection();
	else OpenPopup("YESNO", { Text: "Give up this game and start a new one?", Yes: OpenDeckSelection });
}

/** Runs Action when the element is clicked */
function OnClick(ID, Action) {
	$(ID).addEventListener("click", () => Run(Action));
}

$("focus").addEventListener("click", event => {
	// A tap on an icon shows its tooltip
	if (event.pointerType === "touch" && event.target.closest(".card-bubble")) return;
	Run(() => { UI.focus = null; });
});
OnClick("card-action", ClickCardAction);
OnClick("level-up", () => { UI.focus = null; UpgradeGuildTier(Me()); });
OnClick("draw", () => { UI.focus = null; EndTurn(Me(), true); });
OnClick("cancel", Cancel);
OnClick("new-game", ClickNewGame);
OnClick("streets", () => OpenPopup("STREETS"));
OnClick("info", () => OpenPopup("INFO", { Tier: 1 }));
for (const button of document.querySelectorAll(".tier-button")) {
	button.addEventListener("click", () => Run(() => OpenPopup("INFO", { Tier: Number(button.dataset.tier) })));
}
document.addEventListener("keydown", event => {
	if (event.key !== "Escape") return;
	if (UI.focus) Run(() => { UI.focus = null; });
	else if (CanCancel()) Run(Cancel);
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
	// "sync" avoids flickering
	img.decoding = "sync";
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

/** The icons on the left of a card: [kind, text, tooltip] */
function CardBubbles(Card) {
	const bubbles = [["tier", Card.RequiredGuildTier ?? 1, "The guild tier needed to play this card."]];
	if (Card.FamePerTurn != null) bubbles.push(["fame", Card.FamePerTurn, "Fame gained at the end of your turn."]);
	if (Card.GoldPerTurn != null) bubbles.push(["gold", Card.GoldPerTurn, "Gold gained at the end of your turn."]);
	if (CardHasGroup(Card, "Liability")) bubbles.push(["liability", "!", "Liability: played into the opponent's guild."]);
	if (Card.Revealed && Card.Location?.endsWith("Hand")) bubbles.push(["revealed", "👁", "This card is visible in hand."]);
	if (Card.Negated) bubbles.push(["negated", "✕", "This card's effects don't work."]);
	return bubbles;
}

/** Everything on a card except the glow and target borders */
function BuildFace(Card, { OnBoard, Detailed }) {
	const parts = [CardArt(Card), El("div", "card-title", Card.Name)];
	if (OnBoard && Card.Time != null) parts.push(El("div", "card-time", String(Card.Time)));

	const groups = ShownGroups(Card);
	if (Card.Text || groups.length) {
		parts.push(El("div", "card-text-box"));
		if (groups.length) parts.push(El("div", "card-groups", groups.join(" ")));
		const text = El("div", "card-text");
		text.toggleAttribute("data-has-groups", groups.length > 0);
		// One span, so the keywords wrap with the text in the flex box
		const span = El("span");
		const raw = Card.Text ?? "";
		if (raw.startsWith("<F>")) {
			text.dataset.flavor = "";
			span.textContent = raw.slice(3);
		} else {
			for (const part of SplitKeywords(raw)) span.append(part.Keyword ? El("span", "keyword", part.Text) : part.Text);
		}
		text.append(span);
		parts.push(text);
	}

	const bubbles = El("div", "card-bubbles");
	for (const [kind, value, tip] of CardBubbles(Card)) {
		const bubble = El("div", "card-bubble", String(value));
		bubble.dataset.kind = kind;
		if (Detailed) bubble.append(El("span", "card-tooltip", tip));
		bubbles.append(bubble);
	}
	parts.push(bubbles);
	return parts;
}

/** Creates a card element. Its CSS width sets its size, everything inside scales with it. */
function CreateCardElement(Card, Options = {}) {
	const el = El("div", "card");
	el.append(El("div", "card-face"), El("div", "card-glow"), El("div", "card-target"));
	UpdateCardElement(el, Card, Options);
	return el;
}

/**
 * Updates a card element. Its face is only rebuilt when something it shows changed.
 * Options: Sleeve, Targetable, Playable, Detailed (the icons get tooltips)
 */
function UpdateCardElement(Element, Card, Options = {}) {
	const { Sleeve = false, Targetable = false, Playable = false, Detailed = false } = Options;
	const onBoard = /Board$|Spells$/.test(Card.Location ?? "");
	const face = Element.querySelector(".card-face");
	const state = CardState.get(Element) ?? {};
	CardState.set(Element, state);
	state.Card = Card;

	Element.dataset.id = Card.UniqueID;
	Element.dataset.type = Card.Type ?? "Member";
	Element.dataset.tier = Card.RequiredGuildTier ?? 1;
	Element.toggleAttribute("data-sleeve", Sleeve);
	Element.toggleAttribute("data-negated", !!Card.Negated);
	Element.toggleAttribute("data-targetable", Targetable);
	Element.toggleAttribute("data-playable", Playable);

	const key = JSON.stringify([
		Card.Name, Card.Text, Card.Group, Card.FamePerTurn, Card.GoldPerTurn, Card.RequiredGuildTier,
		!!Card.Revealed, !!Card.Negated, Card.Location, onBoard ? Card.Time : null, Sleeve, Detailed,
	]);
	if (key === state.Key) return;
	state.Key = key;
	const color = Sleeve ? null : CardGroupColor(Card);
	if (color) face.style.setProperty("--group-color", color);
	else face.style.removeProperty("--group-color");
	face.replaceChildren(...(Sleeve ? [] : BuildFace(Card, { OnBoard: onBoard, Detailed })));
}

/** Boxes explaining the keywords in a card's text */
function KeywordBoxes(Card) {
	if (!Card?.Text || Card.Text.startsWith("<F>")) return [];
	const found = new Set(SplitKeywords(Card.Text).map(part => part.Keyword).filter(Boolean));
	return [...found].map(keyword => {
		const box = El("div", "keyword-box");
		box.append(El("b", null, keyword.Words[0] + ":"), " " + keyword.Info);
		return box;
	});
}

// #endregion

// #region Animations

/** The cards on screen and their places, by UniqueID */
function GetCardPlaces() {
	const places = new Map();
	for (const el of Game.querySelectorAll(".card[data-id]")) {
		if (el.closest("[data-away], [hidden]")) continue;
		const rect = el.getBoundingClientRect();
		if (rect.width) places.set(el.dataset.id, { el, rect, holder: el.closest(".zone, #focus, #pending") });
	}
	return places;
}

/** Where a drawn card comes from: the draw button, or the panel buttons while it's hidden */
function GetDeckPlace() {
	return ($("draw").hidden ? $("buttons") : $("draw")).getBoundingClientRect();
}

function Slide(Element, From, To, Duration) {
	Element.animate([
		{ transform: `translate(${From.left - To.left}px, ${From.top - To.top}px) scale(${From.width / To.width})`, zIndex: 1 },
		{ transform: "none", zIndex: 1 },
	], { id: "slide", duration: Duration, easing: "ease-in-out" });
}

/** Slides the cards that moved since OldPlaces, and the drawn cards from their deck */
function SlideCards(OldPlaces, DeckPlace) {
	// Unfinished slides restart from where they are
	for (const { el } of OldPlaces.values()) {
		for (const animation of el.getAnimations()) if (animation.id === "slide") animation.cancel();
	}
	for (const [id, { el, rect, holder }] of GetCardPlaces()) {
		const old = OldPlaces.get(id);
		if (!old) {
			if (UI.deckIDs && !UI.deckIDs.has(id)) continue;
			if (holder === $("hand-0")) Slide(el, { left: DeckPlace.left, top: DeckPlace.top, width: rect.width / 2 }, rect, CardSlideTime);
			else if (holder === $("hand-1")) Slide(el, { left: rect.left, top: rect.top - rect.height, width: rect.width }, rect, CardSlideTime);
			continue;
		}
		if (old.rect.left === rect.left && old.rect.top === rect.top && old.rect.width === rect.width) continue;
		const enlarged = [holder, old.holder].some(place => place === $("focus") || place === $("pending"));
		Slide(el, old.rect, rect, enlarged ? FocusSlideTime : CardSlideTime);
		// These wait for the focused card
		if (holder === $("focus") && old.holder !== holder) {
			for (const wait of ["card-action", "keywords"]) $(wait).animate({ visibility: ["hidden", "hidden"] }, FocusSlideTime);
		}
	}
}

/** A fading border on the cards that just entered play */
function GlowEnteredCards() {
	for (const el of Game.querySelectorAll(".zone-board .card")) {
		if (!UI.entered.has(CardState.get(el).Card.UniqueID)) continue;
		el.querySelector(".card-glow").animate([{ opacity: 1 }, { opacity: 0 }], GlowTime);
	}
	UI.entered.clear();
}

// #endregion

// #region Popups

/** Creates the popup's elements. Its card rows are filled by Render. */
function OpenPopup(Mode, Data = {}) {
	UI.focus = null;
	UI.popup = { Mode, Data };
	const popup = $("popup");
	popup.dataset.mode = Mode;
	popup.replaceChildren(...PopupContent[Mode](Data));
	popup.hidden = false;
}

function ClosePopup() {
	UI.popup = null;
	$("popup").replaceChildren();
	$("popup").hidden = true;
}

function PopupBox(ClassName, Title, ...Children) {
	const box = El("div", `popup-box ${ClassName}`);
	if (Title) box.append(El("h2", null, Title));
	box.append(...Children);
	return box;
}

function PopupButton(Text, Action) {
	const button = El("button", null, Text);
	button.addEventListener("click", () => Run(Action));
	return button;
}

function PopupButtons(...Buttons) {
	const row = El("div", "popup-buttons");
	row.append(...Buttons);
	return row;
}

function PopupZone(ID) {
	const zone = El("div", "zone zone-popup");
	zone.id = ID;
	return zone;
}

const PopupContent = {
	TEXT: Data => [
		PopupBox("popup-message", null, El("p", null, Data.Text), PopupButtons(PopupButton("New game", OpenDeckSelection), PopupButton("Close", ClosePopup))),
	],
	YESNO: Data => [
		PopupBox("popup-message", null, El("p", null, Data.Text), PopupButtons(PopupButton("Yes", Data.Yes), PopupButton("No", ClosePopup))),
	],
	Deck: () => [
		PopupBox("popup-decks", "Choose your deck", ...decks.filter(deck => deck.Name !== "NPCDeck").map(deck => PopupButton(deck.Name, () => NewGame(deck.Name)))),
	],
	TIERSELECTION: () => [
		PopupBox("popup-tiers", null, ...[1, 2, 3, 4, 5].map(tier => {
			const frame = El("div", "popup-tier");
			frame.dataset.tier = String(tier);
			frame.append(PopupButton(`Tier ${tier}`, () => {
				ClosePopup();
				TierSelection = tier;
				PlayCard(Me(), CardPending);
			}));
			return frame;
		})),
	],
	SEARCH: () => [PopupBox("popup-search", null, PopupZone("search-pool"))],
	STREETS: () => [
		PopupBox("popup-streets", "Opponent's streets", PopupZone("streets-1")),
		PopupBox("popup-streets", "Your streets", PopupZone("streets-0")),
	],
	INFO: Data => {
		const cards = CardList.filter(card => (card.RequiredGuildTier ?? 1) === Data.Tier);
		const card = { ...cards[Math.floor(Math.random() * cards.length)] };
		const rows = El("div", "popup-info-rows");
		rows.append(El("h2", null, "Be the first to reach 100 Fame"));
		for (const [kind, icon, title, ...lines] of [
			["fame", card.FamePerTurn ?? "", "Fame", "Your score. Members give the Fame in their blue icon at the end of each of your turns.", "If you end your turn with negative Gold, you gain no Fame."],
			["gold", card.GoldPerTurn ?? "", "Gold", "Pays for guild upgrades. Members give, or cost, the Gold in their yellow icon at the end of each of your turns."],
			["tier", Data.Tier, "Guild tier", "Limits which cards you can play and how many members fit in your guild.", `Upgrades cost ${TierCost.join(", ")} Gold and don't use an action.`],
			["liability", "!", "Liabilities", "Bad members, played into the opponent's guild. Their slots are limited by that guild's tier."],
			["streets", "♻", "Streets", "The discard pile. Some cards bring members back from it."],
		]) {
			const bubble = El("div", "info-icon", String(icon));
			bubble.dataset.kind = kind;
			const text = El("div");
			text.append(...lines.map(line => El("p", null, line)));
			rows.append(bubble, El("h3", null, title), text);
		}
		const box = PopupBox("popup-info", null, rows, CreateCardElement(card, { Detailed: true }));
		box.dataset.tier = String(Data.Tier);
		return [box];
	},
};

// #endregion

// #region Render

/** A card's place in a row */
function CreateSlot(Card) {
	const slot = El("div", "slot");
	slot.dataset.slot = Card.UniqueID;
	const button = El("button", "card-button");
	const el = CreateCardElement(Card);
	button.append(el);
	button.addEventListener("click", () => Run(() => ClickCard(CardState.get(el).Card, slot.parentElement)));
	slot.append(button);
	return slot;
}

/** Shows a row of cards, keeping the elements already there. GetOptions returns a card's display options. */
function SyncZone(Zone, Cards, GetOptions = null) {
	const old = new Map([...Zone.children].map(slot => [slot.dataset.slot, slot]));
	const slots = Cards.map(card => old.get(String(card.UniqueID)) ?? CreateSlot(card));
	if (slots.length !== Zone.children.length || slots.some((slot, i) => slot !== Zone.children[i])) Zone.replaceChildren(...slots);
	Cards.forEach((card, i) => {
		const button = slots[i].firstElementChild;
		const options = GetOptions?.(card) ?? {};
		slots[i].toggleAttribute("data-away", IsShownLarger(card));
		button.disabled = !!options.Sleeve;
		button.setAttribute("aria-label", options.Sleeve ? "Hidden card" : card.Name);
		UpdateCardElement(button.firstElementChild, card, options);
	});
}

/** Shows the focused or pending card, hidden when null */
function SyncHolder(Holder, Card, Options) {
	Holder.hidden = Card == null;
	if (!Card) Holder.replaceChildren();
	else if (Holder.firstElementChild) UpdateCardElement(Holder.firstElementChild, Card, Options);
	else Holder.append(CreateCardElement(Card, Options));
}

/** Forgets a focused card that left the place it was picked from */
function CheckFocus() {
	let piles = Players.flatMap(CPlayer => [CPlayer.Board, CPlayer.Spells, CPlayer.Hand]);
	if (UI.popup?.Mode === "STREETS") piles = Players.map(CPlayer => CPlayer.DiscardPile);
	else if (UI.popup?.Mode === "SEARCH") piles = [UI.popup.Data.CardsPool ?? []];
	if (!piles.some(pile => pile.includes(UI.focus))) UI.focus = null;
}

function RenderCards() {
	const targeting = IsMyTurn() && IsTargeting() && !UI.popup;
	const playing = IsMyTurn() && !CardPending && !UI.popup;
	const targetable = card => targeting && CanSelectCard(Me(), card);
	Players.forEach((CPlayer, i) => {
		// No shadow while choosing a target, it can be on both sides
		$(`side-${i}`).toggleAttribute("data-shadow", !GameOver && CurrentPlayer !== CPlayer && !CardPending);
		const board = $(`board-${i}`);
		SyncZone(board, [...CPlayer.Board, ...CPlayer.Spells], card => ({ Targetable: targetable(card) }));
		[...board.children].forEach((slot, n) => slot.toggleAttribute("data-first-spell", n > 0 && n === CPlayer.Board.length));
		SyncZone($(`hand-${i}`), CPlayer.Hand, card => ({
			Sleeve: i === 1 && !card.Revealed,
			Targetable: targetable(card),
			Playable: i === 0 && playing && CanPlayCard(CPlayer, card),
		}));
		if (UI.popup?.Mode === "STREETS") SyncZone($(`streets-${i}`), CPlayer.DiscardPile);
		board.toggleAttribute("data-overflow", board.scrollHeight > board.clientHeight + 1);
	});
	if (UI.popup?.Mode === "SEARCH") SyncZone($("search-pool"), UI.popup.Data.CardsPool ?? []);
	SyncHolder($("focus"), UI.focus, { Detailed: true });
	SyncHolder($("pending"), CardPending);
	$("keywords").replaceChildren(...KeywordBoxes(UI.focus));
}

function RenderInfo() {
	Players.forEach((CPlayer, i) => {
		const tier = CPlayer.GuildTier;
		const maxTier = tier > TierCost.length;
		const row = $(`info-${i}`);
		row.dataset.tier = String(tier);
		const sync = (cell, text, tip, negative = false) => {
			const span = row.querySelector(`.${cell}`);
			SyncText(span, text);
			if (tip) span.dataset.tip = tip;
			span.toggleAttribute("data-negative", negative);
		};
		const lastTurn = value => value ? ` (${Signed(value)})` : "";
		sync("name", i === 0 ? "You" : "Opponent");
		sync("fame", `Fame: ${CPlayer.Fame}${lastTurn(CPlayer.LastFamePerTurn)}`, "Reach 100 Fame to win. In brackets: gained last turn.", CPlayer.Fame < 0);
		sync("plays", CurrentPlayer === CPlayer ? `Plays: ${TurnCardPlayed} / ${CPlayer.Actions}` : "Plays: -", "Cards played this turn, and how many you can play.");
		sync("gold", `Gold: ${CPlayer.Gold}${lastTurn(CPlayer.LastGoldPerTurn)}`, maxTier ? "Highest tier reached." : `Gold needed for the next tier: ${CalculateGuildTierCost(CPlayer)}.`, CPlayer.Gold < 0);
		sync("guild", `Tier ${tier} (${CPlayer.Board.length} / ${BoardLimit[tier - 1]})`, maxTier ? "Highest tier reached." : `Member slots at the next tier: ${BoardLimit[tier]}.`);

		const liabilities = GroupInBoardCount(CPlayer, "Liability");
		let liability = row.querySelector(".liability");
		if (!liabilities) { liability?.remove(); return; }
		if (!liability) {
			liability = El("span", "liability");
			liability.tabIndex = 0;
			liability.dataset.tip = "Liability slots used, and their limit.";
			row.lastElementChild.append(liability);
		}
		SyncText(liability, `${liabilities} / ${LiabilityLimit[tier - 1]}`);
	});
}

function StatusText() {
	const mode = UI.popup?.Mode;
	if (mode === "Deck") return "Choose your deck";
	if (mode === "INFO") return "";
	if (mode === "SEARCH") return "Choose a card";
	if (mode === "TIERSELECTION") return "Choose a tier";
	if (IsTargeting()) return SelectableCards(Me()).length ? "Choose a target" : "No target, cancel it";
	if (CardPending) return "Nothing to choose, cancel it";
	if (GameOver) return Me().Fame >= 100 ? "You won!" : "You lost.";
	if (mode) return "";
	return IsMyTurn() ? "Your turn" : "Opponent's turn";
}

/** Shows the buttons that can be used now. The ones sharing a place never show together. */
function RenderPanel() {
	const free = !UI.popup && !CardPending;
	const info = UI.popup?.Mode === "INFO";
	$("draw").hidden = !(free && IsMyTurn());
	$("streets").hidden = !free;
	$("info").hidden = !free;
	$("new-game").hidden = !free;
	$("cancel").hidden = !CanCancel();
	SyncText($("cancel"), CardPending ? "Cancel" : "Close");
	for (const button of document.querySelectorAll(".tier-button")) button.hidden = !info;

	const status = $("status");
	SyncText(status, StatusText());
	status.dataset.place = !free ? "wide" : IsMyTurn() ? "small" : "low";

	const me = Me();
	const levelUp = $("level-up");
	levelUp.hidden = !(free && IsMyTurn() && CanUpgradeGuildTier(me));
	if (!levelUp.hidden) SyncText(levelUp, `Upgrade to tier ${me.GuildTier + 1} (${CalculateGuildTierCost(me)} Gold)`);
	SyncText($("draw").firstElementChild, String(me?.Deck.length ?? 0));

	const action = CardAction();
	$("card-action").hidden = !action;
	if (action) SyncText($("card-action"), action === "play" ? "Play card" : "Select card");
}

/** Updates the screen, called after every action */
function Render() {
	// These popups only make sense while their card waits
	if ((UI.popup?.Mode === "SEARCH" || UI.popup?.Mode === "TIERSELECTION") && !CardPending) ClosePopup();
	if (Players.length < 2) {
		RenderPanel();
		return;
	}
	const animated = !ReducedMotion.matches;
	const oldPlaces = animated ? GetCardPlaces() : null;
	const deckPlace = animated ? GetDeckPlace() : null;
	CheckFocus();
	RenderCards();
	RenderInfo();
	RenderPanel();
	if (animated) SlideCards(oldPlaces, deckPlace);
	GlowEnteredCards();
	UI.deckIDs = new Set(Players.flatMap(CPlayer => CPlayer.Deck).map(card => String(card.UniqueID)));
}

// #endregion

Run(OpenDeckSelection);
