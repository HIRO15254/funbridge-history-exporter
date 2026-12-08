import assert from "node:assert/strict";
import test from "node:test";
import { isFatal } from "../extension/lib/exporter.js";
import { createOpalClient } from "../extension/lib/opal.js";

test("sends one PBN with the bearer token and returns the parsed result", async () => {
	const result = { tournaments: [{ sourceId: "1", result: "added" }] };
	const client = createOpalClient({
		token: "secret",
		fetchImpl: async (url, options) => {
			assert.equal(url, "https://opal.hiro15254.com/api/import");
			assert.deepEqual(options, {
				method: "POST",
				headers: {
					Authorization: "Bearer secret",
					"Content-Type": "text/plain; charset=utf-8"
				},
				body: "PBN text"
			});
			return new Response(JSON.stringify(result), { status: 200 });
		}
	});
	assert.deepEqual(await client.save("PBN text"), result);
});

test("authentication failure stops the export", async () => {
	const client = createOpalClient({
		token: "bad",
		fetchImpl: async () => new Response("{}", { status: 401 })
	});
	await assert.rejects(client.save("x"), (error) => {
		assert.equal(isFatal(error), true);
		assert.match(error.message, /token.*settings/i);
		return true;
	});
});

test("content failure keeps Opal's message and is not fatal", async () => {
	const client = createOpalClient({
		token: "token",
		fetchImpl: async () =>
			new Response(JSON.stringify({ error: "Invalid tournament" }), {
				status: 422
			})
	});
	await assert.rejects(client.save("x"), (error) => {
		assert.equal(isFatal(error), false);
		assert.match(error.message, /Invalid tournament/);
		return true;
	});
});

test("network failure is not fatal", async () => {
	const client = createOpalClient({
		token: "token",
		fetchImpl: async () => {
			throw new Error("network unavailable");
		}
	});
	await assert.rejects(client.save("x"), (error) => {
		assert.equal(isFatal(error), false);
		assert.match(error.message, /network unavailable/);
		return true;
	});
});

test("lists the finished tournaments Opal has, a BIC part as its event", async () => {
	const client = createOpalClient({
		token: "secret",
		fetchImpl: async (url, options) => {
			assert.equal(url, "https://opal.hiro15254.com/api/import");
			assert.equal(options.method, "GET");
			assert.equal(options.headers.Authorization, "Bearer secret");
			return new Response(
				JSON.stringify({
					tournaments: [
						{
							family: "DAILY",
							sourceId: "1",
							parentSourceId: null,
							completed: true
						},
						{
							family: "SERIES",
							sourceId: "2",
							parentSourceId: null,
							completed: false
						},
						{
							family: "BP_CIRCUIT",
							sourceId: "31",
							parentSourceId: "30",
							completed: true
						}
					]
				}),
				{ status: 200 }
			);
		}
	});
	assert.deepEqual(
		[...(await client.savedKeys())],
		["DAILY:1", "BP_CIRCUIT:30"]
	);
});

test("an Opal without the list stops the Opal-only export", async () => {
	const client = createOpalClient({
		token: "token",
		fetchImpl: async () => new Response("{}", { status: 404 })
	});
	await assert.rejects(client.savedKeys(), /HTTP 404/);
});
