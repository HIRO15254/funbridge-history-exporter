import assert from "node:assert/strict";
import test from "node:test";
import { runExport } from "../extension/lib/exporter.js";
import { ApiError, ENDPOINTS } from "../extension/lib/protocol.js";
import { stagesOf } from "../extension/lib/stages.js";
import { archive, capture, tournament } from "./fixtures/capture.js";

const rows = (...ids) => ids.map((tournamentID) => ({ tournamentID }));

test("splits the tournaments of an event at the first row of the qualifiers", () => {
	assert.deepEqual(
		stagesOf(rows("f2", "f1", "q2", "q1"), {
			firstQualifierId: "q2",
			status: "CLOSED"
		}),
		["FINAL", "FINAL", "QUALIFIER", "QUALIFIER"]
	);
	// IDs come as numbers or strings.
	assert.deepEqual(
		stagesOf(rows("12", "11"), { firstQualifierId: 11, status: "FINALS" }),
		["FINAL", "QUALIFIER"]
	);
});

test("has only qualifiers before the finals, whether or not Funbridge marks one", () => {
	for (const firstQualifierId of ["q2", undefined, -1]) {
		assert.deepEqual(
			stagesOf(rows("q2", "q1"), { firstQualifierId, status: "QUALIFIERS" }),
			["QUALIFIER", "QUALIFIER"]
		);
	}
});

test("names no stage for an event played as one", () => {
	for (const status of ["EVENT", "CLOSED_EVENT"]) {
		assert.deepEqual(
			stagesOf(rows("b", "a"), { firstQualifierId: "b", status }),
			[undefined, undefined]
		);
	}
});

test("without the event's status, trusts only a list that holds both stages", () => {
	assert.deepEqual(stagesOf(rows("f1", "q1"), { firstQualifierId: "q1" }), [
		"FINAL",
		"QUALIFIER"
	]);
	assert.deepEqual(stagesOf(rows("q1"), { firstQualifierId: "q1" }), [
		undefined
	]);
	assert.deepEqual(stagesOf(rows("q1")), [undefined]);
});

const event = {
	finished: true,
	id: null,
	title: "BP1000 Twilight Trials",
	tournamentId: "6a9e78b7218733689da2f2d4"
};

const parts = {
	archives: [
		{ ...archive, id: undefined, tournamentID: "f1" },
		{ ...archive, id: undefined, tournamentID: "q1" }
	],
	firstTournamentIdFromQualif: "q1",
	nbFinalTournaments: 1,
	nbQualifTournaments: 1,
	offset: 0,
	totalSize: 2
};

// Funbridge as it answers for a BIC event: it has no result of its own, and
// its tournaments are listed under category 32.
function bicApi({ summary, row = event }) {
	const calls = [];
	const answers = {
		[ENDPOINTS.bpHistory]: () => ({
			data: { bridgePointsTournaments: [row], totalSize: 1 }
		}),
		[ENDPOINTS.tournamentArchives]: ({ categoryID }) => ({
			data: categoryID === 32 ? parts : { archives: [], totalSize: 0 }
		}),
		[ENDPOINTS.bicSummary]: summary,
		[ENDPOINTS.resultTournament]: ({ categoryID }) =>
			categoryID === 32 && { data: { resultDealTournament: capture.seed } },
		[ENDPOINTS.dealSummary]: () => ({ data: capture.boards[0].summary }),
		[ENDPOINTS.dealGroups]: () => ({
			data: {
				listResultDeal: capture.boards[0].groups.listResultDeal,
				totalSize: 1,
				tournament
			}
		})
	};
	const post = (endpoint, body) => {
		calls.push({ body, endpoint });
		const answer = answers[endpoint]?.(body);
		if (!answer) {
			throw new Error("No result.");
		}
		return answer;
	};
	return { calls, post };
}

async function exportEvent(post) {
	const saved = [];
	await runExport({
		accountId: "123456",
		post,
		saveTournament: async (value) => {
			saved.push(value);
		}
	});
	return saved.flatMap(({ files }) => files.map(({ text }) => text));
}

test("writes the stage of each tournament of a BIC event", async () => {
	const { calls, post } = bicApi({
		summary: () => ({ data: { status: "CLOSED" } })
	});
	const [final, qualifier] = await exportEvent(post);
	assert.match(final, /^\[Event "BP1000 Twilight Trials"\]$/m);
	assert.match(final, /^\[FunbridgeKind "BIC"\]$/m);
	assert.match(final, /^\[FunbridgeStage "FINAL"\]$/m);
	assert.match(final, /^\[FunbridgeTournamentId "f1"\]$/m);
	assert.match(qualifier, /^\[FunbridgeStage "QUALIFIER"\]$/m);
	assert.match(
		qualifier,
		/^\[FunbridgeParentEventId "6a9e78b7218733689da2f2d4"\]$/m
	);
	assert.deepEqual(
		calls.find(({ endpoint }) => endpoint === ENDPOINTS.bicSummary).body,
		{ tournamentId: event.tournamentId }
	);
});

test("exports an event whose status cannot be read, but not without a sign-in", async () => {
	const files = await exportEvent(
		bicApi({
			summary: () => {
				throw new ApiError("no such method", { code: "API_ERROR" });
			}
		}).post
	);
	assert.equal(files.length, 2);
	await assert.rejects(
		exportEvent(
			bicApi({
				summary: () => {
					throw new ApiError("expired", { code: "AUTH_EXPIRED" });
				}
			}).post
		),
		(error) => error.code === "AUTH_EXPIRED"
	);
});

test("leaves a finished part unfinished while its event is running", async () => {
	const answer = (status) => () => ({ data: { status } });
	const running = [
		{ row: { ...event, inProgress: true }, summary: answer("CLOSED") },
		{ summary: answer("QUALIFIERS") },
		{ summary: answer("DAYOFF") },
		{ summary: answer("FINALS") }
	];
	for (const api of running) {
		const texts = await exportEvent(bicApi(api).post);
		assert.equal(texts.length, 2);
		for (const text of texts) {
			assert.match(text, /^\[FunbridgeTournamentFinished "FALSE"\]$/m);
		}
	}
	const over = await exportEvent(bicApi({ summary: answer("CLOSED") }).post);
	for (const text of over) {
		assert.match(text, /^\[FunbridgeTournamentFinished "TRUE"\]$/m);
	}
});

test("asks for the parts of an event at once when its row names the kind", async () => {
	const { calls, post } = bicApi({
		row: { ...event, categoryId: 32 },
		summary: () => ({ data: { status: "CLOSED" } })
	});
	assert.equal((await exportEvent(post)).length, 2);
	assert.deepEqual(
		calls
			.filter(({ endpoint }) => endpoint === ENDPOINTS.resultTournament)
			.map(({ body }) => body.categoryID),
		[32, 32]
	);
});
