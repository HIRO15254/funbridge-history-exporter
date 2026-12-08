// User settings (including the Opal token) and previous run counts are kept
// in chrome.storage.local. Funbridge and Google sign-in data are never stored.
const settingsKey = "settings";
const lastRunKey = "lastRun";

export const defaultSettings = Object.freeze({
	// Typed by the user; wins over detection.
	accountId: "",
	// Learned from results during an export.
	detectedAccountId: "",
	driveClientId: "",
	opalToken: "",
	toDrive: false,
	toOpal: false
});

export async function loadSettings(storageArea) {
	try {
		const stored = (await storageArea.get(settingsKey))?.[settingsKey];
		return { ...defaultSettings, ...(stored ?? {}) };
	} catch {
		return { ...defaultSettings };
	}
}

export async function updateSettings(storageArea, patch) {
	const next = { ...(await loadSettings(storageArea)), ...patch };
	await storageArea.set({ [settingsKey]: next });
	return next;
}

export async function loadLastRun(storageArea) {
	try {
		return (await storageArea.get(lastRunKey))?.[lastRunKey];
	} catch {
		return undefined;
	}
}

export async function saveLastRun(storageArea, summary) {
	await storageArea.set({ [lastRunKey]: summary });
}

// "opal" mode sends to Opal only: nothing is downloaded or uploaded to Drive.
export function destinationsFor(settings, mode = "all") {
	if (mode === "opal") {
		return ["opal"];
	}
	const destinations = ["downloads"];
	if (settings.toDrive && settings.driveClientId) {
		destinations.push("drive");
	}
	if (settings.toOpal) {
		destinations.push("opal");
	}
	return destinations;
}
