type CardType = "Member" | "Spell";

type CardGroup =
	| "Apprentice"
	| "Ballad"
	| "Bargain"
	| "Beast"
	| "Dwarf"
	| "Elf"
	| "Goblin"
	| "Healer"
	| "Hex"
	| "Knight"
	| "Lich"
	| "Lord"
	| "Mage"
	| "Matriarch"
	| "Mentor"
	| "Merfolk"
	| "Monster"
	| "Orc"
	| "Peasant"
	| "Retainer"
	| "Squire"
	| "Troll"
	| "Undead"
	| "Whelp"
	| "Liability"
	| "TimedSpell"
	| "ContinuousSpell";

type GuildTier = 1 | 2 | 3 | 4 | 5;

type Prerequisite =
	| "SelectOwnMember"
	| "SelectOpponentMember"
	| "SelectAnyMember"
	| "SelectAnySpell"
	| "SelectCardInHand"
	| "SelectATier"
	| "SearchACard";

type CardLocation = `${"Player" | "Opponent"}${"Hand" | "Board" | "Spells" | "DiscardPile"}`;

type PopupMode = "Deck" | "TEXT" | "SEARCH" | "TIERSELECTION" | "STREETS";

interface PopupData {
	Text?: string;
	CardsPool?: Card[];
}

interface Card {
	ID: number;
	UniqueID?: number;
	Name: string;
	Type: CardType;
	Text?: string;
	Group?: CardGroup[];
	RequiredGuildTier: GuildTier;
	FamePerTurn?: number;
	GoldPerTurn?: number;
	Prerequisite?: Prerequisite;
	Time?: number;
	EffectType?: "ToHand" | "Removal";
	Revealed?: boolean;
	ExtraPlay?: number;
	EffectKey?: number;
	Negated?: boolean;
	Negating?: number;
	Location?: CardLocation;
	ArrayIndex?: number;
	IsStealing?: boolean;

	/** Can CPlayer play this card now? */
	CanPlay?(this: Card, CPlayer: Player): boolean;
	/** This card enters play. */
	OnPlay?(this: Card, CPlayer: Player): void;
	/** CPlayer plays a card. */
	OnPlayCard?(this: Card, CPlayer: Player, CardPlayed: Card): void;
	/** CPlayer's opponent plays a card. */
	OnOpponentPlayCard?(this: Card, CPlayer: Player, CardPlayed: Card): void;
	/** CPlayer's turn starts. */
	OnStartTurn?(this: Card, CPlayer: Player): void;
	/** CPlayer's turn ends, before the per-turn gains. */
	OnEndTurn?(this: Card, CPlayer: Player): void;
	/** CPlayer's opponent's turn ends, before the per-turn gains. */
	OnOpponentEndTurn?(this: Card, CPlayer: Player): void;
	/** CPlayer's turn ends, after the per-turn gains. */
	AfterEndTurn?(this: Card, CPlayer: Player): void;
	/** CPlayer's opponent's turn ends, after the per-turn gains. */
	AfterOpponentEndTurn?(this: Card, CPlayer: Player): void;
	/** CPlayer draws a card. */
	OnDrawCard?(this: Card, CPlayer: Player): void;
	/** CPlayer's opponent draws a card. */
	OnOpponentDrawCard?(this: Card, CPlayer: Player): void;
	/** This card is drawn. */
	WhenDrawn?(this: Card, CPlayer: Player): void;
	/** CPlayer takes the Draw Action. */
	OnDrawAction?(this: Card, CPlayer: Player): void;
	/** CPlayer's opponent takes the Draw Action. */
	OnOpponentDrawAction?(this: Card, CPlayer: Player): void;
	/** CPlayer steals Gold or Fame. */
	OnSteal?(this: Card, CPlayer: Player): void;
	/** CPlayer discards a card. */
	OnDiscardCard?(this: Card, CPlayer: Player, Discarded: Card): void;
	/** CPlayer upgrades their guild. */
	OnGuildTierUp?(this: Card, CPlayer: Player): void;
	/** CPlayer's opponent upgrades their guild. */
	OnOpponentGuildTierUp?(this: Card, CPlayer: Player): void;
	/** This card leaves play. */
	OnLeave?(this: Card, CPlayer: Player): void;
	/** Another member leaves CPlayer's board. */
	OnMemberLeave?(this: Card, CPlayer: Player, MemberLeft: Card, DidntDiscard: boolean): void;
	/** This card's Time runs out. */
	OnTimeOut?(this: Card, CPlayer: Player): void;
	/** A negation on this card ends. */
	OnCancelNegation?(this: Card, CPlayer: Player): void;
}

interface Player {
	Name: "Player" | "NPC";
	Deck: Card[];
	FullDeck: Card[];
	Hand: Card[];
	Board: Card[];
	Spells: Card[];
	DiscardPile: Card[];
	GuildTier: number;
	Fame: number;
	Gold: number;
	Actions: number;
	TurnCounter: number;
	LastFamePerTurn?: number;
	LastGoldPerTurn?: number;
}

interface Deck {
	Name: string;
	Cards: number[];
}

/** Shows a popup. Provided by ui.js. */
declare function CreatePopup(Mode: PopupMode, Data?: PopupData): void;
/** Adds a line to the log. Provided by ui.js. */
declare function MessageAdd(Text: string): void;
