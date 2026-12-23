import assert from "node:assert/strict";
import test from "node:test";
import { buildTournamentPbn } from "../extension/lib/pbn.js";

// A knockout board as Funbridge answers result/getDealResultSummary for it,
// reduced to the fields the exporter reads.
const deal = {
	playerHands: {
		north: "5C-8C-JC-KC-6D-6H-8H-JH-QH-KH-AH-4S-KS",
		south: "6C-AC-2D-4D-7D-8D-9D-TD-9H-3S-7S-QS-AS",
		east: "3C-4C-7C-9C-TC-QC-3D-JD-KD-2H-3H-TH-5S",
		west: "2C-5D-QD-AD-4H-5H-7H-2S-6S-8S-9S-TS-JS"
	},
	dealer: "E",
	vulnerability: "N",
	bidList: "PAE-PAS-PAW-1HN-PAE-1SS-PAW-3CN-PAE-4NSA-PAW-PAN-PAE",
	playList:
		"JSW-KSN-5SE-3SS-4SN-3CE-ASS-2SW-6CS-2CW-KCN-4CE-8CN-7CE-ACS-4HW-QSS-6SW-6DN-2HE-9HS-5HW-AHN-3HE-KHN-THE-2DS-7HW-QHN-3DE-4DS-5DW-JHN-9CE-7DS-QDW-8HN-TCE-8DS-8SW-6HN-JDE-9DS-9SW-JCN-QCE-TDS-ADW-KDE-7SS-TSW-5CN",
	declarer: "S",
	contract: "4N",
	nbTricks: 11
};

function build(changes) {
	return buildTournamentPbn(
		"BP_CIRCUIT",
		{
			accountId: 1,
			archive: {
				tournamentId: 29_099,
				name: "Turbo K.O.",
				startDate: 1_757_608_200_000,
				resultType: 2,
				finished: true
			},
			kind: "KNOCKOUT",
			family: "BP_CIRCUIT",
			matches: [
				{
					match: { id: 473_522, roundNumber: 1 },
					dealList: [
						{
							dealIDstr: "1676730",
							contractPlayer2: "4N",
							nbTricksPlayer2: 11,
							result: 0,
							scorePlayer1: 660,
							scorePlayer2: 650
						}
					]
				}
			],
			boards: [
				{
					exportBoardNumber: 2,
					boardNumber: 2,
					roundNumber: 1,
					matchId: 473_522,
					sourceDealId: "1676730",
					summary: {
						gameID: "3222510",
						deal: { ...deal, ...changes },
						result: {
							listResultDeal: [
								{ dealIndex: 1, dealIDstr: "1676728", lead: "5DN" },
								{
									dealIndex: 2,
									dealIDstr: "1676730",
									lead: changes ? null : "JSW"
								}
							]
						}
					}
				}
			]
		},
		"2026-12-23T00:00:00.000Z",
		"test 0.0.0"
	).text;
}

test("writes the play, declarer, result and lead of a knockout board", () => {
	const text = build();
	assert.match(text, /^\[Declarer "S"\]$/m);
	assert.match(text, /^\[Contract "4NT"\]$/m);
	assert.match(text, /^\[Result "11"\]$/m);
	assert.match(text, /^\[FunbridgeBoardStatus "PLAYED"\]$/m);
	assert.match(text, /^\[FunbridgeLead "SJ"\]$/m);
	assert.match(text, /^\[FunbridgeOpponentRawScore "650"\]$/m);
	const tricks = text.split('[Play "W"]\n')[1].trim().split("\n");
	assert.equal(tricks.length, 13);
	assert.equal(tricks[0], "SJ SK S5 S3");
	assert.equal(tricks[12], "ST C5 DK S7");
});

test("keeps the claim marker of a knockout board", () => {
	const text = build({ playList: "JSW-KSN-5SE-3SS-!S9" });
	assert.match(text, /^\[FunbridgeClaimMarker "!S9"\]$/m);
	assert.match(text, /^\[Play "W"\]\nSJ SK S5 S3\n\*$/m);
});

test("leaves a knockout board that was not played without a result", () => {
	const text = build({
		bidList: "",
		contract: null,
		declarer: "?",
		nbTricks: 0,
		playList: ""
	});
	assert.match(text, /^\[Declarer "\?"\]$/m);
	assert.match(text, /^\[Contract "\?"\]$/m);
	assert.match(text, /^\[Result "\?"\]$/m);
	assert.match(text, /^\[FunbridgeBoardStatus "NO_CONTRACT_OR_PLAY"\]$/m);
	assert.doesNotMatch(text, /\[(Play|Auction|FunbridgeLead) /);
});
