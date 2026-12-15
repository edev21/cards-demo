"use strict";
const LiabilityLimit = [1, 2, 3, 5, 7];
const BoardLimit = [5, 8, 13, 20, 30];
const TierCost = [10, 20, 30, 40];
const NPCTurnDelay = 500;
/** @type {Player[]} */
let Players = [];
/** @type {Card | null} */
let CardSelection = null;
/** @type {Card | null} */
let CardPending = null;
/** @type {number | null} */
let TierSelection = null;
/** @type {Player | null} */
let CurrentPlayer = null;
let TurnCardPlayed = 0;
let GameOver = false;
let NextUniqueID = 1;

/** @type {Deck[]} */
var decks = [
    {
        Name: "Elves",
        Cards: [
            2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009,
            2010, 2011, 2012, 2013, 1026, 1002, 1027, 1010, 1069, 1071,
            1046, 1019, 1033, 1009, 1037, 1006, 1038, 1020, 1003, 1017,
            1004, 1005, 1024
        ]
    },
    {
        Name: "Orcs",
        Cards: [
            3001, 3002, 3003, 3004, 3005, 3006, 3007, 3008, 3009, 3010,
            3011, 3012, 3013, 3014, 3015, 1068, 1032, 1002, 1034, 1071,
            1055, 1064, 1020, 1060, 1045, 1039, 1005, 1036, 1004, 1047,
            1004, 1005, 1024
        ]
    },
    {
        Name: "Undead",
        Cards: [
            1026, 1043, 1044, 1045, 1046, 1047, 4000, 4001, 4003, 4004,
            4005, 4006, 4007, 4008, 4009, 4010, 1008, 1068, 1005, 1032,
            1034, 1033, 1027, 1053, 1011, 1041, 1031, 1025, 1006, 1061,
            1004, 1005, 1024
        ]
    },
    {
        Name: "Goblin",
        Cards: [
            5000, 5001, 5002, 5003, 5004, 5008, 5009, 5010, 5013, 1027,
            1032, 1005, 1016, 1031, 1034, 1025, 1044, 1011, 1059, 1067,
            1035, 1008, 1046, 1072, 1047, 1049, 1004, 1010, 1064, 1024,
            1004, 1005, 1024
        ]
    },
    {
        Name: "Monster",
        Cards: [
            2013, 6000, 6001, 6002, 6003, 6004, 6005, 6006, 6007, 6008,
            6009, 6010, 1026, 1002, 1068, 1000, 1065, 1041, 1062, 1006,
            1055, 1018, 1009, 1067, 1029, 1072, 1044, 1036, 1022, 1019,
            1004, 1005, 1024
        ]
    },
    {
        Name: "NPCDeck",
        Cards: [
            1002, 1005, 1026, 1027, 1032, 1068, 2012, 1033, 1020, 1024,
            1015, 1021, 1007, 1034, 1003, 1071, 1010, 1023, 1072, 1031,
            1018, 1016, 1069, 1013, 1025, 1019, 1004, 1042, 1066, 1073,
            1004, 1005, 1024
        ]
    }
]

/** @type {Card[]} */
var CardList = [
	{
		ID: 1000,
		Type: "Member",
		Name: "Spellbreaker Mage",
		Text: "Enters: Select an active Spell to end.",
		RequiredGuildTier: 2,
		GoldPerTurn: 1,
		Prerequisite: "SelectAnySpell",
		OnPlay: function (CCPlayer) {
			if (!CardSelection) return;
			RemoveFromSpells(SelectionOwner(), CardSelection);
		},
	},

	{
		ID: 1001,
		Type: "Member",
		Name: "Caravan Guide",
		Text: "+3 Gold/turn if there's a Peasant ally. +3 Fame/turn if there's a Lord ally. Enters: Draw a card.",
		RequiredGuildTier: 3,
		OnEndTurn: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Peasant")) AddGold(CCPlayer, 3);
			if (IsGroupOnBoard(CCPlayer, "Lord")) AddFame(CCPlayer, 3);
		},
		OnPlay: function(CCPlayer) {
			DrawCards(CCPlayer, 1);
		}
	},

	{
		ID: 1002,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Tavern Brawler",
		Text: "Opponent Upgrades: They lose 3 Fame.",
		GoldPerTurn: 1,
		OnOpponentGuildTierUp: function(CCPlayer) {
			AddFame(GetOpponent(CCPlayer), -3);
		}
	},

	{
		ID: 1003,
		Type: "Member",
		Name: "Royal Treasurer",
		Text: "Enters: Draw 3 cards and opponent gets +10 Fame.",
		RequiredGuildTier: 5,
		FamePerTurn: 3,
		OnPlay: function(CCPlayer) {
			DrawCards(CCPlayer, 3);
			AddFame(GetOpponent(CCPlayer), 10);
		}
	},

	{
		ID: 1004,
		Type: "Member",
		Name: "Farmhand",
		RequiredGuildTier: 2,
		GoldPerTurn: 3,
		FamePerTurn: -1
	},

	{
		ID: 1005,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Street Urchin",
		Text: "Turn End: The player with more non-Liability members loses 1 Fame.",
		FamePerTurn: -1,
		GoldPerTurn: 2,
		OnEndTurn: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			if ((CCPlayer.Board.length - GroupInBoardCount(CCPlayer, "Liability")) > (opponent.Board.length - GroupInBoardCount(opponent, "Liability"))) AddFame(CCPlayer, -1);
			else if ((CCPlayer.Board.length - GroupInBoardCount(CCPlayer, "Liability")) < (opponent.Board.length - GroupInBoardCount(opponent, "Liability"))) AddFame(opponent, -1);
		}
	},

	{
		ID: 1006,
		Type: "Member",
		Name: "Menagerie Keeper",
		Text: "+1 Fame/turn if there's a Peasant ally. +1 Gold/turn per Beast ally (max 2).",
		RequiredGuildTier: 3,
		OnEndTurn: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Peasant")) AddFame(CCPlayer, 1);
			const effectFame = GroupInBoardCount(CCPlayer, "Beast");
			AddGold(CCPlayer, Math.min(effectFame, 2));
		}
	},

	{
		ID: 1007,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Lucky Piglet",
		Text: "Enters: +3 Fame.",
		OnPlay: function(CCPlayer) {
			AddFame(CCPlayer, 3);
		}
	},

	{
		ID: 1008,
		Type: "Member",
		Name: "Grave Caller",
		Text: "Enters, or Undead Ally Enters: Play a random Hex from your deck.",
		Group: ["Mage"],
		RequiredGuildTier: 2,
		OnPlay: function(CCPlayer) {
			SummonGroupCardFromDeck(CCPlayer, ["Hex"], 1, undefined);
		},
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Undead") && cardPlayed.Type != "Spell" &&  !CardHasGroup(cardPlayed, "Liability")) {
				SummonGroupCardFromDeck(CCPlayer, ["Hex"], 1, undefined);
			}
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Undead") && cardPlayed.Type != "Spell" &&  CardHasGroup(cardPlayed, "Liability")) {
				SummonGroupCardFromDeck(CCPlayer, ["Hex"], 1, undefined);
			}
		}
	},

	{
		ID: 1009,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Orc Tamer",
		Text: "+1 Gold/turn per Orc (max +5). Opponent gets +1 Gold/turn if they have an Orc.",
		Group: ["Mage"],
		OnEndTurn: function(CCPlayer) {
			const MaxGold = 5;
			let Gold = Math.min((GroupInBoardCount(CCPlayer, "Orc") + GroupInBoardCount(GetOpponent(CCPlayer), "Orc")), MaxGold);
			AddGold(CCPlayer, Gold);
		},
		OnOpponentEndTurn: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			if (IsGroupOnBoard(opponent, "Orc")) AddGold(opponent, 1);
		}
	},

	{
		ID: 1010,
		Type: "Member",
		Name: "Warband Trainer",
		Text: "+3 Fame/turn if there's an Orcish Warlord ally. Orc Ally Enters: +2 Fame.",
		Group: ["Mage"],
		RequiredGuildTier: 2,
		GoldPerTurn: 1,
		OnEndTurn: function(CCPlayer) {
			if (NameIsOnBoard(CCPlayer, "Orcish Warlord")) AddFame(CCPlayer, 3);
		},
		OnPlayCard: function (CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Orc") && !CardHasGroup(cardPlayed, "Liability")) AddFame(CCPlayer, 2);
		},
		OnOpponentPlayCard: function (CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Orc") && CardHasGroup(cardPlayed, "Liability")) AddFame(CCPlayer, 2);
		}
	},

	{
		ID: 1011,
		Type: "Member",
		Name: "Tide Initiate",
		Text: "Non-Merfolk Ally Enters: +1 Fame per ally sharing a type with them (max +3).",
		Group: ["Merfolk"],
		RequiredGuildTier: 2,
		FamePerTurn: 1,
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (!CardHasGroup(cardPlayed, "Merfolk") && cardPlayed.Type != "Spell" && cardPlayed.Group != null && !CardHasGroup(cardPlayed, "Liability")) {
				let sharedGroupCards = CCPlayer.Board.filter(value => cardPlayed.Group?.some(group => CardHasGroup(value, group)));
				const Fame = Math.min(3, sharedGroupCards.length - 1);
				if (Fame > 0) {
					AddFame(CCPlayer, Fame);
					MessageAdd(`Tide Initiate: +${Fame} Fame.`);
				}
			}
		},
		OnOpponentPlayCard: function (CCPlayer, cardPlayed) {
			if (!CardHasGroup(cardPlayed, "Merfolk") && cardPlayed.Type != "Spell" && cardPlayed.Group != null && CardHasGroup(cardPlayed, "Liability")) {
				let sharedGroupCards = CCPlayer.Board.filter(value => cardPlayed.Group?.some(group => CardHasGroup(value, group)));
				const Fame = Math.min(3, sharedGroupCards.length - 1);
				if (Fame > 0) {
					AddFame(CCPlayer, Fame);
					MessageAdd(`Tide Initiate: +${Fame} Fame.`);
				}
			}
		}
	},

	{
		ID: 1012,
		Type: "Member",
		Name: "Triton Overseer",
		Text: "+1 Gold/turn per 2 Merfolk allies. At tier 4+, +1 Fame/turn instead (max +4).",
		Group: ["Merfolk"],
		RequiredGuildTier: 2,
		GoldPerTurn: 1,
		OnEndTurn: function(CCPlayer) {
			let effectAmount = Math.min(4, Math.floor(GroupInBoardCount(CCPlayer, "Merfolk") / 2));
			if (CCPlayer.GuildTier < 4) AddGold(CCPlayer, effectAmount);
			else AddFame(CCPlayer, effectAmount);
		}
	},

	{
		ID: 1013,
		Type: "Member",
		Name: "Coral Guard",
		Text: "+2 Fame/turn per tier 5 ally (max +7).",
		Group: ["Merfolk"],
		RequiredGuildTier: 4,
		GoldPerTurn: 2,
		OnEndTurn: function(CCPlayer) {
			let t5cards = CCPlayer.Board.filter(card => card.RequiredGuildTier == 5);
			let effectFame = Math.min(7, 2 * t5cards.length);
			AddFame(CCPlayer, effectFame);
		}
	},

	{
		ID: 1014,
		Type: "Member",
		Name: "Moonlit Enchantress",
		Text: "+4 Fame/turn and +2 Gold/turn if you have an active Spell.",
		Group: ["Merfolk"],
		RequiredGuildTier: 5,
		GoldPerTurn: 2,
		FamePerTurn: 2,
		OnEndTurn: function(CCPlayer) {
			if (CCPlayer.Spells.length > 0) {
				AddFame(CCPlayer, 4);
				AddGold(CCPlayer, 2);
			}
		}
	},

	{
		ID: 1015,
		Type: "Member",
		Name: "Old Tide Priestess",
		Text: "Enters: You may select a member from your streets to return to your hand.",
		Group: ["Merfolk"],
		RequiredGuildTier: 3,
		FamePerTurn: 2,
		Prerequisite: "SearchACard",
		OnPlay: function(CCPlayer) {
			if (CardSelection == null && CCPlayer.DiscardPile.filter(card => card.Type !== "Spell").length > 0) {
				CreatePopup("SEARCH", { CardsPool:  CCPlayer.DiscardPile.filter(card => card.Type !== "Spell") });
				return;
			}
			if (CardSelection) {
				const sel = CardSelection;
				CCPlayer.DiscardPile.splice(CCPlayer.DiscardPile.findIndex(value => value.ID === sel.ID), 1);
				AddToHand(CCPlayer, GetCopyCardByName(CardSelection.Name));
			} else {
				PlayCard(CCPlayer, this);
			}
		}
	},

	{
		ID: 1016,
		Type: "Member",
		Name: "Merfolk Netcaster",
		Text: "You Draw: +1 Gold, and at tier 4+, +1 Fame too.",
		Group: ["Merfolk", "Beast"],
		RequiredGuildTier: 2,
		GoldPerTurn: 1,
		OnDrawCard: function(CCPlayer) {
			AddGold(CCPlayer, 1);
			if (CCPlayer.GuildTier > 3) AddFame(CCPlayer, 1);
		}
	},

	{
		ID: 1017,
		Type: "Member",
		Name: "Wandering Doomsayer",
		Text: "Stays 6 turns. Leaves: Opponent loses 15 Fame and discards a random card.",
		FamePerTurn: 2,
		GoldPerTurn: 2,
		RequiredGuildTier: 4,
		Time: 6,
		OnLeave: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			AddFame(opponent, -15);
			DiscardRandomCard(opponent, 1);
		}
	},

	{
		ID: 1018,
		Type: "Member",
		Name: "Loose-Lipped Bowman",
		Text: "Ally Enters: +1 Gold and opponent gets +2 Fame.",
		Group: ["Liability"],
		RequiredGuildTier: 2,
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (cardPlayed.Type != "Spell" && !CardHasGroup(cardPlayed, "Liability")) {
				AddGold(CCPlayer, 1);
				AddFame(GetOpponent(CCPlayer), 2);
			}
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (cardPlayed.Type != "Spell" && CardHasGroup(cardPlayed, "Liability")) {
				AddGold(CCPlayer, 1);
				AddFame(GetOpponent(CCPlayer), 2);
			}
		}
	},

	{
		ID: 1019,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Seal Weaver",
		Text: "Enters: +1 action. Select a tier: opponent can't play cards of that tier next turn. After 3 turns: Returns to hand.",
		Prerequisite: "SelectATier",
		EffectType: "ToHand",
		Time: 3,
		OnPlay: function () {
			if (!TierSelection) return;
			this.EffectKey = TierSelection;
			this.ExtraPlay = 1;
			MessageAdd(`Seal Weaver: tier ${TierSelection} cards are blocked next turn.`);
		},
		OnStartTurn: function (CCPlayer) {
			this.EffectKey = undefined;
			this.ExtraPlay = 0;
		}
	},

	{
		ID: 1020,
		Type: "Member",
		Name: "Curious Sage",
		Text: "Another Ally Enters (once/turn): If it has a new type, -2 Gold and draw a card.",
		RequiredGuildTier: 3,
		FamePerTurn: 1,
		EffectKey: 0,
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (this.EffectKey == 0 && !CardHasGroup(cardPlayed, "Liability") && cardPlayed.Name != "Curious Sage" && cardPlayed.Type != "Spell" && cardPlayed.Group != null) {
				for (const group of cardPlayed.Group) {
					if (GroupInBoardCount(CCPlayer, group) < 2) {
						DrawCards(CCPlayer, 1);
						AddGold(CCPlayer, -2);
						this.EffectKey++;
						return;
					}
				}
			}
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (this.EffectKey == 0 && CardHasGroup(cardPlayed, "Liability") && cardPlayed.Type != "Spell" && cardPlayed.Group != null) {
				for (const group of cardPlayed.Group) {
					if (GroupInBoardCount(CCPlayer, group) < 2) {
						DrawCards(CCPlayer, 1);
						AddGold(CCPlayer, -2);
						this.EffectKey++;
						return;
					}
				}
			}
		},
		AfterEndTurn: function() {
			this.EffectKey = 0;
		},
		AfterOpponentEndTurn: function() {
			this.EffectKey = 0;
		}
	},

	{
		ID: 1021,
		Type: "Member",
		Name: "Pearl Hunter",
		Text: "Enters: Select an ally to get +1/+1, then +1/+0 if there's a Matriarch ally, then +0/+1 if there's a Troll ally.",
		Group: ["Merfolk", "Beast"],
		Prerequisite: "SelectOwnMember",
		FamePerTurn: 2,
		RequiredGuildTier: 4,
		OnPlay: function(CCPlayer) {
			if (!CardSelection || CardSelection.ArrayIndex == null) return;
			const fameBonus = 1 + (IsGroupOnBoard(CCPlayer, "Matriarch") ? 1 : 0);
			const goldBonus = 1 + (IsGroupOnBoard(CCPlayer, "Troll") ? 1 : 0);
			const indexToChange = CardSelection.ArrayIndex;
			CCPlayer.Board[indexToChange].FamePerTurn = (CCPlayer.Board[indexToChange].FamePerTurn ?? 0) + fameBonus;
			CCPlayer.Board[indexToChange].GoldPerTurn = (CCPlayer.Board[indexToChange].GoldPerTurn ?? 0) + goldBonus;
			MessageAdd(`Pearl Hunter boosts ${CardSelection.Name}.`);
		}
	},

	{
		ID: 1022,
		Type: "Member",
		Name: "Silent Inquisitor",
		Text: "Enters: Select a member to silence with a Seal of Silence.",
		Group: ["Lord", "Squire"],
		Prerequisite: "SelectAnyMember",
		GoldPerTurn: 2,
		RequiredGuildTier: 3,
		OnPlay: function(CCPlayer) {
			if (CanSummonCard(CCPlayer, GetCopyCardByName("Seal of Silence"))) SummonCard(CCPlayer, GetCopyCardByName("Seal of Silence"));
		}
	},

	{
		ID: 1023,
		Type: "Member",
		Name: "Ambitious Apprentice",
		Text: "Enters: You may select a card from your deck, then reveal it and put it in your hand. +3 Gold if it's tier 5, otherwise this card gets the Squire type.",
		Group: ["Apprentice", "Knight"],
		Prerequisite: "SearchACard",
		RequiredGuildTier: 4,
		FamePerTurn: 1,
		GoldPerTurn: -1,
		OnPlay: function (CCPlayer) {
			if (CardSelection == null && CCPlayer.Deck.length > 0) {
				CreatePopup("SEARCH", { CardsPool: Shuffle(CCPlayer.Deck.slice()) });
				return;
			}
			if (CardSelection) {
				const sel = CardSelection;
				CCPlayer.Deck.splice(CCPlayer.Deck.findIndex(value => value.ID === sel.ID), 1);
				AddToHand(CCPlayer, CardSelection);
				CCPlayer.Hand[CCPlayer.Hand.length - 1].Revealed = true;
				if ((sel.RequiredGuildTier ?? 0) > 4) {
					AddGold(CCPlayer, 3);
				} else {
					CCPlayer.Board[CCPlayer.Board.length - 1].Group = this.Group?.concat("Squire");
				}
			} else {
				PlayCard(CCPlayer, this);
			}
		}
	},

	{
		ID: 1024,
		Type: "Member",
		Name: "Dune Falconer",
		Text: "Enters: Add a random Beast card to the top 6 cards of your deck.",
		Group: ["Beast"],
		RequiredGuildTier: 3,
		GoldPerTurn: -6,
		FamePerTurn: 6,
		OnPlay: function(CCPlayer) {
			const playerCards =  CardList.filter(C => CardHasGroup(C, "Beast"));
			const cardToAdd = playerCards[Math.floor(Math.random() * playerCards.length)];
			const position = Math.floor(Math.random() * Math.min(6, CCPlayer.Deck.length));
			CCPlayer.Deck.splice(position, 0, GetCopyCardByName(cardToAdd.Name));
		}
	},

	{
		ID: 1025,
		Type: "Member",
		Name: "Grand Tutor",
		Text: "Enters: All Squire, Apprentice, and Peasant allies get +0/+1.",
		Group: ["Lord", "Mentor"],
		RequiredGuildTier: 3,
		FamePerTurn: 1,
		OnPlay: function(CCPlayer) {
			for (const card of CCPlayer.Board) {
				if (CardHasGroup(card, "Peasant") || CardHasGroup(card, "Squire") || CardHasGroup(card, "Apprentice")) {
					card.GoldPerTurn = (card.GoldPerTurn ?? 0) + 1;
				}
			}
		}
	},

	{
		ID: 1026,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Hexbound Skeleton",
		Text: "<F>These bones won't hold together forever... better add more hexes.",
		Group: ["Hex"],
		GoldPerTurn: 1
	},

	{
		ID: 1027,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Kneeling Squire",
		Text: "<F>I kneel so often, my armor came with knee pads.",
		Group: ["Squire"],
		GoldPerTurn: 1
	},

	{
		ID: 1028,
		Type: "Member",
		Name: "Woodcutter",
		Text: "Draw Action: Draw 2 extra cards if your hand is empty. Enters: Select a card in hand to discard, then draw a card.",
		Group: ["Peasant"],
		Prerequisite: "SelectCardInHand",
		RequiredGuildTier: 2,
		FamePerTurn: 1,
		GoldPerTurn: -1,
		OnPlay: function(CCPlayer) {
			const index = CCPlayer.Hand.findIndex(c => c.UniqueID === CardSelection?.UniqueID);
			DiscardCard(CCPlayer, index);
			DrawCards(CCPlayer, 1);
		},
		OnDrawAction: function(CCPlayer) {
			if (CCPlayer.Hand.length < 1) DrawCards(CCPlayer, 2);
		}
	},

	{
		ID: 1029,
		Type: "Member",
		Name: "Desert Herbalist",
		Text: "+2 Fame/turn and +1 Gold/turn if you have an active Spell.",
		Group: ["Peasant"],
		RequiredGuildTier: 3,
		FamePerTurn: 2,
		GoldPerTurn: -1,
		OnEndTurn: function(CCPlayer) {
			if (CCPlayer.Spells.length > 0) {
				AddFame(CCPlayer, 2);
				AddGold(CCPlayer, 1);
			}
		}
	},

	{
		ID: 1030,
		Type: "Member",
		Name: "Devoted Swordsman",
		Text: "+2 Fame/turn per other Squire ally (max +10). Turn End: Leaves if there's no Lord allies.",
		Group: ["Peasant", "Squire"],
		RequiredGuildTier: 4,
		FamePerTurn: -1,
		GoldPerTurn: 2,
		OnEndTurn: function(CCPlayer) {
			if (!IsGroupOnBoard(CCPlayer, "Lord")) RemoveFromBoard(CCPlayer, this);
			else {
				const effectFame = (GroupInBoardCount(CCPlayer, "Squire") - 1) * 2;
				AddFame(CCPlayer, Math.min(effectFame, 10));
			}
		}
	},

	{
		ID: 1031,
		Type: "Member",
		Name: "Underdog Swordsman",
		Text: "+1 Fame/turn and +1 Gold/turn if your guild tier is lower.",
		Group: ["Squire"],
		RequiredGuildTier: 3,
		GoldPerTurn: 2,
		FamePerTurn: 1,
		OnEndTurn: function(CCPlayer) {
			if (CCPlayer.GuildTier < GetOpponent(CCPlayer).GuildTier) {
				AddGold(CCPlayer, 1);
				AddFame(CCPlayer, 1);
			}
		}
	},

	{
		ID: 1032,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Indebted Laborer",
		Text: "-1 Gold/turn at tier 3+. Ally Leaves To Your Streets: Return them to the deck and leave.",
		Group: ["Peasant"],
		GoldPerTurn: 2,
		FamePerTurn: -1,
		OnEndTurn: function(CCPlayer) {
			if (CCPlayer.GuildTier > 2) AddGold(CCPlayer, -1);
		},
		OnMemberLeave: function(CCPlayer, MemberLeft, DidntDiscard) {
			if (!DidntDiscard && !CardHasGroup(MemberLeft, "Liability")) {
				CCPlayer.DiscardPile.splice(CCPlayer.DiscardPile.findIndex(value => value.ID === MemberLeft.ID), 1);
				CCPlayer.Deck.push(GetCopyCardByName(MemberLeft.Name));
				CCPlayer.Deck = Shuffle(CCPlayer.Deck);
				RemoveFromBoard(CCPlayer, this);
			}
		}
	},

	{
		ID: 1033,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Bone-Chewing Wolf",
		Text: "+Fame/turn equal to guild tier. Turn End: Leaves if your streets have 3+ cards.",
		Group: ["Beast"],
		GoldPerTurn: -1,
		OnEndTurn: function(CCPlayer) {
			if (CCPlayer.DiscardPile.length > 2) RemoveFromBoard(CCPlayer, this);
			else AddFame(CCPlayer, CCPlayer.GuildTier);
		}
	},

	{
		ID: 1034,
		Type: "Member",
		Name: "Pack Wolf",
		Text: "Enters: Add a Pack Wolf to your hand if you have fewer members.",
		Group: ["Beast"],
		RequiredGuildTier: 2,
		GoldPerTurn: 1,
		OnPlay: function(CCPlayer) {
			if (CCPlayer.Board.length < GetOpponent(CCPlayer).Board.length) AddToHand(CCPlayer, GetCopyCardByName("Pack Wolf"));
		}
	},

	{
		ID: 1035,
		Type: "Member",
		Name: "Redtail Prowler",
		Text: "Turn End: Leaves if your streets have less than 4 cards.",
		Group: ["Beast"],
		RequiredGuildTier: 4,
		FamePerTurn: 5,
		GoldPerTurn: -1,
		OnEndTurn: function(CCPlayer) {
			if (CCPlayer.DiscardPile.length < 4) RemoveFromBoard(CCPlayer, this);
		}
	},

	{
		ID: 1036,
		Type: "Member",
		Name: "Great Wolf",
		Text: "+1 Fame/turn per Pack Wolf ally (max +5). +2 Fame/turn if your streets have a Pack Wolf.",
		Group: ["Beast", "Knight"],
		RequiredGuildTier: 4,
		GoldPerTurn: 1,
		FamePerTurn: 1,
		OnEndTurn: function(CCPlayer) {
			const memberInStreets = CCPlayer.DiscardPile.filter(card => card.Name === "Pack Wolf");
			let fameBonus = Math.min(NameCountOnBoard(CCPlayer, "Pack Wolf"), 5) + ((memberInStreets.length > 0) ? 2 : 0);
			AddFame(CCPlayer, fameBonus);
		}
	},

	{
		ID: 1037,
		Type: "Member",
		Name: "Mother Bear",
		Text: "Enters: +1 Fame per unique allied type and +1 Gold per Whelp ally.",
		Group: ["Beast", "Matriarch"],
		RequiredGuildTier: 4,
		GoldPerTurn: 1,
		FamePerTurn: 1,
		OnPlay: function(CCPlayer) {
			AddGold(CCPlayer, GroupInBoardCount(CCPlayer, "Whelp"));
			const groupsOnBoard = new Set(CCPlayer.Board.flatMap(card => card.Group ?? []));
			AddFame(CCPlayer, groupsOnBoard.size);
		}
	},

	{
		ID: 1038,
		Type: "Member",
		Name: "Playful Stoat",
		Text: "Leaves if there's more Playful Stoat allies than your guild tier. Enters: Add a Playful Stoat to your hand and opponent gets +2 Fame.",
		Group: ["Beast", "Whelp"],
		RequiredGuildTier: 4,
		GoldPerTurn: 2,
		OnPlay: function(CCPlayer) {
			AddFame(GetOpponent(CCPlayer), 2);
			AddToHand(CCPlayer, GetCopyCardByName("Playful Stoat"));
		},
		OnPlayCard: function(CCPlayer) {
			if (NameCountOnBoard(CCPlayer, "Playful Stoat") > CCPlayer.GuildTier) RemoveFromBoard(CCPlayer, this);
		}
	},

	{
		ID: 1039,
		Type: "Member",
		Name: "Elven Lore Seeker",
		Text: "+4 Fame/turn if there's 12+ Elves visible. Elvish Ranger, Elvish Archer, or Elvish Shaman Ally Enters (once/turn): +1 action.",
		RequiredGuildTier: 3,
		GoldPerTurn: 2,
		FamePerTurn: -1,
		ExtraPlay: 0,
		EffectKey: 0,
		OnEndTurn: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			const elfCount = GroupInBoardCount(CCPlayer, "Elf") + GroupInBoardCount(opponent, "Elf") + GroupInHandCount(CCPlayer, "Elf") + GroupInHandCount(opponent, "Elf");
			if (elfCount > 11) AddFame(CCPlayer, 4);
			this.ExtraPlay = 0;
		},
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (this.EffectKey == 0 && (cardPlayed.Name == "Elvish Ranger" || cardPlayed.Name == "Elvish Archer" || cardPlayed.Name == "Elvish Shaman")) {
				GiveExtraPlay(CCPlayer, this, 1);
				this.EffectKey++;
			}
		},
		AfterEndTurn: function() {
			this.EffectKey = 0;
		},
	},

	{
		ID: 1040,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Court Portraitist",
		Text: "Elf Ally Enters: -1 Gold and add a Scandalous Rumor to the opponent's deck.",
		Group: ["Mage"],
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (!CardHasGroup(cardPlayed, "Liability") && CardHasGroup(cardPlayed, "Elf")) {
				AddGold(CCPlayer, -1);
				AddCardsToDeck(GetOpponent(CCPlayer), "Scandalous Rumor");
			}
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Liability") && CardHasGroup(cardPlayed, "Elf")) {
				AddGold(CCPlayer, -1);
				AddCardsToDeck(GetOpponent(CCPlayer), "Scandalous Rumor");
			}
		}
	},

	{
		ID: 1041,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Monster Scholar",
		Text: "Draw Action: +1 Gold per Monster ally (max = guild tier).",
		Group: ["Mage"],
		FamePerTurn: 1,
		OnDrawAction: function(CCPlayer) {
			AddGold(CCPlayer, Math.min(GroupInBoardCount(CCPlayer, "Monster"), CCPlayer.GuildTier));
		}
	},

	{
		ID: 1042,
		Name: "Trial by Combat",
		Text: "Lasts 3 turns. Turn End: Opponent loses Fame equal to 4 + the highest tier among Knight allies.",
		Type: "Spell",
		Group: ["TimedSpell"],
		Time: 3,
		RequiredGuildTier: 2,
		OnEndTurn: function (CCPlayer) {
			let knightsOnBoard = CCPlayer.Board.filter(card => CardHasGroup(card, "Knight"));
			let fameReduction = knightsOnBoard.reduce((max, card) => Math.max(max, card.RequiredGuildTier ?? 1), 0);
			let penalty = 4 + fameReduction;

			const opponent = GetOpponent(CCPlayer);
			AddFame(opponent, -penalty);
			MessageAdd(`Trial by Combat: opponent loses ${penalty} Fame.`);
		}
	},

	{
		ID: 1043,
		Name: "Hex of Glory",
		Text: "Played: +4 Fame, +2 Fame per Lich ally.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Group: ["Hex"],
		OnPlay: function(CCPlayer) {
			const lichAllies = CCPlayer.Board.filter(card => CardHasGroup(card, "Lich"));
			const amount = 4 + (lichAllies.length * 2);
			AddFame(CCPlayer, amount);
			MessageAdd(`Hex of Glory: +${amount} Fame.`);
		}
	},

	{
		ID: 1044,
		Name: "Withering Hex",
		Text: "Played: Opponent loses 4 Fame, and if there's a Lich ally, get +4 Fame.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Group: ["Hex"],
		OnPlay: function (CCPlayer) {
			const fame = 4;
			AddFame(GetOpponent(CCPlayer), -fame);
			MessageAdd(`Withering Hex: opponent loses ${fame} Fame.`);
			if (IsGroupOnBoard(CCPlayer, "Lich")) {
				AddFame(CCPlayer, fame);
				MessageAdd(`Withering Hex: +${fame} Fame from a Lich ally.`);
			}
		}
	},

	{
		ID: 1045,
		Name: "Hex of Insight",
		Text: "Played: Draw a card.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Group: ["Hex"],
		OnPlay: function(CCPlayer) {
			DrawCards(CCPlayer, 1);
			MessageAdd("Hex of Insight: draw a card.");
		}
	},

	{
		ID: 1046,
		Name: "Hex of Haste",
		Text: "Played: +1 action.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Group: ["Hex"],
		ExtraPlay: 1,
		Time: 0
	},

	{
		ID: 1047,
		Name: "Hex of Renewal",
		Text: "Played: +4 Gold, +1 Gold per Hex in your streets, then return this card and all Hexes from your streets to the deck.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Group: ["Hex"],
		OnPlay: function(CCPlayer) {
			const hexesInDiscardPile = CCPlayer.DiscardPile.filter(card => CardHasGroup(card, "Hex"));
			const amount = 3 + hexesInDiscardPile.length;
			AddGold(CCPlayer, amount);
			for (const card of hexesInDiscardPile) {
				CCPlayer.Deck.push(card);
				const indexToRemove = CCPlayer.DiscardPile.findIndex(c => c.ID === card.ID);
				CCPlayer.DiscardPile.splice(indexToRemove, 1);
			}
			CCPlayer.Deck = Shuffle(CCPlayer.Deck);
			MessageAdd(`Hex of Renewal: +${amount} Gold.`);
		}
	},

	{
		ID: 1048,
		Name: "Orcish War Drums",
		Text: "Played: +2 Fame and -1 Gold per Orc ally, and +1 Fame per Orc ally if there's a Troll ally.",
		Type: "Spell",
		RequiredGuildTier: 2,
		OnPlay: function(CCPlayer) {
			const PetsCount = GroupInBoardCount(CCPlayer, "Orc");
			AddGold(CCPlayer, -PetsCount);
			AddFame(CCPlayer, PetsCount * (IsGroupOnBoard(CCPlayer, "Troll") ? 3 : 2));
		}
	},

	{
		ID: 1049,
		Name: "Small Tribute",
		Text: "Lasts 8 turns. Turn End: +1 Gold.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Group: ["TimedSpell"],
		Time: 8,
		OnEndTurn: function(CCPlayer) {
			AddGold(CCPlayer, 1);
		}
	},

	{
		ID: 1050,
		Name: "Cleansing Tide",
		Text: "Played: Select an active Spell to end, then +Gold equal to its tier and draw a card if there's a Merfolk ally.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Prerequisite: "SelectAnySpell",
		OnPlay: function(CCPlayer) {
			if (CardSelection == null) return;

			const targetPlayer = SelectionOwner();
			RemoveFromSpells(targetPlayer, CardSelection);

			if (IsGroupOnBoard(CCPlayer, "Merfolk")) {
				AddGold(CCPlayer, CardSelection.RequiredGuildTier ? CardSelection.RequiredGuildTier : 1);
				DrawCards(CCPlayer, 1);
			}
		}
	},

	{
		ID: 1051,
		Name: "Midnight Tide",
		Text: "Lasts 3 turns. +2 Fame/turn and -2 Gold/turn per Merfolk or Retainer ally (max +/- 18).",
		Type: "Spell",
		RequiredGuildTier: 5,
		Group: ["TimedSpell"],
		Time: 3,
		OnEndTurn: function(CCPlayer) {
			let groupsCardsOnBoard = CCPlayer.Board.filter(value => CardHasGroup(value, "Merfolk") || CardHasGroup(value, "Retainer"));
			const statToAdd = Math.min(groupsCardsOnBoard.length * 2, 18);
			AddFame(CCPlayer, statToAdd);
			AddGold(CCPlayer, statToAdd * -1);
		}
	},

	{
		ID: 1052,
		Name: "Call to the Warband",
		Text: "Played: Put a random Orc from your deck or streets into your hand, then +1 action unless its tier is higher than your guild tier.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Time : 0,
		OnPlay: function(CCPlayer) {
			const availablePets = CCPlayer.DiscardPile.concat(CCPlayer.Deck).filter(value => CardHasGroup(value, "Orc"));
			if (availablePets.length === 0) return;
			const petToAdd = availablePets[Math.floor(Math.random() * availablePets.length)];
			const pile = CCPlayer.DiscardPile.includes(petToAdd) ? CCPlayer.DiscardPile : CCPlayer.Deck;
			pile.splice(pile.indexOf(petToAdd), 1);
			AddToHand(CCPlayer, GetCopyCardByName(petToAdd.Name));
			if ((petToAdd.RequiredGuildTier ? petToAdd.RequiredGuildTier : 0) <= CCPlayer.GuildTier) this.ExtraPlay = 1;
		}
	},

	{
		ID: 1053,
		Name: "Old Ballad",
		Text: "Needs a Mage ally to play. Played: Select an ally to return to hand, then +1 action and draw a card.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Group: ["Ballad"],
		Prerequisite: "SelectOwnMember",
		Time: 0,
		OnPlay: function(CCPlayer) {
			if (CardSelection == null) return;
			RemoveFromBoard(CCPlayer, CardSelection, true);
			AddToHand(CCPlayer, GetCopyCardByName(CardSelection.Name));
			DrawCards(CCPlayer, 1);
			this.ExtraPlay = 1;
		},
		CanPlay: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Mage")) return true;
			else return false;
		}
	},

	{
		ID: 1054,
		Name: "Harvest Blessing",
		Text: "Played: All Peasant allies get +1/+0.",
		Type: "Spell",
		RequiredGuildTier: 4,
		OnPlay: function(CCPlayer) {
			for (const card of CCPlayer.Board) {
				if (CardHasGroup(card, "Peasant")) card.FamePerTurn = (card.FamePerTurn ?? 0) + 1;
			}
		}
	},

	{
		ID: 1055,
		Name: "Second Chance",
		Text: "Played: Select a card in hand, then discard your hand, keep the selected card if there's a Peasant ally, then Draw a card per card discarded + 1.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Prerequisite: "SelectCardInHand",
		OnPlay: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Peasant")) {
				for (let i = CCPlayer.Hand.length - 1; i >= 0; i--) {
					if (CCPlayer.Hand[i].UniqueID !== CardSelection?.UniqueID) {
						if (DiscardCard(CCPlayer, i)) DrawCards(CCPlayer, 1);
					}
				}
			} else {
				for (let i = CCPlayer.Hand.length - 1; i >= 0; i--) {
					if (DiscardCard(CCPlayer, i)) DrawCards(CCPlayer, 1);
				}
			}
			DrawCards(CCPlayer, 1);
		}
	},

	{
		ID: 1056,
		Name: "Feral Instinct",
		Text: "You can't gain Fame/turn. Ends if there's a Beast ally. Played: -12 Fame and draw 3 cards.",
		Type: "Spell",
		RequiredGuildTier: 1,
		Group: ["ContinuousSpell"],
		Time: 99,
		OnPlay: function(CCPlayer) {
			AddFame(CCPlayer, -12);
			DrawCards(CCPlayer, 3);
		},
		AfterEndTurn: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Beast")) RemoveFromSpellsByName(CCPlayer, this.Name);
			else {
				let Fame = CCPlayer.LastFamePerTurn ?? 0;
				if (Fame >0) {
					AddFame(CCPlayer, Fame * -1);
					CCPlayer.LastFamePerTurn = 0;
				}
			}
		},
		OnStartTurn: function() {
			this.Time = 99;
		}
	},

	{
		ID: 1057,
		Name: "Pack Tactics",
		Text: "Lasts 2 turns. Turn End: Opponent loses 1 Fame per Pack Wolf ally. Played: Summon a Pack Wolf.",
		Type: "Spell",
		Group: ["TimedSpell"],
		RequiredGuildTier: 3,
		Time: 2,
		OnPlay: function(CCPlayer) {
			SummonCard(CCPlayer, GetCopyCardByName("Pack Wolf"));
		},
		OnEndTurn: function(CCPlayer) {
			AddFame(GetOpponent(CCPlayer), NameCountOnBoard(CCPlayer, "Pack Wolf") * -1);
		}
	},

	{
		ID: 1058,
		Name: "Nature's Bounty",
		Text: "Lasts 4 turns. You Draw: +2 Fame and +2 Gold if there's a Beast ally.",
		Type: "Spell",
		Group: ["TimedSpell"],
		RequiredGuildTier: 4,
		Time: 4,
		OnDrawCard: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Beast")) {
				AddGold(CCPlayer, 2);
				AddFame(CCPlayer, 2);
			}
		}
	},

	{
		ID: 1059,
		Name: "Seal of Silence",
		Text: "Needs a Lord to play. Played: Select a member to negate, then -Gold equal to their tier ^ 2.",
		Type: "Spell",
		Group: ["ContinuousSpell"],
		Prerequisite: "SelectAnyMember",
		RequiredGuildTier: 2,
		Time: 99,
		OnPlay: function(CCPlayer) {
			if (!CardSelection || CardSelection.ArrayIndex == null) return;
			const indexToNegate = CardSelection.ArrayIndex;
			const targetBoard = SelectionOwner();
			NegateCard(targetBoard, targetBoard.Board[indexToNegate]);
			this.Negating = CardSelection.UniqueID;
			AddGold(CCPlayer, (Math.pow((CardSelection.RequiredGuildTier ?? 1), 2) * -1));
			MessageAdd(`Seal of Silence negates ${CardSelection.Name}.`);
		},
		OnLeave: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			for (const Card of CCPlayer.Board) {
				if (Card.UniqueID === this.Negating) CancelNegation(CCPlayer, Card);
			}
			for (const Card of opponent.Board) {
				if (Card.UniqueID === this.Negating) CancelNegation(opponent, Card);
			}
		},
		OnStartTurn: function() {
			this.Time = 99;
		},
		OnCancelNegation: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			for (const Card of CCPlayer.Board) {
				if (Card.UniqueID === this.Negating) NegateCard(CCPlayer, Card);
			}
			for (const Card of opponent.Board) {
				if (Card.UniqueID === this.Negating) NegateCard(opponent, Card);
			}
		},
		CanPlay: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Lord")) return true;
			return false;
		}
	},

	{
		ID: 1060,
		Name: "Goblin Uprising",
		Text: "Lasts 3 turns. +3 Gold/turn per Goblin ally. Turn End: Steal 2 Fame per Goblin in your streets.",
		Type: "Spell",
		Group: ["TimedSpell"],
		RequiredGuildTier: 4,
		Time: 3,
		OnEndTurn: function(CCPlayer) {
			StealFame(CCPlayer, GroupInDiscardPileCount(CCPlayer, "Goblin") * 2);
			AddGold(CCPlayer, GroupInBoardCount(CCPlayer, "Goblin") * 3);
		}
	},

	{
		ID: 1061,
		Name: "Moonlit Prank",
		Text: "Drawn: -3 Gold, draw a card, and opponent gets +3 Fame, then remove this card from play.",
		Type: "Spell",
		RequiredGuildTier: 1,
		WhenDrawn: function(CCPlayer) {
			AddGold(CCPlayer, -3);
			AddFame(GetOpponent(CCPlayer), 3);
			CCPlayer.Hand.splice(CCPlayer.Hand.length - 1, 1);
			DrawCards(CCPlayer, 1);
		}
	},

	{
		ID: 1062,
		Name: "Scandalous Rumor",
		Text: "Drawn: -4 Fame, draw a card, and opponent gets +2 Gold, then remove this card from play.",
		Type: "Spell",
		RequiredGuildTier: 1,
		WhenDrawn: function(CCPlayer) {
			AddFame(CCPlayer, -4);
			AddGold(GetOpponent(CCPlayer), 2);
			CCPlayer.Hand.splice(CCPlayer.Hand.length - 1, 1);
			DrawCards(CCPlayer, 1);
		}
	},

	{
		ID: 1063,
		Name: "Forced March",
		Text: "Played: Select an Orc or Elf from your hand to send to your streets. +4 actions. You can only play Orcs or Elves this turn.",
		RequiredGuildTier: 4,
		Prerequisite: "SelectCardInHand",
		Time: 0,
		ExtraPlay: 4,
		Type: "Spell",
		OnPlay: function(CCPlayer) {
			for (let i = CCPlayer.Hand.length - 1; i >= 0; i--) {
				if (CCPlayer.Hand[i].UniqueID === CardSelection?.UniqueID) {
					DiscardCard(CCPlayer, i);
					break;
				}
			}
		},
		CanPlay: function(CCPlayer) {
			const orcElfCount = GroupInHandCount(CCPlayer, "Elf") + GroupInHandCount(CCPlayer, "Orc");
			if (orcElfCount > 0) return true;
			return false;
		}
	},

	{
		ID: 1064,
		Name: "Elven Revelry",
		Text: "Played: Players draw a card. Repeat per 3 Elves visible.",
		Type: "Spell",
		RequiredGuildTier: 5,
		OnPlay: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			const elfCount = Math.floor((GroupInBoardCount(CCPlayer, "Elf") + GroupInBoardCount(opponent, "Elf") + GroupInHandCount(CCPlayer, "Elf") + GroupInHandCount(opponent, "Elf")) / 3);
			DrawCards(CCPlayer, 1 + elfCount);
			DrawCards(opponent, 1 + elfCount);
		}
	},

	{
		ID: 1065,
		Name: "Monster Parade",
		Text: "Played: Draw a card, +1 per 2 Monster allies (max +2), then take the Draw Action.",
		Type: "Spell",
		RequiredGuildTier: 4,
		OnPlay: function(CCPlayer) {
			const draw = Math.min(Math.floor(GroupInBoardCount(CCPlayer, "Monster") / 2), 2);
			DrawCards(CCPlayer, 1 + draw);
			DrawAction(CCPlayer);
			TurnCardPlayed = CCPlayer.Actions;
		}
	},

	{
		ID: 1066,
		Name: "Summoning Circle",
		Text: "Played: Play 2 random tier 3 or lower members from your hand, then +3 Gold and Fame per Mage or Monster played.",
		Type: "Spell",
		RequiredGuildTier: 3,
		OnPlay: function(CCPlayer) {
			for (let i = 0; i < 2; i++) {
				const membersToPlay = CCPlayer.Hand.filter(card => card.Type === "Member" && (card.RequiredGuildTier ?? 1) <= 3 && CanSummonCard(CCPlayer, card));
				if (membersToPlay.length === 0) return;
				const randomMember = membersToPlay[Math.floor(Math.random() * membersToPlay.length)];
				CCPlayer.Hand.splice(CCPlayer.Hand.indexOf(randomMember), 1);
				SummonCard(CCPlayer, randomMember);
				if (CardHasGroup(randomMember, "Monster") || CardHasGroup(randomMember, "Mage")) {
					AddGold(CCPlayer, 3);
					AddFame(CCPlayer, 3);
				}
			}
		}
	},

	{
		ID: 1067,
		Name: "Monster Taming",
		Text: "Lasts 6 turns. Played: Select an ally to negate. Draw Action: +2 Fame per Monster ally (max = guild tier * 3).",
		Type: "Spell",
		RequiredGuildTier: 1,
		Group: ["TimedSpell"],
		Prerequisite: "SelectOwnMember",
		Time: 6,
		OnPlay: function(CCPlayer) {
			if (!CardSelection) return;
			NegateCard(CCPlayer, CCPlayer.Board[CardSelection?.ArrayIndex ?? 0]);
			this.Negating = CardSelection.UniqueID;
		},
		OnLeave: function(CCPlayer) {
			for (const card of CCPlayer.Board) if (card.UniqueID === this.Negating) CancelNegation(CCPlayer, card);
		},
		OnDrawAction: function(CCPlayer) {
			let fameGain = Math.min(GroupInBoardCount(CCPlayer, "Monster") * 2, CCPlayer.GuildTier * 3);
			AddFame(CCPlayer, fameGain);
		}
	},

	{
		ID: 1068,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Sulking Brute",
		Group: ["Liability"],
		FamePerTurn: -2,
		GoldPerTurn: 1
	},

	{
		ID: 1069,
		Type: "Member",
		Name: "Failed Apprentice",
		Text: "-2 Fame/turn if you have more Fame. At tier 4+, -1 Fame/turn.",
		Group: ["Liability", "Apprentice"],
		RequiredGuildTier: 2,
		OnEndTurn: function(CCPlayer) {
			if (CCPlayer.Fame > GetOpponent(CCPlayer).Fame) AddFame(CCPlayer, -2);
			if (CCPlayer.GuildTier >= 4) AddFame(CCPlayer, -1);
		}
	},

	{
		ID: 1070,
		Type: "Member",
		Name: "Infiltrator",
		Text: "Enters: Select a member, then gain their types. Ally Enters: -1/-0 or -0/-1 at random if it shares a type (max -3/-2).",
		Group: ["Liability"],
		RequiredGuildTier: 3,
		Prerequisite: "SelectAnyMember",
		OnPlay: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			if (CardSelection && CardHasGroup(CardSelection, "Liability")) {
				opponent.Board[opponent.Board.length -1].Group = CardSelection.Group;
			} else if (CardSelection?.Group) {
				opponent.Board[opponent.Board.length -1].Group = this.Group?.concat(CardSelection.Group);
			}
		},
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (cardPlayed.Type != "Spell" && !CardHasGroup(cardPlayed, "Liability") && cardPlayed.Group) {
				for (const group of this.Group ?? []) {
					if (CardHasGroup(cardPlayed, group)) {
						if ((this.FamePerTurn ?? 0) > -3 && (this.GoldPerTurn ?? 0) > -2) {
							let randomStat = Math.floor(Math.random() * 2);
							if (randomStat == 1) this.FamePerTurn = (this.FamePerTurn ?? 0) - 1;
							else this.GoldPerTurn = (this.GoldPerTurn ?? 0) - 1;
							return;
						} else if ((this.FamePerTurn ?? 0) > -3) {
							this.FamePerTurn = (this.FamePerTurn ?? 0) - 1;
							return;
						} else  if ((this.GoldPerTurn ?? 0) > -2) {
							this.GoldPerTurn = (this.GoldPerTurn ?? 0) - 1;
							return;
						}
					}
				}
			}
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (cardPlayed.Type != "Spell" && CardHasGroup(cardPlayed, "Liability")) {
				if ((this.FamePerTurn ?? 0) > -3 && (this.GoldPerTurn ?? 0) > -2) {
					let randomStat = Math.floor(Math.random() * 2);
					if (randomStat == 1) this.FamePerTurn = (this.FamePerTurn ?? 0) - 1;
					else this.GoldPerTurn = (this.GoldPerTurn ?? 0) - 1;
				} else if ((this.FamePerTurn ?? 0) > -3) {
					this.FamePerTurn = (this.FamePerTurn ?? 0) - 1;
				} else if ((this.GoldPerTurn ?? 0) > -2) {
					this.GoldPerTurn = (this.GoldPerTurn ?? 0) - 1;
				}
			}
		}
	},

	{
		ID: 1071,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Reckless Squire",
		Text: "Stays 2 turns. Non-Liability Ally Enters: They get -1/-0. Enters: -8 Fame.",
		Group: ["Liability", "Squire"],
		Time: 3,
		OnPlay: function(CCPlayer) {
			AddFame(GetOpponent(CCPlayer), -8);
		},
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (!CardHasGroup(cardPlayed, "Liability") && cardPlayed.Type != "Spell") cardPlayed.FamePerTurn = (cardPlayed.FamePerTurn ?? 0) - 1;
		}
	},
	{
		ID: 1072,
        Type: "Member",
		Name: "Skilled Initiate",
		Text: "Your upgrades cost 10 less Gold.",
		Group: ["Merfolk"],
		RequiredGuildTier: 3,
		GoldPerTurn: 1,
		FamePerTurn: 1
	},
    	{
		ID: 1073,
		Name: "Arcane Lockdown",
		Text: "Played: Negate every other active Spell. Lasts 1 turn less if your guild tier is 2 or more below the opponent's. While active, no one can play Spells.",
		Type: "Spell",
		Group: ["TimedSpell"],
		Time: 2,
		RequiredGuildTier: 2,
		OnPlay: function(CCPlayer) {
			const Opponent = GetOpponent(CCPlayer);
			for (const card of CCPlayer.Spells) {
				if (card.Name != "Arcane Lockdown") NegateCard(CCPlayer, card);
				if (card.Name == "Seal of Silence") card.OnLeave?.(CCPlayer);
			}
			for (const card of Opponent.Spells) {
				NegateCard(Opponent, card);
				if (card.Name == "Seal of Silence") card.OnLeave?.(Opponent);
			}
			if ((CCPlayer.GuildTier + 1) < Opponent.GuildTier) {
				this.Time ??= 0;
				this.Time--;
			}
		},
		OnLeave: function(CCPlayer) {
			const Opponent = GetOpponent(CCPlayer);
			for (const card of CCPlayer.Spells) {
				CancelNegation(CCPlayer, card);
			}
			for (const card of Opponent.Spells) {
				CancelNegation(Opponent, card);
			}
		}
	},

	{
		ID: 2000,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Elvish Shaman",
		Group: ["Elf"],
		FamePerTurn: -1,
		GoldPerTurn: 2,
		Revealed: true
	},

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

	{
		ID: 2002,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Keen-Eyed Ranger",
		Group: ["Beast", "Elf"],
		Revealed: true,
		GoldPerTurn: 1
	},

	{
		ID: 2003,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Humbled Archer",
		Text: "Opponent Draws: +1 Gold, and if there's 6+ allies, +1 Fame.",
		Revealed: true,
		Group: ["Peasant", "Elf"],
		OnOpponentDrawCard: function(CCPlayer) {
			AddGold(CCPlayer, 1);
			if (CCPlayer.Board.length > 5) AddFame(CCPlayer, 1);
		}
	},

	{
		ID: 2004,
		Type: "Member",
		Name: "Elvish High Lord",
		Text: "Enters: Add 3 Scandalous Rumors to the opponent's deck, then players draw 3 cards.",
		Group: ["Elf"],
		Revealed: true,
		RequiredGuildTier: 5,
		FamePerTurn: 3,
		OnPlay: function(CCPlayer) {
			AddCardsToDeck(GetOpponent(CCPlayer), "Scandalous Rumor", 3);
			DrawCards(CCPlayer, 3);
			DrawCards(GetOpponent(CCPlayer), 3);
		}
	},

	{
		ID: 2005,
		Type: "Member",
		Name: "Sylph",
		Text: "Opponent loses 7 Fame/turn if their deck is empty. Opponent Draws: Steal 1 Fame.",
		Group: ["Elf"],
		Revealed: true,
		RequiredGuildTier: 5,
		GoldPerTurn: -4,
		FamePerTurn: 3,
		OnOpponentEndTurn: function(CCPlayer) {
			if (CCPlayer.Deck.length < 1) AddFame(CCPlayer, -7);
		},
		OnOpponentDrawCard: function(CCPlayer) {
			StealFame(CCPlayer, 1);
		}
	},

	{
		ID: 2006,
		Type: "Member",
		Name: "Elvish Sorceress",
		Text: "Any Player Draws: +1 Fame. Enters: Players draw 3 cards.",
		Group: ["Elf"],
		Revealed: true,
		RequiredGuildTier: 4,
		FamePerTurn: 2,
		GoldPerTurn: -2,
		OnPlay: function(CCPlayer) {
			DrawCards(CCPlayer, 3);
			DrawCards(GetOpponent(CCPlayer), 3);
		},
		OnOpponentDrawCard: function(CCPlayer) {
			AddFame(CCPlayer, 1);
		},
		OnDrawCard: function(CCPlayer) {
			AddFame(CCPlayer, 1);
		}
	},

	{
		ID: 2007,
		Type: "Member",
		Name: "Elvish Lady",
		Text: "Every 6th Ally: -2 Gold and add an Elvish Archer to your hand.",
		Group: ["Elf", "Retainer"],
		Revealed: true,
		RequiredGuildTier: 4,
		GoldPerTurn: -1,
		FamePerTurn: 2,
		EffectKey: 0,
		OnPlay: function(CCPlayer) {
			this.EffectKey ??= 0;
			for (let i = CCPlayer.Board.length; i > 5; i -= 6) {
				AddToHand(CCPlayer, GetCopyCardByName("Elvish Archer"));
				AddGold(CCPlayer, -2);
				this.EffectKey += 6;
			}
		},
		OnPlayCard: function(CCPlayer) {
			this.EffectKey ??= 0;
			if (CCPlayer.Board.length == this.EffectKey + 6) {
				AddToHand(CCPlayer, GetCopyCardByName("Elvish Archer"));
				AddGold(CCPlayer, -2);
				this.EffectKey += 6;
			}
		},
		OnOpponentPlayCard: function(CCPlayer) {
			this.EffectKey ??= 0;
			if (CCPlayer.Board.length == this.EffectKey + 6) {
				AddToHand(CCPlayer, GetCopyCardByName("Elvish Archer"));
				AddGold(CCPlayer, -2);
				this.EffectKey += 6;
			}
		}
	},

	{
		ID: 2008,
		Type: "Member",
		Name: "Elvish Markswoman",
		Text: "Enters: Add 3 Moonlit Pranks to the opponent's deck.",
		Group: ["Elf"],
		Revealed: true,
		RequiredGuildTier: 3,
		GoldPerTurn: 2,
		OnPlay: function(CCPlayer) {
			AddCardsToDeck(GetOpponent(CCPlayer), "Moonlit Prank", 3);
		}
	},

	{
		ID: 2009,
		Type: "Member",
		Name: "Elvish Fighter",
		Text: "Ally Enters: +1 Fame. Enters: Add 2 Scandalous Rumors to the opponent's deck.",
		Group: ["Elf"],
		Revealed: true,
		RequiredGuildTier: 2,
		GoldPerTurn: 2,
		FamePerTurn: -1,
		OnPlay: function(CCPlayer) {
			AddCardsToDeck(GetOpponent(CCPlayer), "Scandalous Rumor", 2);
		},
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (cardPlayed.Type != "Spell" && !CardHasGroup(cardPlayed, "Liability")) AddFame(CCPlayer, 1);
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Liability")) AddFame(CCPlayer, 1);
		}
	},

	{
		ID: 2010,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Elvish Archer",
		Text: "+1 Fame/turn if there's 16+ allies. +1 Gold/turn if there's an Elvish Lady ally.",
		Group: ["Elf"],
		Revealed: true,
		FamePerTurn: 1,
		OnEndTurn: function(CCPlayer) {
			if (NameIsOnBoard(CCPlayer, "Elvish Lady")) AddGold(CCPlayer,1);
			if (CCPlayer.Board.length > 15) AddFame(CCPlayer,  1);
		}
	},

	{
		ID: 2011,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Elvish Ranger",
		Text: "Enters: Add a Moonlit Prank to the opponent's deck. After 4 turns: Returns to hand and players draw a card.",
		Group: ["Elf"],
		Revealed: true,
		FamePerTurn: 1,
		EffectType: "ToHand",
		Time: 4,
		OnPlay: function(CCPlayer) {
			AddCardsToDeck(GetOpponent(CCPlayer), "Moonlit Prank");
		},
		OnTimeOut: function (CCPlayer) {
			DrawCards(CCPlayer, 1);
			DrawCards(GetOpponent(CCPlayer), 1);
		}
	},

	{
		ID: 2012,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Clumsy Elf Captain",
		Text: "Enters: Add a Moonlit Prank and 2 Scandalous Rumors to the opponent's deck.",
		Group: ["Elf"],
		Revealed: true,
		FamePerTurn: -1,
		GoldPerTurn: 1,
		OnPlay: function(CCPlayer) {
			AddCardsToDeck(GetOpponent(CCPlayer), "Moonlit Prank");
			AddCardsToDeck(GetOpponent(CCPlayer), "Scandalous Rumor", 2);
		}
	},

	{
		ID: 2013,
		Type: "Member",
		Name: "Shyde",
		Text: "Draw Action: Players lose 1 Fame per Monster ally (max -4).",
		Group: ["Monster", "Elf"],
		RequiredGuildTier: 2,
		GoldPerTurn: 2,
		Revealed: true,
		OnDrawAction: function(CCPlayer) {
			const monsterCount = Math.min(GroupInBoardCount(CCPlayer, "Monster"), 4);
			AddFame(CCPlayer, monsterCount * -1);
			AddFame(GetOpponent(CCPlayer), monsterCount * -1);
		}
	},

	{
		ID: 3001,
		Type: "Member",
		Name: "Orcish Slayer",
		Text: "Ally Leaves (once/turn): +Fame and +Gold equal to this card's stats.",
		Group: ["Orc", "Beast", "Squire"],
		RequiredGuildTier: 4,
		GoldPerTurn: 2,
		FamePerTurn: 2,
		EffectKey: 0,
		OnMemberLeave: function(CCPlayer) {
			if (this.EffectKey == 0) {
				AddFame(CCPlayer, this.FamePerTurn ?? 0);
				AddGold(CCPlayer, this.GoldPerTurn ?? 0);
				this.EffectKey++;
			}
		},
		AfterEndTurn: function() {
			this.EffectKey = 0;
		},
		AfterOpponentEndTurn: function() {
			this.EffectKey = 0;
		}
	},

	{
		ID: 3002,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Orc Grunt",
		Text: "+1 Gold/turn if there's a Troll ally. +1 Fame/turn at tier 5+. Enters: +1 Fame and -1 Gold.",
		Group: ["Orc"],
		GoldPerTurn: 1,
		OnPlay: function(CCPlayer) {
			AddGold(CCPlayer, -1);
			AddFame(CCPlayer, 1);
		},
		OnEndTurn: function(CCPlayer) {
			if (CalculateGuildTierForOrcs(CCPlayer) >= 5) AddFame(CCPlayer, 1);
			if (IsGroupOnBoard(CCPlayer, "Troll")) AddGold(CCPlayer, 1);
		}
	},

	{
		ID: 3003,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Orcish Assassin",
		Text: "Enters: -3 Gold and discard your hand. You Draw: +Gold equal to your guild tier.",
		Group: ["Orc","Beast"],
		GoldPerTurn: 1,
		OnPlay: function(CCPlayer) {
			AddGold(CCPlayer, -3);
			DiscardRandomCard(CCPlayer, 100);
		},
		OnDrawCard: function(CCPlayer) {
			AddGold(CCPlayer, CalculateGuildTierForOrcs(CCPlayer));
		}
	},

	{
		ID: 3004,
		Type: "Member",
		Name: "Troll Chieftain",
		Text: "Orcs treat your guild tier as 2 higher. Orc Ally Enters: +1 Fame and draw a card.",
		Group: ["Troll", "Lord"],
		RequiredGuildTier: 5,
		GoldPerTurn: 6,
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Orc") && !CardHasGroup(cardPlayed, "Liability")) {
				AddFame(CCPlayer, 1);
				DrawCards(CCPlayer, 1);
			}
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Orc") && CardHasGroup(cardPlayed, "Liability")) {
				AddFame(CCPlayer, 1);
				DrawCards(CCPlayer, 1);
			}
		}
	},

	{
		ID: 3005,
		Type: "Member",
		Name: "Orcish Sea Raider",
		Text: "Enters: -25 Gold, draw a card, and if there's a Troll ally, +1 action.",
		Group: ["Orc", "Merfolk"],
		RequiredGuildTier: 4,
		FamePerTurn: 6,
		OnPlay: function(CCPlayer) {
			AddGold(CCPlayer, -25);
			DrawCards(CCPlayer, 1);
			if (IsGroupOnBoard(CCPlayer, "Troll")) this.ExtraPlay = 1;
		},
		OnOpponentEndTurn: function(CCPlayer) {
			this.ExtraPlay = 0;
		}
	},

	{
		ID: 3006,
		Type: "Member",
		Name: "Young Grunt",
		Text: "+1 Gold/turn per 2 of your guild tiers. +1 Fame/turn if there's a Troll ally. Enters: -5 Gold.",
		Group: ["Orc"],
		RequiredGuildTier: 2,
		GoldPerTurn: 1,
		OnPlay: function(CCPlayer) {
			AddGold(CCPlayer, -5);
		},
		OnEndTurn: function(CCPlayer) {
			AddGold(CCPlayer, Math.floor(CalculateGuildTierForOrcs(CCPlayer) / 2));
			if (IsGroupOnBoard(CCPlayer, "Troll")) AddFame(CCPlayer, 1);
		}
	},

	{
		ID: 3007,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Protective Troll",
		Text: "Orcs treat your guild tier as 1 higher. You Discard An Orc: Return them to the deck.",
		Group: ["Troll"],
		GoldPerTurn: 1,
		FamePerTurn: -1
	},

	{
		ID: 3008,
		Type: "Member",
		Name: "Orcish Crossbowman",
		Text: "Enters: -13 Gold, then select a rival to remove if there's a higher- or equal-tier Troll ally.",
		Group: ["Orc"],
		Prerequisite: "SelectOpponentMember",
		EffectType: "Removal",
		RequiredGuildTier: 3,
		FamePerTurn: 1,
		OnPlay: function(CCPlayer) {
			if (!CardSelection) return;
			AddGold(CCPlayer, -13);
			const opponent = GetOpponent(CCPlayer);
			RemoveFromBoard(opponent, CardSelection);
		}
	},

	{
		ID: 3009,
		Type: "Member",
		Name: "Orcish Archer",
		Text: "+1 Fame/turn per 2 of your guild tiers. +1 Gold/turn if there's a Troll ally. Enters: -7 Gold and Opponent discards a random card.",
		Group: ["Orc"],
		RequiredGuildTier: 2,
		GoldPerTurn: -1,
		FamePerTurn: 1,
		OnPlay: function(CCPlayer) {
			AddGold(CCPlayer, -7);
			DiscardRandomCard(GetOpponent(CCPlayer), 1);
		},
		OnEndTurn: function(CCPlayer) {
			AddFame(CCPlayer, Math.floor(CalculateGuildTierForOrcs(CCPlayer) / 2));
			if (IsGroupOnBoard(CCPlayer, "Troll")) AddGold(CCPlayer, 1);
		}
	},

	{
		ID: 3010,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Rock-Headed Grunt",
		Text: "<F>Just a rock... in a helmet.",
		Group: ["Orc"]
	},

	{
		ID: 3011,
		Type: "Member",
		Name: "Orcish Warlord",
		Text: "Enters: -15 Gold and reveal your hand.",
		Group: ["Orc", "Squire"],
		RequiredGuildTier: 4,
		GoldPerTurn: 2,
		FamePerTurn: 5,
		OnPlay: function(CCPlayer) {
			AddGold(CCPlayer, -15);
			for (const card of CCPlayer.Hand) {
				card.Revealed = true;
			}
		}
	},

	{
		ID: 3012,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Scrawny Grunt",
		Text: "+1 Fame/turn if there's a Troll ally. Orc Ally Enters: Opponent loses 1 Fame per 2 of your guild tiers. Enters: -1 Gold.",
		Group: ["Orc"],
		GoldPerTurn: 1,
		FamePerTurn: -1,
		OnPlay: function(CCPlayer) {
			AddGold(CCPlayer, -1);
		},
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Orc") && !CardHasGroup(cardPlayed, "Liability")) {
				const famePerOrc = Math.floor(CalculateGuildTierForOrcs(CCPlayer) / 2);
				AddFame(GetOpponent(CCPlayer), -1 * famePerOrc);
			}
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Orc") && CardHasGroup(cardPlayed, "Liability")) {
				const famePerOrc = Math.floor(CalculateGuildTierForOrcs(CCPlayer) / 2);
				AddFame(GetOpponent(CCPlayer), -1 * famePerOrc);
			}
		},
		OnEndTurn: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Troll")) AddFame(CCPlayer, 1);
		}
	},

	{
		ID: 3013,
		Type: "Member",
		Name: "Troll Shaman",
		Text: "Orcs treat your guild tier as 1 higher. +1 Fame/turn if there's a Merfolk ally. Orc Ally Enters: +1 Gold per Orc ally (max +5).",
		Group: ["Troll"],
		RequiredGuildTier: 3,
		GoldPerTurn: 3,
		FamePerTurn: -1,
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Orc") && !CardHasGroup(cardPlayed, "Liability")) {
				const Gold = Math.min(GroupInBoardCount(CCPlayer, "Orc"), 5);
				AddGold(CCPlayer, Gold);
			}
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Orc") && CardHasGroup(cardPlayed, "Liability")) {
				const Gold = Math.min(GroupInBoardCount(CCPlayer, "Orc"), 5);
				AddGold(CCPlayer, Gold);
			}
		},
		OnEndTurn: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Merfolk")) AddFame(CCPlayer, 1);
		}
	},

	{
		ID: 3014,
		Type: "Member",
		Name: "Gentle Troll",
		Text: "Orcs treat your guild tier as 1 higher. +1 Gold/turn if there's a Merfolk ally. +2 Fame/turn if there's 6+ Orc allies.",
		Group: ["Troll"],
		RequiredGuildTier: 4,
		GoldPerTurn: 1,
		FamePerTurn: 2,
		OnEndTurn: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Merfolk")) AddGold(CCPlayer, 1);
			if (GroupInBoardCount(CCPlayer, "Orc") > 5) AddFame(CCPlayer, 2);
		}
	},

	{
		ID: 3015,
		Type: "Member",
		Name: "Orcish Slurbow",
		Text: "+Fame/turn equal to guild tier. Enters: -10 Gold.",
		Group: ["Orc"],
		RequiredGuildTier: 3,
		GoldPerTurn: -1,
		FamePerTurn: -1,
		OnPlay: function(CCPlayer) {
			AddGold(CCPlayer, -10);
		},
		OnEndTurn: function(CCPlayer) {
			AddFame(CCPlayer, CalculateGuildTierForOrcs(CCPlayer));
		}
	},

	{
		ID: 4000,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Restless Ghost",
		Group: ["Undead"],
		GoldPerTurn: 1
	},

	{
		ID: 4001,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Living Shadow",
		Text: "You Play An Undead Spell or Hex: +1 Fame.",
		Group: ["Undead"],
		GoldPerTurn: 1,
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if ((cardPlayed.Type == "Spell" && CardHasGroup(cardPlayed, "Undead")) || CardHasGroup(cardPlayed, "Hex")) {
				AddFame(CCPlayer, 1);
				MessageAdd("Living Shadow: +1 Fame.");
			}
		}
	},

	{
		ID: 4003,
		Type: "Member",
		Name: "Ancient Lich",
		Text: "You Play An Undead Card: Play a random Hex from your deck.",
		Group: ["Undead", "Lich"],
		RequiredGuildTier: 4,
		FamePerTurn: 4,
		GoldPerTurn: -5,
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Undead") && !CardHasGroup(cardPlayed, "Liability")) SummonGroupCardFromDeck(CCPlayer, ["Hex"], 1, undefined);
		},
		OnOpponentPlayCard: function(CCPlayer, cardPlayed) {
			if (CardHasGroup(cardPlayed, "Undead") && cardPlayed.Type != "Spell" && CardHasGroup(cardPlayed, "Liability")) SummonGroupCardFromDeck(CCPlayer, ["Hex"], 1, undefined);
		}
	},

	{
		ID: 4004,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Skeleton Archer",
		Text: "Enters: Play a random Hex spell from your deck.",
		Group: ["Undead"],
		GoldPerTurn: 1,
		OnPlay: function(CCPlayer) {
			SummonGroupCardFromDeck(CCPlayer, ["Hex"], 1, undefined, "Spell");
		}
	},

	{
		ID: 4005,
		Name: "Grave Bargain",
		Text: "Played: Select an ally to remove to play a random Hex from your deck.",
		Type: "Spell",
		Group: ["Undead", "Bargain"],
		RequiredGuildTier: 2,
		Prerequisite: "SelectOwnMember",
		EffectType: "Removal",
		OnPlay: function(CCPlayer) {
			if (CardSelection == null) return;
			RemoveFromBoard(CCPlayer, CardSelection);
			SummonGroupCardFromDeck(CCPlayer, ["Hex"], 1);
		}
	},

	{
		ID: 4006,
		Name: "Grasp of the Grave",
		Text: "Played: Select a rival to return to the deck, then opponent draws a card unless there's a Lich ally.",
		Type: "Spell",
		Group: ["Undead"],
		RequiredGuildTier: 3,
		Prerequisite: "SelectOpponentMember",
		EffectType: "Removal",
		OnPlay: function(CCPlayer) {
			if (CardSelection == null) return;

			const opponent = GetOpponent(CCPlayer);
			RemoveFromBoard(opponent, CardSelection, true);
			opponent.Deck.push(GetCopyCardByName(CardSelection.Name));
			opponent.Deck = Shuffle(opponent.Deck);

			if (!IsGroupOnBoard(CCPlayer, "Lich")) DrawCards(opponent, 1);
		}
	},

	{
		ID: 4007,
		Name: "Dark Tutelage",
		Text: "Lasts 4 turns. Turn Start: Play a random Hex from your deck if there's a Lich ally.",
		Type: "Spell",
		Group: ["Undead", "TimedSpell"],
		RequiredGuildTier: 3,
		Time: 4,
		OnStartTurn: function(CCPlayer) {
			if (IsGroupOnBoard(CCPlayer, "Lich")) {
				SummonGroupCardFromDeck(CCPlayer, ["Hex"], 1, undefined);
			}
		}
	},

	{
		ID: 4008,
		Name: "Hexstorm",
		Text: "Played: Play all Hexes from your hand, deck, and streets, then return all Hexes from your streets to the deck.",
		Type: "Spell",
		Group: ["Undead"],
		RequiredGuildTier: 4,
		OnPlay: function(CCPlayer) {
			let hexesInHand = CCPlayer.Hand.filter(card => CardHasGroup(card, "Hex") && CanSummonCard(CCPlayer, card));
			let hexesInDeck = CCPlayer.Deck.filter(card => CardHasGroup(card, "Hex") && CanSummonCard(CCPlayer, card));
			let hexesInDiscard = CCPlayer.DiscardPile.filter(card => CardHasGroup(card, "Hex") && CanSummonCard(CCPlayer, card));

			CCPlayer.Hand = CCPlayer.Hand.filter(card => !(CardHasGroup(card, "Hex") && CanSummonCard(CCPlayer, card)));
			CCPlayer.Deck = CCPlayer.Deck.filter(card => !(CardHasGroup(card, "Hex") && CanSummonCard(CCPlayer, card)));
			CCPlayer.DiscardPile = CCPlayer.DiscardPile.filter(card => !(CardHasGroup(card, "Hex") && CanSummonCard(CCPlayer, card)));

			for (const card of hexesInHand) {
				SummonCard(CCPlayer, card);
			}
			for (const card of hexesInDeck) {
				SummonCard(CCPlayer, card);
			}
			for (const card of hexesInDiscard) {
				SummonCard(CCPlayer, card);
			}
			const hexesToReturn = CCPlayer.DiscardPile.filter(card => CardHasGroup(card, "Hex"));
			for (const card of hexesToReturn) {
				CCPlayer.Deck.push(card);
				const indexToRemove = CCPlayer.DiscardPile.findIndex(c => c.ID === card.ID);
				CCPlayer.DiscardPile.splice(indexToRemove, 1);
			}
			CCPlayer.Deck = Shuffle(CCPlayer.Deck);
		}
	},

	{
		ID: 4009,
		Name: "Rise Again",
		Text: "Played: +1 action, Select an Undead card from your streets to return to your hand.",
		Type: "Spell",
		Group: ["Undead"],
		Prerequisite: "SearchACard",
		RequiredGuildTier: 4,
		ExtraPlay: 1,
		Time: 0,
		OnPlay: function(CCPlayer) {
			if (!CardSelection) {
				CreatePopup("SEARCH", { CardsPool: CCPlayer.DiscardPile.filter(value => (CardHasGroup(value, "Undead") && CanSummonCard(CCPlayer, value))) });
				return;
			} else {
				const selection = CardSelection;
				CCPlayer.DiscardPile.splice(CCPlayer.DiscardPile.findIndex(value => value.ID === selection.ID), 1);
				AddToHand(CCPlayer, GetCopyCardByName(CardSelection.Name));
			}
		},
		CanPlay: function(CCPlayer) {
			if (CCPlayer.DiscardPile.filter(value => (CardHasGroup(value, "Undead") && (value.Name === this.Name || CanSummonCard(CCPlayer, value)))).length < 1) return false;
			return true;
		}
	},

	{
		ID: 4010,
		Type: "Member",
		Name: "Death Knight",
		Text: "Enters: Opponent can't gain Fame/turn next turn.",
		Group: ["Undead"],
		RequiredGuildTier: 4,
		FamePerTurn: 4,
		GoldPerTurn: -4,
		EffectKey: 0,
		OnPlay: function() {
			this.EffectKey = 1;
		},
		AfterOpponentEndTurn: function(CCPlayer) {
			if (this.EffectKey !== 1) return;
			this.EffectKey = 0;
			const opponent = GetOpponent(CCPlayer);
			const gained = opponent.LastFamePerTurn ?? 0;
			if (gained > 0) {
				AddFame(opponent, -gained);
				opponent.LastFamePerTurn = 0;
				MessageAdd("Death Knight: the opponent can't gain Fame/turn next turn.");
			}
		}
	},

	{
		ID: 5000,
		Type: "Member",
		Name: "Goblin Pillager",
		Text: "+1 Gold/turn per member in your streets (max +5). Enters: +Gold equal to the tier of a random member in your deck, then discard it.",
		Group: ["Goblin"],
		GoldPerTurn: 1,
		FamePerTurn: -1,
		RequiredGuildTier: 2,
		OnEndTurn: function(CCPlayer) {
			const membersInStreets = CCPlayer.DiscardPile.filter(card => card.Type != "Spell");
			const effectGold = Math.min(membersInStreets.length, 5);
			AddGold(CCPlayer, effectGold);
		},
		OnPlay: function(CCPlayer) {
			const membersInDeck =  CCPlayer.Deck.filter(card => card.Type != "Spell");
			if (membersInDeck.length > 0) {
				const card = membersInDeck[Math.floor(Math.random() * membersInDeck.length)];
				AddGold(CCPlayer, (card.RequiredGuildTier ?? 1));
				DiscardCard(CCPlayer, CCPlayer.Deck.findIndex(c => c.ID === card.ID), "Deck");
			}
		}
	},

	{
		ID: 5001,
		Type: "Member",
		Name: "Goblin Rouser",
		Text: "Turn End: If you have 8+ Gold, -8 Gold, +3 Fame and draw a card.",
		Group: ["Goblin"],
		GoldPerTurn: 3,
		FamePerTurn: -1,
		RequiredGuildTier: 4,
		OnEndTurn: function(CCPlayer) {
			if (CCPlayer.Gold > 7) {
				AddGold(CCPlayer, -8);
				AddFame(CCPlayer, 3);
				DrawCards(CCPlayer, 1);
			}
		}
	},

	{
		ID: 5002,
		Type: "Member",
		Name: "Goblin Whelp",
		Text: "Enters: Steal 4 Gold unless you have a Dwarf ally. Steal 4 Fame unless the opponent has a Dwarf.",
		Group: ["Goblin", "Whelp"],
		GoldPerTurn: 3,
		FamePerTurn: -1,
		RequiredGuildTier: 3,
		OnPlay: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			if (!IsGroupOnBoard(CCPlayer, "Dwarf")) StealGold(CCPlayer, 4);
			if (!IsGroupOnBoard(opponent, "Dwarf")) StealFame(CCPlayer, 4);
		}
	},

	{
		ID: 5003,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Sticky-Fingered Goblin",
		Text: "Enters: Steal 2 Fame. You Steal: Also steal 1 Gold and 1 Fame.",
		Group: ["Goblin"],
		GoldPerTurn: 1,
		FamePerTurn: -1,
		OnPlay: function(CCPlayer) {
			this.IsStealing = true;
			StealFame(CCPlayer, 2);
			this.IsStealing = false;
		},
		OnSteal: function(CCPlayer) {
			if (CCPlayer.Board.some(card => card.IsStealing)) return;
			this.IsStealing = true;
			StealGold(CCPlayer, 1);
			StealFame(CCPlayer, 1);
			this.IsStealing = false;
		}
	},

	{
		ID: 5004,
		Type: "Member",
		Name: "Goblin Swindler",
		Text: "Draw Action: Steal 1 Fame unless the opponent has a Dwarf.",
		Group: ["Goblin"],
		GoldPerTurn: 2,
		FamePerTurn: -1,
		RequiredGuildTier: 2,
		OnDrawAction: function(CCPlayer) {
			if (!IsGroupOnBoard(GetOpponent(CCPlayer), "Dwarf")) StealFame(CCPlayer, 1);
		}
	},

	{
		ID: 5005,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Dwarvish Tax Collector",
		Text: "Enters: Select a rival, their Gold/turn becomes 1.",
		Group: ["Dwarf"],
		GoldPerTurn: 1,
		Prerequisite: "SelectOpponentMember",
		OnPlay: function(CCPlayer) {
			if (CardSelection == null || typeof CardSelection.ArrayIndex !== "number") return;
			GetOpponent(CCPlayer).Board[CardSelection.ArrayIndex].GoldPerTurn = 1;
		}
	},

	{
		ID: 5006,
		Type: "Member",
		Name: "Dwarvish Guard",
		Text: "Enters: Players shuffle 3 random cards from their streets into their deck.",
		Group: ["Dwarf"],
		RequiredGuildTier: 2,
		GoldPerTurn: 1,
		FamePerTurn: 1,
		OnPlay: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			let cardsToReturn = 3;
			while (cardsToReturn > 0) {
				if (CCPlayer.DiscardPile.length > 0) {
					const randomCard = Math.floor(Math.random() * CCPlayer.DiscardPile.length);
					CCPlayer.Deck.push(CCPlayer.DiscardPile[randomCard]);
					CCPlayer.DiscardPile.splice(randomCard, 1);
				}
				if (opponent.DiscardPile.length > 0) {
					const randomCard = Math.floor(Math.random() * opponent.DiscardPile.length);
					opponent.Deck.push(opponent.DiscardPile[randomCard]);
					opponent.DiscardPile.splice(randomCard, 1);
				}
				cardsToReturn--;
			}
			CCPlayer.Deck = Shuffle(CCPlayer.Deck);
			opponent.Deck = Shuffle(opponent.Deck);
		}
	},

	{
		ID: 5007,
		Type: "Member",
		Name: "Dwarvish Ulfserker",
		Text: "Enters: Players shuffle 3 random cards from their streets into their deck.",
		Group: ["Dwarf"],
		RequiredGuildTier: 2,
		GoldPerTurn: 1,
		FamePerTurn: 1,
		OnPlay: function(CCPlayer) {
			const opponent = GetOpponent(CCPlayer);
			let cardsToReturn = 3;
			while (cardsToReturn > 0) {
				if (CCPlayer.DiscardPile.length > 0) {
					const randomCard = Math.floor(Math.random() * CCPlayer.DiscardPile.length);
					CCPlayer.Deck.push(CCPlayer.DiscardPile[randomCard]);
					CCPlayer.DiscardPile.splice(randomCard, 1);
				}
				if (opponent.DiscardPile.length > 0) {
					const randomCard = Math.floor(Math.random() * opponent.DiscardPile.length);
					opponent.Deck.push(opponent.DiscardPile[randomCard]);
					opponent.DiscardPile.splice(randomCard, 1);
				}
				cardsToReturn--;
			}
			CCPlayer.Deck = Shuffle(CCPlayer.Deck);
			opponent.Deck = Shuffle(opponent.Deck);
		}
	},

	{
		ID: 5008,
		Type: "Member",
		Name: "Goblin Impaler",
		Text: "You Steal: +1 Fame or Gold at random per Goblin in your streets (max 4, up to 2 of each).",
		Group: ["Goblin"],
		GoldPerTurn: 1,
		FamePerTurn: -1,
		RequiredGuildTier: 2,
		OnSteal: function(CCPlayer) {
			let statsToGain = Math.min(GroupInDiscardPileCount(CCPlayer, "Goblin"), 4);
			let fameGained = 0;
			let goldGained = 0;
			while (statsToGain > 0) {
				if ((Math.floor(Math.random() * 2) == 1 && fameGained < 2) || goldGained == 2) {
					AddFame(CCPlayer, 1);
					fameGained++;
				} else {
					AddGold(CCPlayer, 1);
					goldGained++;
				}
				statsToGain--;
			}
		}
	},

	{
		ID: 5009,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Goblin Wolf Rider",
		Text: "Needs 3+ allies to play. +1 Fame/turn per 2 allies (max +8). Enters: Select an ally, it and the allies next to it become 0/-2.",
		Group: ["Goblin"],
		Prerequisite: "SelectOwnMember",
		OnPlay: function(CCPlayer) {
			if (!CardSelection || CardSelection.ArrayIndex == null) return;
			const indexToChange = CardSelection.ArrayIndex;
			CCPlayer.Board[indexToChange].FamePerTurn = 0;
			CCPlayer.Board[indexToChange].GoldPerTurn = -2;
			if (indexToChange == 0) {
				CCPlayer.Board[CCPlayer.Board.length - 2].FamePerTurn = 0;
				CCPlayer.Board[CCPlayer.Board.length - 2].GoldPerTurn = -2;
			} else {
				CCPlayer.Board[indexToChange - 1].FamePerTurn = 0;
				CCPlayer.Board[indexToChange - 1].GoldPerTurn = -2;
			}
			if (indexToChange == CCPlayer.Board.length -2) {
				CCPlayer.Board[0].FamePerTurn = 0;
				CCPlayer.Board[0].GoldPerTurn = -2;
			} else {
				CCPlayer.Board[indexToChange + 1].FamePerTurn = 0;
				CCPlayer.Board[indexToChange + 1].GoldPerTurn = -2;
			}
		},
		OnEndTurn: function(CCPlayer) {
			AddFame(CCPlayer, Math.min(Math.floor(CCPlayer.Board.length / 2), 8));
		},
		CanPlay: function(CCPlayer) {
			if (CCPlayer.Board.length > 2) return true;
			else return false;
		}
	},

	{
		ID: 5010,
		Type: "Member",
		Name: "Goblin Direwolver",
		Text: "You win once there's 9+ Lucky Piglet allies.",
		Group: ["Beast", "Goblin"],
		RequiredGuildTier: 5,
		GoldPerTurn: 9,
		OnPlay: function(CCPlayer) {
			if (NameCountOnBoard(CCPlayer, "Lucky Piglet") > 8) CCPlayer.Fame = 100;
		},
		OnPlayCard: function(CCPlayer) {
			if (NameCountOnBoard(CCPlayer, "Lucky Piglet") > 8) CCPlayer.Fame = 100;
		}
	},

	{
		ID: 5011,
		Type: "Member",
		Name: "Dwarvish Inspector",
		Text: "While your guild tier is equal or lower, upgrades cost both players 10 more Gold.",
		Group: ["Dwarf"],
		GoldPerTurn: 1,
		RequiredGuildTier: 2,
	},

	{
		ID: 5012,
		Type: "Member",
		Name: "Gryphon Rider",
		Text: "<F>My gryphon does most of the arresting.",
		Group: ["Beast", "Dwarf"],
		RequiredGuildTier: 3,
		GoldPerTurn: 4
	},

	{
		ID: 5013,
		Type: "Member",
		Name: "Sewer Rat",
		Text: "Turn End: Leaves if your streets have 7+ members, then opponent loses 25 Fame.",
		Group: ["Beast", "Goblin"],
		RequiredGuildTier: 2,
		GoldPerTurn: 2,
		FamePerTurn: -1,
		OnEndTurn: function(CCPlayer) {
			if (CCPlayer.DiscardPile.filter(card => card.Type !== "Spell").length > 6) {
				RemoveFromBoard(CCPlayer, this);
				AddFame(GetOpponent(CCPlayer), -25);
			}
		}
	},

	{
		ID: 6000,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Mudcrawler",
		Text: "Draw Action: +1/+0 (max 3 Fame). You Play A Card: Set this card's Fame to 0.",
		Group: ["Monster"],
		OnDrawAction: function() {
			if ((this.FamePerTurn ?? 0) < 3) this.FamePerTurn = (this.FamePerTurn ?? 0) + 1;
		},
		OnPlayCard: function() {
			if ((this.FamePerTurn ?? 0) > 0) this.FamePerTurn = 0;
		}
	},

	{
		ID: 6001,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Scarab",
		Text: "+1 Fame/turn if there's a Wyvern ally. Draw Action: +0/+1 (max 3 Gold). You Play A Card: Set this card's Gold to 0.",
		Group: ["Monster"],
		OnDrawAction: function() {
			if ((this.GoldPerTurn ?? 0) < 3) this.GoldPerTurn = (this.GoldPerTurn ?? 0) + 1;
		},
		OnPlayCard: function() {
			if ((this.GoldPerTurn ?? 0) > 0) this.GoldPerTurn = 0;
		},
		OnEndTurn: function(CCPlayer) {
			if (NameIsOnBoard(CCPlayer, "Wyvern")) AddFame(CCPlayer, 1);
		}
	},

	{
		ID: 6002,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Jinn",
		Text: "Enters: Select an ally, then gain their types.",
		Group: ["Monster"],
		FamePerTurn: 1,
		Prerequisite: "SelectOwnMember",
		OnPlay: function(CCPlayer) {
			if (!CardSelection) return;
			if (CardHasGroup(CardSelection, "Monster")) {
				CCPlayer.Board[CCPlayer.Board.length -1].Group = CardSelection.Group;
			} else if (CardSelection.Group) {
				CCPlayer.Board[CCPlayer.Board.length -1].Group = this.Group?.concat(CardSelection.Group);
			}
		}
	},

	{
		ID: 6003,
		Type: "Member",
		RequiredGuildTier: 1,
		Name: "Giant Mudcrawler",
		Text: "Draw Action: +1 Fame and Gold.",
		Group: ["Monster"],
		OnDrawAction: function(CCPlayer) {
			AddFame(CCPlayer, 1);
			AddGold(CCPlayer, 1);
		}
	},

	{
		ID: 6004,
		Type: "Member",
		Name: "Giant Spider",
		Text: "<F>Eight legs, no thoughts, one very big web.",
		Group: ["Monster"],
		RequiredGuildTier: 3,
		FamePerTurn: 2,
		GoldPerTurn: 1,
	},

	{
		ID: 6005,
		Type: "Member",
		Name: "Deep Tentacle",
		Text: "You Play A Non-Monster Non-Knight Member: Leaves.",
		Group: ["Monster", "Peasant"],
		RequiredGuildTier: 3,
		FamePerTurn: 2,
		GoldPerTurn: 6,
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (!CardHasGroup(cardPlayed, "Monster") && !CardHasGroup(cardPlayed, "Knight") && cardPlayed.Type !== "Spell") RemoveFromBoard(CCPlayer, this);
		}
	},

	{
		ID: 6006,
		Type: "Member",
		Name: "Wyvern",
		Text: "Draw Action: +1/-1 (max 6/-4). You Play A Non-Monster Member: Negate this card.",
		Group: ["Monster"],
		RequiredGuildTier: 3,
		FamePerTurn: 2,
		GoldPerTurn: -1,
		OnDrawAction: function() {
			if ((this.FamePerTurn ?? 0) < 6) this.FamePerTurn = (this.FamePerTurn ?? 0) + 1;
			if ((this.GoldPerTurn ?? 0) > -4) this.GoldPerTurn = (this.GoldPerTurn ?? 0) - 1;
		},
		OnPlayCard: function(CCPlayer, cardPlayed) {
			if (!CardHasGroup(cardPlayed, "Monster") && cardPlayed.Type !== "Spell") {
				NegateCard(CCPlayer, this);
				this.Negating = this.UniqueID;
			}
		}
	},

	{
		ID: 6007,
		Type: "Member",
		Name: "Naiad",
		Text: "Enters: Select a card in hand to discard to summon a Giant Mudcrawler.",
		Group: ["Monster", "Healer"],
		RequiredGuildTier: 3,
		FamePerTurn: 1,
		GoldPerTurn: 2,
		Prerequisite: "SelectCardInHand",
		OnPlay: function (CCPlayer) {
			if (!CardSelection) return;
			const selection = CardSelection;
			const index = CCPlayer.Hand.findIndex(c => c.UniqueID === selection.UniqueID);
			DiscardCard(CCPlayer, index);
			const copy = GetCopyCardByName("Giant Mudcrawler");
			if (CanSummonCard(CCPlayer, copy)) {
				SummonCard(CCPlayer, copy);
			}
		}
	},

	{
		ID: 6008,
		Type: "Member",
		Name: "Kraken",
		Group: ["Monster"],
		RequiredGuildTier: 4,
		FamePerTurn: 4,
		GoldPerTurn: 1
	},

	{
		ID: 6009,
		Type: "Member",
		Name: "Sea Serpent",
		Text: "Draw Action: +2/+2 (max 13/13), and opponent loses 1 Fame and Gold.",
		Group: ["Monster"],
		RequiredGuildTier: 5,
		FamePerTurn: 3,
		GoldPerTurn: 3,
		OnDrawAction: function(CCPlayer) {
			if((this.FamePerTurn ?? 0) < 13) this.FamePerTurn = Math.min((this.FamePerTurn ?? 0) + 2, 13);
			if((this.GoldPerTurn ?? 0) < 13) this.GoldPerTurn = Math.min((this.GoldPerTurn ?? 0) + 2, 13);
			AddFame(GetOpponent(CCPlayer), -1);
			AddGold(GetOpponent(CCPlayer), -1);
		}
	},

	{
		ID: 6010,
		Type: "Member",
		Name: "Fire Dragon",
		Text: "Draw Action: +3/-2 (max 18/-10), and opponent loses 2 Fame.",
		Group: ["Monster"],
		RequiredGuildTier: 5,
		FamePerTurn: 4,
		GoldPerTurn: -2,
		OnDrawAction: function(CCPlayer) {
			if((this.FamePerTurn ?? 0) < 18) this.FamePerTurn = Math.min((this.FamePerTurn ?? 0) + 3, 18);
			if((this.GoldPerTurn ?? 0) > -10) this.GoldPerTurn = Math.max((this.GoldPerTurn ?? 0) - 2, -10);
			AddFame(GetOpponent(CCPlayer), -2);
		}
	},
];

/** Draws cards from the deck. @param {Player} CPlayer @param {number} Amount */
function DrawCards(CPlayer, Amount) {
    while (Amount > 0) {
        const drawnCard = CPlayer.Deck.shift();
        if (!drawnCard) break;
        AddToHand(CPlayer, drawnCard);
        Amount--;
        if (drawnCard.WhenDrawn && !drawnCard.Negated) drawnCard.WhenDrawn(CPlayer);
        for (const card of [...CPlayer.Board]) if (card.OnDrawCard && !card.Negated) card.OnDrawCard(CPlayer);
        for (const card of [...GetOpponent(CPlayer).Board]) if (card.OnOpponentDrawCard && !card.Negated) card.OnOpponentDrawCard(GetOpponent(CPlayer));
    }
}

/** @param {Player} CPlayer @param {number} Amount */
function AddFame(CPlayer, Amount) {
    CPlayer.Fame += Amount;
}

/** @param {Player} CPlayer @param {number} Amount */
function AddGold(CPlayer, Amount) {
    CPlayer.Gold += Amount;
}

/** Takes Gold from the opponent, up to what they have. @param {Player} CPlayer @param {number} Amount */
function StealGold(CPlayer, Amount) {
    const Opponent = GetOpponent(CPlayer);
    const StolenAmount = Math.min(Amount, Opponent.Gold);
    if (StolenAmount <= 0) return;
    Opponent.Gold -= StolenAmount;
    CPlayer.Gold += StolenAmount;
    for (const card of [...CPlayer.Board]) if (card.OnSteal && !card.Negated) card.OnSteal(CPlayer);
}

/** Takes Fame from the opponent, up to what they have. @param {Player} CPlayer @param {number} Amount */
function StealFame(CPlayer, Amount) {
    const Opponent = GetOpponent(CPlayer);
    const StolenAmount = Math.min(Amount, Opponent.Fame);
    if (StolenAmount <= 0) return;
    Opponent.Fame -= StolenAmount;
    CPlayer.Fame += StolenAmount;
    for (const card of [...CPlayer.Board]) if (card.OnSteal && !card.Negated) card.OnSteal(CPlayer);
}

/** @param {Player} CPlayer @returns {Player} */
function GetOpponent(CPlayer) {
    if (Players[0] === CPlayer) return Players[1];
    return Players[0];
}

/** Starts a game against the NPC. @param {string} DeckName */
function CreateGame(DeckName) {
    Players = [];
	AddPlayer("Player", DeckName);
	AddPlayer("NPC", "NPCDeck");
    CurrentPlayer = Players[Math.floor(Math.random() * Players.length)];
    GameOver = false;
    TurnCardPlayed = 0;
    ClearSelection();
    DrawCards(CurrentPlayer, 5);
    DrawCards(GetOpponent(CurrentPlayer), 6);
	Players.forEach(player => player.Hand.push(GetCopyCardByName("Small Tribute")));
    StartTurn(CurrentPlayer);
}

/** Ends the game if CPlayer has 100 Fame. @param {Player} CPlayer */
function CheckWinCondition(CPlayer) {
    if (CPlayer.Fame >= 100) {
        GameOver = true;
        CreatePopup("TEXT", { Text: `${CPlayer.Name} has reached 100 Fame and wins the game!` });
        return true;
    }
    return false;
}

/** @param {Card} Card @param {CardGroup} Group */
function CardHasGroup(Card, Group) {
    return Card.Group && Card.Group.includes(Group);
}

/** @param {Player} CPlayer @param {string} Name */
function NameIsOnBoard(CPlayer, Name) {
    return CPlayer.Board.some(card => card.Name === Name);
}

/** @param {Player} CPlayer @param {string} Name */
function NameCountOnBoard(CPlayer, Name) {
    return CPlayer.Board.filter(card => card.Name === Name).length;
}

/** @param {Player} CPlayer @param {CardGroup} GroupName */
function IsGroupOnBoard(CPlayer, GroupName) {
    return CPlayer.Board.some(card => CardHasGroup(card, GroupName));
}

/** @param {Player} CPlayer @param {CardGroup} GroupName */
function GroupInBoardCount(CPlayer, GroupName) {
	return CPlayer.Board?.reduce((acc, card) => CardHasGroup(card, GroupName) ? acc + 1 : acc, 0);
}

/** False if a card on the table forbids playing Card. @param {Player} CPlayer @param {Card} Card */
function CanPlayEffectsLimitation(CPlayer, Card) {
	const opponent = GetOpponent(CPlayer);
	const edens = opponent.Board.filter(card => card.Name === "Seal Weaver" && !card.Negated);
	for (const eden of edens) {
		if ((Card.RequiredGuildTier ?? 1) == eden.EffectKey) return false;
	}
	if (Card.Name === "Orcish Crossbowman") {
		const trollsPresent = CPlayer.Board.filter(value => CardHasGroup(value, "Troll"));
		const highestTierTroll = trollsPresent.reduce((max, card) => Math.max(max, card.RequiredGuildTier ?? 1), 0);
		const lowestTierMember = opponent.Board.reduce((min, card) => Math.min(min, card.RequiredGuildTier ?? 1), 5);
		if (highestTierTroll < lowestTierMember) return false;
	}
	if (Card.Type === "Spell" && SpellsRestrained(CPlayer)) return false;
	if (SpellNameIsInSpells(CPlayer, "Forced March") && (!CardHasGroup(Card, "Orc") && !CardHasGroup(Card, "Elf"))) return false;
	return true;
}

/** @param {Player} CPlayer @param {string} Name */
function SpellNameIsInSpells(CPlayer, Name) {
	return CPlayer.Spells.some(card => card.Name === Name);
}

/** True while Arcane Lockdown is active. @param {Player} CPlayer */
function SpellsRestrained(CPlayer) {
	return SpellNameIsInSpells(CPlayer, "Arcane Lockdown") || SpellNameIsInSpells(GetOpponent(CPlayer), "Arcane Lockdown");
}

/** Gives actions now and remembers them on Card. @param {Player} CPlayer @param {Card} Card @param {number} Amount */
function GiveExtraPlay(CPlayer, Card, Amount) {
	Card.ExtraPlay = (Card.ExtraPlay ?? 0) + Amount;
	CPlayer.Actions += Amount;
}

/** Takes back the actions Card gave. @param {Player} CPlayer @param {Card} Card */
function RemoveExtraPlay(CPlayer, Card) {
	if (Card.ExtraPlay && !Card.Negated) CPlayer.Actions -= Card.ExtraPlay;
}

/** Gives back Card's actions after a negation ends. @param {Player} CPlayer @param {Card} Card */
function RegainExtraPlay(CPlayer, Card) {
	if (Card.ExtraPlay && !Card.Negated) CPlayer.Actions += Card.ExtraPlay;
}

/** @param {Player} CPlayer @param {Card} Card */
function NegateCard(CPlayer, Card) {
	if (!Card || Card.Negated) return;
	RemoveExtraPlay(CPlayer, Card);
	Card.Negated = true;
}

/** Checks the member and Liability limits of the board Card goes to. @param {Player} CPlayer @param {Card} Card */
function HasRoomOnBoard(CPlayer, Card) {
	if (Card.Type !== "Member") return true;
	const Target = FindTarget(CPlayer, Card);
	if (Target.Board.length >= BoardLimit[Target.GuildTier - 1]) return false;
	if (CardHasGroup(Card, "Liability") && GroupInBoardCount(Target, "Liability") >= LiabilityLimit[Target.GuildTier - 1]) return false;
	return true;
}

/** @param {Player} CPlayer @param {CardGroup} GroupName */
function GroupInHandCount(CPlayer, GroupName) {
	return CPlayer.Hand?.reduce((acc, card) => CardHasGroup(card, GroupName) ? acc + 1 : acc, 0);
}

/** @param {Player} CPlayer @param {CardGroup} GroupName */
function GroupInDiscardPileCount(CPlayer, GroupName) {
	return CPlayer.DiscardPile?.reduce((acc, card) => CardHasGroup(card, GroupName) ? acc + 1 : acc, 0);
}

/** Gold needed for CPlayer's next upgrade. @param {Player} CPlayer */
function CalculateGuildTierCost(CPlayer) {
	const opponent = GetOpponent(CPlayer);
	let cost = NameIsOnBoard(CPlayer, "Skilled Initiate") ? TierCost[CPlayer.GuildTier - 1] - 10 : TierCost[CPlayer.GuildTier - 1];
	if (CPlayer.GuildTier <= opponent.GuildTier) {
		cost = cost + (NameIsOnBoard(CPlayer, "Dwarvish Inspector") ? 10 : 0);
	}
	if (opponent.GuildTier <= CPlayer.GuildTier) {
		cost = cost + (NameIsOnBoard(opponent, "Dwarvish Inspector") ? 10 : 0);
	}
	return cost;
}

/** Ends an active spell. @param {Player} CPlayer @param {Card} Card */
function RemoveFromSpells(CPlayer, Card) {
	const indexToRemove = CPlayer.Spells.indexOf(Card);
	if (indexToRemove !== -1) {
		if (Card.OnLeave != null && !Card.Negated) {
			Card.OnLeave(CPlayer);
		}
		RemoveExtraPlay(CPlayer, Card);
		CPlayer.DiscardPile.push(GetCopyCardByName(Card.Name));
		CPlayer.Spells.splice(indexToRemove, 1);
		MessageAdd(`${Card.Name} ended.`);
	}
}

/** @param {Player} CPlayer @param {string} Name */
function RemoveFromSpellsByName(CPlayer, Name) {
	const spell = CPlayer.Spells.find(card => card.Name === Name);
	if (spell) RemoveFromSpells(CPlayer, spell);
}

/** @param {Player} CPlayer @param {number} Amount */
function DiscardRandomCard(CPlayer, Amount) {
	while (Amount > 0 && CPlayer.Hand.length > 0) {
		const randomIndex = Math.floor(Math.random() * CPlayer.Hand.length);
        DiscardCard(CPlayer, randomIndex);
        Amount--;
	}
}

/** Moves a card to the streets. Returns false if it went elsewhere. @param {Player} CCPlayer @param {number} Pos @param {"Hand" | "Deck"} DiscardFrom */
function DiscardCard(CCPlayer, Pos, DiscardFrom = "Hand") {
	const Pile = DiscardFrom === "Hand" ? CCPlayer.Hand : CCPlayer.Deck;
	const DiscardedCard = Pile.splice(Pos, 1)[0];
	if (DiscardFrom === "Hand" && CardHasGroup(DiscardedCard, "Orc") && NameIsOnBoard(CCPlayer, "Protective Troll")) {
		CCPlayer.Deck.push(DiscardedCard);
		CCPlayer.Deck = Shuffle(CCPlayer.Deck);
		return false;
	}
	CCPlayer.DiscardPile.push(DiscardedCard);
	for (const Card of CCPlayer.Board.slice()) {
		if (!Card.Negated && Card.OnDiscardCard) Card.OnDiscardCard(CCPlayer, DiscardedCard);
	}
	return true;
}

/** Summons random cards of the groups from a pile. @param {Player} CPlayer @param {CardGroup[]} Groups @param {number} Amount @param {number} Tier @param {CardType} Type @param {"Deck" | "Discard"} Source */
function SummonGroupCardFromDeck(CPlayer, Groups, Amount, Tier = -1, Type = "Member", Source = "Deck") {
	const pile = (Source === "Discard") ? CPlayer.DiscardPile : CPlayer.Deck;
	let options = pile.filter(card => Groups.some(group => CardHasGroup(card, group)) && card.Type === Type && CanSummonCard(CPlayer, card));
	if (Tier !== -1) options = options.filter(card => (card.RequiredGuildTier ?? 1) === Tier);
	if (options.length === 0) return false;

	while (Amount > 0 && options.length > 0) {
		const card = options.splice(Math.floor(Math.random() * options.length), 1)[0];
		pile.splice(pile.indexOf(card), 1);
		SummonCard(CPlayer, card);
		options = options.filter(value => CanSummonCard(CPlayer, value));
		Amount--;
	}
	return true;
}

/** @param {Player} CPlayer @returns {"Player" | "Opponent"} */
function LocationSide(CPlayer) {
	return (CPlayer === Players[0]) ? "Player" : "Opponent";
}

/** @param {Player} CPlayer @param {Card} Card */
function AddToHand(CPlayer, Card) {
	Card.Location = `${LocationSide(CPlayer)}Hand`;
	CPlayer.Hand.push(Card);
}

/** Puts a card into play without using an action. @param {Player} CPlayer @param {Card} Card */
function SummonCard(CPlayer, Card) {
	const Target = FindTarget(CPlayer, Card);
	if (Card.Type === "Member") {
		Target.Board.push(Card);
		Card.Location = `${LocationSide(Target)}Board`;
	} else if ((Card.Time != null) && (Card.Time >= 0)) {
		Target.Spells.push(Card);
		Card.Location = `${LocationSide(Target)}Spells`;
	} else {
		CPlayer.DiscardPile.push(Card);
		Card.Location = `${LocationSide(CPlayer)}DiscardPile`;
	}

	if (Card.OnPlay && !Card.Negated) Card.OnPlay(CPlayer);
	if (Card.ExtraPlay) CPlayer.Actions += Card.ExtraPlay;
	CardPlayedHandler(CPlayer, Card);
}

/** Takes a member off a board, to its owner's streets unless DontDiscard. @param {Player} CPlayer @param {Card} Card @param {boolean} DontDiscard */
function RemoveFromBoard(CPlayer, Card, DontDiscard = false) {
	const indexToRemove = CPlayer.Board.findIndex(card => card.UniqueID === Card.UniqueID);
	if (indexToRemove === -1) return;
	const BoardCard = CPlayer.Board[indexToRemove];
	const opponent = GetOpponent(CPlayer);
	if (BoardCard.OnLeave && !BoardCard.Negated) BoardCard.OnLeave(CPlayer);
	RemoveExtraPlay(CPlayer, BoardCard);
	CPlayer.Board.splice(indexToRemove, 1);
	if (!DontDiscard) {
		const Owner = CardHasGroup(BoardCard, "Liability") ? opponent : CPlayer;
		Owner.DiscardPile.push(GetCopyCardByName(BoardCard.Name));
	}
	for (const Player of [CPlayer, opponent]) {
		for (const spell of [...Player.Spells]) if (spell.Negating === BoardCard.UniqueID) RemoveFromSpells(Player, spell);
	}
	MessageAdd(`${BoardCard.Name} left the guild.`);
	for (const card of [...CPlayer.Board]) {
		if (card.OnMemberLeave && !card.Negated) card.OnMemberLeave(CPlayer, BoardCard, DontDiscard);
	}
}

/** The player whose board Card goes to. @param {Player} CPlayer @param {Card} Card */
function FindTarget(CPlayer, Card) {
	return CardHasGroup(Card, "Liability") ? GetOpponent(CPlayer) : CPlayer;
}

/** Tells both boards that Card was played. @param {Player} CPlayer @param {Card} Card */
function CardPlayedHandler(CPlayer, Card) {
	const Opponent = GetOpponent(CPlayer);
	for (const card of [...CPlayer.Board]) if (card.OnPlayCard && !card.Negated) card.OnPlayCard(CPlayer, Card);
	for (const card of [...Opponent.Board]) if (card.OnOpponentPlayCard && !card.Negated) card.OnOpponentPlayCard(Opponent, Card);
}

/** @param {Player} CPlayer @param {Card} Card */
function CanSummonCard(CPlayer, Card) {
	if (Card.CanPlay && !Card.Negated && !Card.CanPlay(CPlayer)) return false;
	const opponent = GetOpponent(CPlayer);
	const Target = FindTarget(CPlayer, Card);
	if (!HasRoomOnBoard(CPlayer, Card)) return false;
	if (Card.Prerequisite != null && Card.Name !== "Seal of Silence") return false;
	if ((Card.RequiredGuildTier ?? 1) > Target.GuildTier) return false;
	if (Card.Type === "Spell" && SpellsRestrained(CPlayer)) return false;
	const edens = opponent.Board.filter(card => card.Name === "Seal Weaver" && !card.Negated);
	for (const eden of edens) {
		if ((Card.RequiredGuildTier ?? 1) == eden.EffectKey) return false;
	}
	return true;
}

/** Runs the Draw Action effects. @param {Player} CCPlayer */
function DrawAction(CCPlayer) {
	for (const card of CCPlayer.Board.slice()) {
		if (card.OnDrawAction && !card.Negated) card.OnDrawAction(CCPlayer);
	}
	for (const card of CCPlayer.Spells.slice()) {
		if (card.OnDrawAction && !card.Negated) card.OnDrawAction(CCPlayer);
	}
	for (const card of GetOpponent(CCPlayer).Board.slice()) {
		if (card.OnOpponentDrawAction && !card.Negated) card.OnOpponentDrawAction(GetOpponent(CCPlayer));
	}
	for (const card of GetOpponent(CCPlayer).Spells.slice()) {
		if (card.OnOpponentDrawAction && !card.Negated) card.OnOpponentDrawAction(GetOpponent(CCPlayer));
	}
}

/** Shuffles copies of a card into the deck. @param {Player} CCPlayer @param {string} CardName @param {number} Amount */
function AddCardsToDeck(CCPlayer, CardName, Amount = 1) {
	while (Amount > 0) {
		CCPlayer.Deck.push(GetCopyCardByName(CardName));
		Amount--;
	}
	CCPlayer.Deck = Shuffle(CCPlayer.Deck);
}

/** @param {Player} CPlayer @param {Card} Card */
function CanPlayCard(CPlayer, Card) {
    const Opponent = GetOpponent(CPlayer);
    if (CurrentPlayer !== CPlayer) return false;
    if (!CPlayer.Hand.includes(Card)) return false;
    if (Card.CanPlay && !Card.Negated && !Card.CanPlay(CPlayer)) return false;
    if ((Card.RequiredGuildTier ?? 1) > CPlayer.GuildTier) return false;
    if (!HasRoomOnBoard(CPlayer, Card)) return false;
    if (!CanPlayEffectsLimitation(CPlayer, Card)) return false;

    if (Card.Prerequisite === "SelectOwnMember" && CPlayer.Board.length === 0) return false;
    if (Card.Prerequisite === "SelectOpponentMember" && Opponent.Board.length === 0) return false;
    if (Card.Prerequisite === "SelectAnyMember" && CPlayer.Board.length + Opponent.Board.length === 0) return false;
    if (Card.Prerequisite === "SelectAnySpell" && CPlayer.Spells.length + Opponent.Spells.length === 0) return false;
    if (Card.Prerequisite === "SelectCardInHand" && CPlayer.Hand.length < 2) return false;
    return true;
}

/** Can Card be the target of the pending card? @param {Player} CPlayer @param {Card} Card */
function CanSelectCard(CPlayer, Card) {
    if (!CardPending || Card === CardPending) return false;
    const Own = LocationSide(CPlayer);
    const Other = LocationSide(GetOpponent(CPlayer));
    if (CardPending.Prerequisite === "SelectOwnMember" && Card.Location !== Own + "Board") return false;
    if (CardPending.Prerequisite === "SelectOpponentMember" && Card.Location !== Other + "Board") return false;
    if (CardPending.Prerequisite === "SelectAnyMember" && Card.Location !== Own + "Board" && Card.Location !== Other + "Board") return false;
    if (CardPending.Prerequisite === "SelectAnySpell" && Card.Location !== Own + "Spells" && Card.Location !== Other + "Spells") return false;
    if (CardPending.Prerequisite === "SelectCardInHand" && Card.Location !== Own + "Hand") return false;
    return true;
}

/** @param {Player} CPlayer */
function SelectableCards(CPlayer) {
    const all = [];
    for (const Player of Players) all.push(...Player.Board, ...Player.Spells);
    all.push(...CPlayer.Hand);
    return all.filter(card => CanSelectCard(CPlayer, card));
}

/** Picks the target of the pending card and plays it. @param {Player} CPlayer @param {Card} Card */
function SelectCard(CPlayer, Card) {
    if (!CanSelectCard(CPlayer, Card)) return false;
    for (const Player of Players) {
        for (const pile of [Player.Board, Player.Spells, Player.Hand]) {
            if (pile.includes(Card)) Card.ArrayIndex = pile.indexOf(Card);
        }
    }
    if (!CardPending) return false;
    CardSelection = Card;
    PlayCard(CPlayer, CardPending);
    return true;
}

/** The player holding the selected card. */
function SelectionOwner() {
    const Owner = Players.find(Player => [Player.Board, Player.Spells, Player.Hand].some(pile => CardSelection && pile.includes(CardSelection)));
    if (!Owner) throw new Error("The selected card isn't on the table.");
    return Owner;
}

/** Forgets the pending card and its target. */
function ClearSelection() {
    CardSelection = null;
    CardPending = null;
    TierSelection = null;
}

/** @param {Player} CPlayer */
function CanUpgradeGuildTier(CPlayer) {
    if (GameOver || CurrentPlayer !== CPlayer) return false;
    if (CPlayer.GuildTier > TierCost.length) return false;
    return CPlayer.Gold >= CalculateGuildTierCost(CPlayer);
}

/** @param {Player} CPlayer */
function UpgradeGuildTier(CPlayer) {
    if (!CanUpgradeGuildTier(CPlayer)) return false;
    const Opponent = GetOpponent(CPlayer);
    CPlayer.Gold -= CalculateGuildTierCost(CPlayer);
    CPlayer.GuildTier++;
    for (const card of [...CPlayer.Board]) if (card.OnGuildTierUp && !card.Negated) card.OnGuildTierUp(CPlayer);
    for (const card of [...Opponent.Board]) if (card.OnOpponentGuildTierUp && !card.Negated) card.OnOpponentGuildTierUp(Opponent);
    return true;
}

/** Plays a card from hand, or waits for its target first. @param {Player} CPlayer @param {Card} Card */
function PlayCard(CPlayer, Card) {
    if (GameOver) return;
    if (!CanPlayCard(CPlayer, Card)) return;

    if (Card.Prerequisite === "SelectATier" && TierSelection == null && (CPlayer.Name == "Player")) { CardPending = Card; CreatePopup("TIERSELECTION"); return; }

	if (Card.Prerequisite === "SearchACard" && CardSelection == null && (CPlayer.Name == "Player") && CardPending == null) {
		CardPending = Card;
		Card.OnPlay?.(CPlayer);
		return;
	}

	if ((Card.Prerequisite != null) && Card.Prerequisite != "SelectATier" && Card.Prerequisite != "SearchACard" && (CardSelection == null) && (CPlayer.Name == "Player")) {
		CardPending = Card;
		return;
	}

    CPlayer.Hand.splice(CPlayer.Hand.indexOf(Card), 1);
    SummonCard(CPlayer, Card);
    ClearSelection();
    TurnCardPlayed++;
    if (CheckWinCondition(CPlayer) || CheckWinCondition(GetOpponent(CPlayer))) return;
    if (TurnCardPlayed >= CPlayer.Actions) EndTurn(CPlayer);
}

/** Runs the end of turn effects, before or after the per-turn gains. @param {Player} CPlayer @param {boolean} Before */
function EndTurnHandler(CPlayer, Before = true) {
    const Opponent = GetOpponent(CPlayer);
    if (Before) {
        for (const card of [...CPlayer.Board]) if (card.OnEndTurn && !card.Negated) card.OnEndTurn(CPlayer);
        for (const card of [...CPlayer.Spells]) if (card.OnEndTurn && !card.Negated) card.OnEndTurn(CPlayer);
        for (const card of [...Opponent.Board]) if (card.OnOpponentEndTurn && !card.Negated) card.OnOpponentEndTurn(Opponent);
        for (const card of [...Opponent.Spells]) if (card.OnOpponentEndTurn && !card.Negated) card.OnOpponentEndTurn(Opponent);
    }
    else {
        for (const card of [...CPlayer.Board]) if (card.AfterEndTurn && !card.Negated) card.AfterEndTurn(CPlayer);
        for (const card of [...CPlayer.Spells]) if (card.AfterEndTurn && !card.Negated) card.AfterEndTurn(CPlayer);
        for (const card of [...Opponent.Board]) if (card.AfterOpponentEndTurn && !card.Negated) card.AfterOpponentEndTurn(Opponent);
        for (const card of [...Opponent.Spells]) if (card.AfterOpponentEndTurn && !card.Negated) card.AfterOpponentEndTurn(Opponent);
    }
}

/** @param {Player} CPlayer @param {boolean} Draw */
function EndTurn(CPlayer, Draw = false) {
    if (GameOver) return;
    const Opponent = GetOpponent(CPlayer);
    TurnCardPlayed = 0;
    CPlayer.Actions = 0;
    const startFame = CPlayer.Fame;
    const startGold = CPlayer.Gold;

    EndTurnHandler(CPlayer);
    for (const card of [...CPlayer.Board]) {
        if (card.FamePerTurn) AddFame(CPlayer, card.FamePerTurn);
        if (card.GoldPerTurn) AddGold(CPlayer, card.GoldPerTurn);
    }

    if (CPlayer.Gold < 0 && CPlayer.Fame > startFame) CPlayer.Fame = startFame;
    CPlayer.LastFamePerTurn = CPlayer.Fame - startFame;
    CPlayer.LastGoldPerTurn = CPlayer.Gold - startGold;
    EndTurnHandler(CPlayer, false);

    for (const spell of [...Opponent.Spells]) {
        spell.Time = (spell.Time ?? 0) - 1;
        if (spell.Time <= 0) RemoveFromSpells(Opponent, spell);
    }

    for (const member of [...Opponent.Board]) {
        if (member.Time == null) continue;
        member.Time--;
        if (member.Time <= 0) {
            const ToHand = member.EffectType === "ToHand";
            RemoveFromBoard(Opponent, member, ToHand);
            if (ToHand) AddToHand(Opponent, GetCopyCardByName(member.Name));
            if (member.OnTimeOut && !member.Negated) member.OnTimeOut(Opponent);
        }
    }

    for (const spell of [...CPlayer.Spells]) {
        if (spell.Time != null && spell.Time <= 0) RemoveFromSpells(CPlayer, spell);
    }

    if (Draw) {
        DrawAction(CPlayer);
        DrawCards(CPlayer, 1);
    }
    CPlayer.TurnCounter++;
    if (CheckWinCondition(CPlayer) || CheckWinCondition(Opponent)) return;
    CurrentPlayer = Opponent;
    StartTurn(CurrentPlayer);
}

/** Ends a negation unless another card still negates it. @param {Player} CPlayer @param {Card} CardToCancel */
function CancelNegation(CPlayer, CardToCancel) {
	const opponent = GetOpponent(CPlayer);
	const allCards = [...CPlayer.Board, ...CPlayer.Spells, ...opponent.Board, ...opponent.Spells];
	const cardsNegating = allCards.filter(card => card.Negating == CardToCancel.UniqueID);
	if (cardsNegating.length < 2) {
		const WasNegated = CardToCancel.Negated;
		CardToCancel.Negated = undefined;
		if (WasNegated) RegainExtraPlay(CPlayer, CardToCancel);
		if (CardToCancel.OnCancelNegation) CardToCancel.OnCancelNegation(CPlayer);
	}
}

/** @param {Player} CPlayer */
function StartTurn(CPlayer) {
    CPlayer.Actions = 1;
    for (const card of [...CPlayer.Board]) {
        if (card.OnStartTurn && !card.Negated) card.OnStartTurn(CPlayer);
    }
    for (const card of [...CPlayer.Spells]) {
        if (card.OnStartTurn && !card.Negated) card.OnStartTurn(CPlayer);
    }
    if (CPlayer.Name === "NPC") {
        setTimeout(() => {
            if (!GameOver && CurrentPlayer === CPlayer) NPCTurn(CPlayer);
        }, NPCTurnDelay);
    }
}

/** The NPC upgrades, then plays random cards, then draws. @param {Player} CPlayer */
function NPCTurn(CPlayer) {
    while (UpgradeGuildTier(CPlayer)) { }
    for (let i = 0; i < 50 && !GameOver && CurrentPlayer === CPlayer; i++) {
        const playable = CPlayer.Hand.filter(card => CanPlayCard(CPlayer, card));
        if (playable.length === 0) break;
        const card = playable[Math.floor(Math.random() * playable.length)];
        if (card.Prerequisite === "SelectATier") {
            TierSelection = 1 + Math.floor(Math.random() * 5);
            PlayCard(CPlayer, card);
        } else if (card.Prerequisite) {
            CardPending = card;
            const targets = SelectableCards(CPlayer);
            if (targets.length === 0) { ClearSelection(); break; }
            SelectCard(CPlayer, targets[Math.floor(Math.random() * targets.length)]);
        } else {
            PlayCard(CPlayer, card);
        }
    }
    if (!GameOver && CurrentPlayer === CPlayer) EndTurn(CPlayer, true);
}

/** Shows the deck choice popup. */
function OpenDeckSelection() {
    CreatePopup("Deck");
}

/** The guild tier as Orcs count it, with the Troll bonuses. @param {Player} CPlayer */
function CalculateGuildTierForOrcs(CPlayer) {
	return CPlayer.GuildTier
		+ NameCountOnBoard(CPlayer, "Protective Troll")
		+ NameCountOnBoard(CPlayer, "Troll Shaman")
		+ NameCountOnBoard(CPlayer, "Gentle Troll")
		+ (NameCountOnBoard(CPlayer, "Troll Chieftain") * 2);
}

/** @param {"Player" | "NPC"} Name @param {string} Deck */
function AddPlayer(Name, Deck) {
	/** @type {Player} */
	const PlayerObject = {
        Name: Name,
		Deck: Shuffle(LoadDeck(Deck)),
		FullDeck: LoadDeck(Deck),
        Board: [],
        Hand: [],
        Spells: [],
		DiscardPile: [],
		GuildTier: 1,
        Fame: 0,
        Gold: 5,
        Actions: 0,
		TurnCounter: 1
    };
	Players.push(PlayerObject);
}

/** New copies of a deck's cards. @param {string} DeckName */
function LoadDeck(DeckName) {
	const deck = decks.find(d => d.Name === DeckName);
	if (!deck) throw new Error(`No deck named ${DeckName}.`);
	return deck.Cards.map(ID => GetCardByID(ID));
}

/** A new copy of a card. @param {number} CardID */
function GetCardByID(CardID) {
	const card = CardList.find(c => c.ID === CardID);
	if (!card) throw new Error(`No card with ID ${CardID}.`);
	return { ...card, UniqueID: NextUniqueID++ };
}

/** A new copy of a card. @param {string} Name */
function GetCopyCardByName(Name) {
	const card = CardList.find(c => c.Name === Name);
	if (!card) throw new Error(`No card named ${Name}.`);
	return { ...card, UniqueID: NextUniqueID++ };
}

/** Shuffles in place. @template T @param {T[]} Array */
function Shuffle(Array) {
	for (let i = Array.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[Array[i], Array[j]] = [Array[j], Array[i]];
	}
	return Array;
}