import { tournamentIdOf } from "./protocol.js";

// An event without stages: its tournaments all count towards one ranking.
const singleStage = new Set(["EVENT", "CLOSED_EVENT"]);

// Which stage of a BIC event each of its tournaments belongs to, in the order
// of the rows: "QUALIFIER", "FINAL", or undefined where Funbridge names none.
// The rows do not say it themselves. Funbridge lists the finals first and
// answers with the ID of the first row of the qualifiers; its web app draws
// the two headings from that. A stage can hold several tournaments.
// status is the event's own (QUALIFIERS, DAYOFF, FINALS, CLOSED, or one of
// singleStage), undefined when it could not be read. Then only a list that
// holds both stages is certain to have any.
export function stagesOf(rows, { firstQualifierId, status } = {}) {
	const first = rows.findIndex(
		(row) => tournamentIdOf(row) === String(firstQualifierId)
	);
	if (singleStage.has(status) || (!status && first < 1)) {
		return rows.map(() => undefined);
	}
	return rows.map((_, index) => (index < first ? "FINAL" : "QUALIFIER"));
}
