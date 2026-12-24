/**
 * Checks the Cloudflare Access JWT. Access already blocks strangers at the
 * edge; this keeps the admin closed if a request arrives some other way.
 */
const HOUR = 60 * 60 * 1000;
let cache = null;

const bytes = (part) => Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const decode = (part) => JSON.parse(new TextDecoder().decode(bytes(part)));

async function signingKeys(team) {
    if (cache?.team === team && Date.now() - cache.at < HOUR) return cache.keys;
    const response = await fetch(`https://${team}/cdn-cgi/access/certs`);
    if (!response.ok) throw new Error(`access certs: ${response.status}`);
    const keys = new Map();
    for (const jwk of (await response.json()).keys) {
        keys.set(jwk.kid, await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
    }
    cache = { team, keys, at: Date.now() };
    return keys;
}

export async function allowed(request, team, aud) {
    if (!team || !aud) return false;
    const token = request.headers.get("Cf-Access-Jwt-Assertion");
    if (!token) return false;
    try {
        const [head, body, signature] = token.split(".");
        const { alg, kid } = decode(head);
        if (alg !== "RS256") return false;
        const key = (await signingKeys(team)).get(kid);
        if (!key) return false;
        const signed = new TextEncoder().encode(`${head}.${body}`);
        if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, bytes(signature), signed))) return false;

        const claims = decode(body);
        const now = Date.now() / 1000;
        return typeof claims.exp === "number" && claims.exp > now
            && !(claims.nbf > now + 60)
            && claims.iss === `https://${team}`
            && [claims.aud].flat().includes(aud);
    } catch {
        return false;
    }
}
