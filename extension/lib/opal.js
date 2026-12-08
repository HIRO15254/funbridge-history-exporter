const opalOrigin = "https://opal.hiro15254.com";

export class OpalError extends Error {
	constructor(message, code) {
		super(message);
		this.name = "OpalError";
		this.code = code;
	}
}

const invalidJson = () =>
	new OpalError("Opal returned invalid JSON.", "OPAL_FAILED");

export function createOpalClient({ token, fetchImpl = fetch }) {
	async function call(init) {
		let response;
		try {
			response = await fetchImpl(`${opalOrigin}/api/import`, {
				...init,
				headers: { Authorization: `Bearer ${token}`, ...init.headers }
			});
		} catch (error) {
			throw new OpalError(`Opal: ${error.message}`, "OPAL_FAILED");
		}
		if (response.status === 401) {
			throw new OpalError(
				"Check or recreate the Opal API token in settings.",
				"OPAL_AUTH"
			);
		}
		if (!response.ok) {
			const body = await response.json().catch(() => ({}));
			throw new OpalError(
				`Opal: ${body.error || `HTTP ${response.status}`}`,
				"OPAL_FAILED"
			);
		}
		try {
			return await response.json();
		} catch {
			throw invalidJson();
		}
	}

	return {
		save(text) {
			return call({
				method: "POST",
				headers: { "Content-Type": "text/plain; charset=utf-8" },
				body: text
			});
		},
		// The ledger keys (family:tournamentId) of the finished tournaments Opal
		// already has. Funbridge lists a BIC event, not its parts, so a part
		// stands for its event.
		async savedKeys() {
			const { tournaments } = await call({ method: "GET" });
			if (!Array.isArray(tournaments)) {
				throw invalidJson();
			}
			return new Set(
				tournaments
					.filter((tournament) => tournament.completed)
					.map(
						(tournament) =>
							`${tournament.family}:${tournament.parentSourceId ?? tournament.sourceId}`
					)
			);
		}
	};
}
