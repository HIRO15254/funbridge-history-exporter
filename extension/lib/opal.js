const opalOrigin = "https://opal.hiro15254.com";

export class OpalError extends Error {
	constructor(message, code) {
		super(message);
		this.name = "OpalError";
		this.code = code;
	}
}

export function createOpalClient({ token, fetchImpl = fetch }) {
	return {
		async save(text) {
			let response;
			try {
				response = await fetchImpl(`${opalOrigin}/api/import`, {
					method: "POST",
					headers: {
						Authorization: `Bearer ${token}`,
						"Content-Type": "text/plain; charset=utf-8"
					},
					body: text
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
				throw new OpalError("Opal returned invalid JSON.", "OPAL_FAILED");
			}
		}
	};
}
