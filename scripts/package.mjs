// Builds dist/funbridge-history-exporter-<version>.zip from the committed
// extension/ folder. The files sit under one funbridge-history-exporter/
// folder, without the version in its name, so every release unzips to the
// same folder: Chrome derives an unpacked extension's ID from its folder path,
// and the ID is what keeps the saved-tournament list and the Drive redirect
// URI across updates.
//
// Usage: node scripts/package.mjs [vX.Y.Z]
// With a tag, the build stops unless the tag matches the manifest version.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (relativePath) =>
	JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
const git = (...args) =>
	execFileSync("git", args, { cwd: root, encoding: "utf8" });

function check() {
	const { version } = readJson("extension/manifest.json");
	const packageVersion = readJson("package.json").version;
	const tag = process.argv[2];
	if (packageVersion !== version) {
		return `package.json is at ${packageVersion} but extension/manifest.json is at ${version}.`;
	}
	if (tag !== undefined && tag !== `v${version}`) {
		return `Tag ${tag} does not match extension/manifest.json (expected v${version}).`;
	}
	if (git("status", "--porcelain", "--", "extension").trim()) {
		return "extension/ has uncommitted changes; the zip is built from the last commit, so commit them first.";
	}
	return { version };
}

const result = check();
if (typeof result === "string") {
	console.error(result);
	process.exitCode = 1;
} else {
	const output = path.join(
		"dist",
		`funbridge-history-exporter-${result.version}.zip`
	);
	fs.mkdirSync(path.join(root, "dist"), { recursive: true });
	git(
		"archive",
		"--format=zip",
		"--prefix=funbridge-history-exporter/",
		"-o",
		output,
		"HEAD:extension"
	);
	console.log(output);
}
