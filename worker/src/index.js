import { allowed } from "./access.js";
import { shady } from "./kinds.js";
import { adminPage, homePage, missingPage, plainPage, previewPage } from "./pages.js";

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (url.protocol === "http:") {
            url.protocol = "https:";
            return Response.redirect(url.href, 301);
        }

        if (url.hostname === env.DOMAIN) {
            if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return admin(request, env, url);
            if (url.pathname === "/") return html(homePage(env.DOMAIN));
        }
        return visit(request, env, url);
    },
};

async function visit(request, env, url) {
    if (request.method !== "GET" && request.method !== "HEAD") return html(missingPage(env.DOMAIN), 404);

    // A "+" on the end shows where a link goes instead of going there.
    const preview = url.href.endsWith("+");
    let path;
    try {
        path = decodeURIComponent(preview ? url.pathname.replace(/\+$/, "") : url.pathname);
    } catch {
        return html(missingPage(env.DOMAIN), 404);
    }
    const id = url.hostname + path;

    // Following the redirect would put the real page's title and picture in the
    // chat preview, so only a browser opening the link is sent on.
    const go = !preview && opensPage(request);
    const row = await env.DB.prepare(go
        ? "UPDATE links SET opens = opens + 1 WHERE id = ? RETURNING target"
        : "SELECT target FROM links WHERE id = ?").bind(id).first();
    if (!row) return html(missingPage(env.DOMAIN), 404);
    if (preview) return html(previewPage(env.DOMAIN, row.target));
    if (!go) return html(plainPage(row.target));

    return new Response(null, { status: 302, headers: { ...COMMON, Location: row.target } });
}

/** Browsers say when they are opening a page. Preview bots do not, or name themselves. */
function opensPage(request) {
    return request.method === "GET"
        && request.headers.get("Sec-Fetch-Mode") === "navigate"
        && !/bot\b|externalhit|whatsapp|preview|slack|telegram|skype|embed/i.test(request.headers.get("User-Agent") ?? "");
}

async function admin(request, env, url) {
    if (!(await allowed(request, env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD))) {
        return new Response("Forbidden", { status: 403, headers: COMMON });
    }
    if (url.pathname === "/admin" && request.method === "GET") return html(adminPage(env.DOMAIN));
    if (url.pathname !== "/admin/links") return json({ error: "Not found" }, 404);

    if (request.method === "GET") {
        const { results } = await env.DB.prepare("SELECT * FROM links ORDER BY created DESC, rowid DESC LIMIT 200").all();
        return json({ links: results });
    }

    // Another site can send a signed-in browser here, but not as JSON.
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return json({ error: "Expected JSON" }, 415);
    const body = await request.json().catch(() => null);
    if (!body) return json({ error: "Expected JSON" }, 400);

    if (request.method === "DELETE") {
        const { meta } = await env.DB.prepare("DELETE FROM links WHERE id = ?").bind(String(body.id)).run();
        return meta.changes ? json({ removed: body.id }) : json({ error: "Unknown link" }, 404);
    }
    if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const target = parseTarget(body.target, env.DOMAIN);
    if (!target) return json({ error: "That is not a web address I can use." }, 400);

    for (let attempt = 0; attempt < 5; attempt++) {
        const made = shady(body.kind ?? "surprise", env.DOMAIN);
        if (!made) return json({ error: "Unknown kind" }, 400);
        const row = await env.DB.prepare(
            "INSERT INTO links (id, link, target, kind, created) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING *",
        ).bind(made.id, made.link, target, made.kind, Date.now()).first();
        if (row) return json(row, 201);
    }
    return json({ error: "Could not find a free link. Try again." }, 503);
}

/** http and https only, and never back to this domain, which could loop. */
export function parseTarget(input, domain) {
    if (typeof input !== "string" || !input.trim() || input.length > 4000) return null;
    const text = input.trim();
    let url;
    try {
        url = new URL(/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text) ? text : `https://${text}`);
    } catch {
        return null;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.replace(/\.$/, "");
    if (!host.includes(".") || host === domain || host.endsWith(`.${domain}`)) return null;
    return url.href;
}

const COMMON = {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
};
const CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

const html = (body, status = 200) =>
    new Response(body, { status, headers: { ...COMMON, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": CSP } });
const json = (body, status = 200) => Response.json(body, { status, headers: COMMON });
