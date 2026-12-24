import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { before, test } from "node:test";
import worker, { parseTarget } from "../src/index.js";
import { KINDS, shady } from "../src/kinds.js";

const DOMAIN = "77231982.win", TEAM = "team.example", AUD = "aud";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../migrations/0001_links.sql", import.meta.url), "utf8"));
const DB = { prepare: (sql) => ({ bind(...args) { this.args = args; return this; }, args: [],
    async first() { return db.prepare(sql).get(...this.args) ?? null; },
    async all() { return { results: db.prepare(sql).all(...this.args) }; },
    async run() { return { meta: { changes: db.prepare(sql).run(...this.args).changes } }; } }) };
const env = { DB, DOMAIN, ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD };

let keys, token;
const b64 = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
async function sign(claims = {}, header = {}) {
    const text = `${b64({ alg: "RS256", kid: "k", ...header })}.${b64({ iss: `https://${TEAM}`, aud: [AUD], exp: Date.now() / 1000 + 60, ...claims })}`;
    return `${text}.${Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", keys.privateKey, Buffer.from(text))).toString("base64url")}`;
}
before(async () => {
    keys = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    const jwk = { ...(await crypto.subtle.exportKey("jwk", keys.publicKey)), kid: "k" };
    globalThis.fetch = async () => Response.json({ keys: [jwk] });
    token = await sign();
});
const BROWSER = { headers: { "Sec-Fetch-Mode": "navigate", "User-Agent": "Mozilla/5.0 Chrome/140.0 Safari/537.36" } };
const get = (url, init) => worker.fetch(new Request(url, init), env);
const admin = (method, body, jwt = token, type = "application/json") => get(`https://${DOMAIN}/admin/links`, {
    method, headers: { "Cf-Access-Jwt-Assertion": jwt, "Content-Type": type }, body: body && JSON.stringify(body) });

test("every kind survives URL parsing, redirects and previews", async () => {
    for (const kind of Object.keys(KINDS)) {
        const made = await (await admin("POST", { target: "example.com/a?b=1", kind })).json();
        const url = new URL(made.link);
        assert.equal(url.hostname.split(".").length, 3, "one label deep, for the certificate");
        assert.ok(url.hostname.split(".")[0].length <= 63);
        for (const link of [made.link, url.href, url.origin + url.pathname, `${made.link}&utm_source=x`]) {
            const response = await get(link, BROWSER);
            assert.equal(response.status, 302, link);
            assert.equal(response.headers.get("Location"), "https://example.com/a?b=1");
        }
        const preview = await get(`${made.link}+`);
        assert.equal(preview.status, 200);
        assert.match(await preview.text(), /example\.com\/a\?b=1/);
        assert.equal(db.prepare("SELECT opens FROM links WHERE id = ?").get(made.id).opens, 4);
        assert.equal((await admin("DELETE", { id: made.id })).status, 200);
        assert.equal((await get(made.link)).status, 404);
    }
});

test("admin refuses anything but a valid token", async () => {
    const bad = ["", "a.b.c", await sign({ aud: "other" }), await sign({ exp: 1 }), await sign({ iss: "https://evil" }), await sign({}, { alg: "none" }), await sign({}, { kid: "x" }), token.slice(0, -8) + "AAAAAAAA"];
    for (const jwt of bad) assert.equal((await admin("GET", null, jwt)).status, 403);
    assert.equal((await admin("GET")).status, 200);
    const unset = await worker.fetch(new Request(`https://${DOMAIN}/admin`, { headers: { "Cf-Access-Jwt-Assertion": token } }), { ...env, ACCESS_AUD: "" });
    assert.equal(unset.status, 403);
    assert.equal((await get(`https://go.${DOMAIN}/admin`, { headers: { "Cf-Access-Jwt-Assertion": token } })).status, 404);
    assert.equal((await admin("POST", { target: "example.com" }, token, "text/plain")).status, 415);
    assert.equal((await admin("POST", { target: "example.com", kind: "toString" })).status, 400);
});

test("targets", () => {
    assert.equal(parseTarget("makors.xyz", DOMAIN), "https://makors.xyz/");
    assert.equal(parseTarget("makors.xyz:8080/x", DOMAIN), "https://makors.xyz:8080/x");
    for (const bad of ["", "javascript:alert(1)", "data:text/html,x", "ftp://a.com", "localhost", DOMAIN, `https://go.${DOMAIN}/x`, `https://${DOMAIN}./`, 5, null]) assert.equal(parseTarget(bad, DOMAIN), null, String(bad));
});

test("unknown links and bad escapes are 404, http upgrades", async () => {
    assert.equal((await get(`https://go.${DOMAIN}/nope`)).status, 404);
    assert.equal((await get(`https://go.${DOMAIN}/%E0%A4%A`)).status, 404);
    assert.equal((await get(`http://${DOMAIN}/`)).status, 301);
    assert.equal(shady("nope", DOMAIN), null);
});

test("previews never reach or describe the real page", async () => {
    const made = await (await admin("POST", { target: "https://example.com/", kind: "invoice" })).json();
    const imessage = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0";
    const agents = [imessage, "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)", "Slackbot-LinkExpanding 1.0", "TelegramBot (like TwitterBot)", "WhatsApp/2.23.20.0"];
    const visits = [...agents.map((ua) => ({ "User-Agent": ua, "Sec-Fetch-Mode": "navigate" })), { "User-Agent": "Mozilla/5.0 Firefox/140.0" }, {}];
    for (const headers of visits) {
        const response = await get(made.link, { headers });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("Location"), null);
        const body = await response.text();
        assert.match(body, /<title><\/title>/);
        assert.doesNotMatch(body, /<meta (property|name="description"|http-equiv)/);
    }
    assert.equal((await get(made.link, { ...BROWSER, method: "HEAD" })).status, 200);
    assert.equal(db.prepare("SELECT opens FROM links WHERE id = ?").get(made.id).opens, 0);
    assert.equal((await get(made.link, BROWSER)).status, 302);
});
