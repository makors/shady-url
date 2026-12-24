import { KINDS } from "./kinds.js";

const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const page = (title, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
:root { --bg: #fff; --ink: #18181b; --muted: #71717a; --line: #e4e4e7; --field: #fff; --link: #00e; color-scheme: light dark; }
@media (prefers-color-scheme: dark) { :root { --bg: #111113; --ink: #ededf0; --muted: #9b9ba5; --line: #303036; --field: #19191c; --link: #9a9aff; } }
* { box-sizing: border-box; }
body { margin: 0; padding: 18vh 20px 80px; background: var(--bg); color: var(--ink); font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
main { max-width: 600px; margin: 0 auto; }
h1 { margin: 0 0 20px; font-size: 24px; line-height: 1.25; font-weight: 600; letter-spacing: -.015em; }
p { margin: 0 0 16px; }
a { color: inherit; text-underline-offset: 3px; }
.muted { color: var(--muted); }
:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
@media (max-width: 600px) { body { padding-top: 48px; } }
</style>
</head>
<body>
${body}
</body>
</html>`;

const who = `<p class="muted">Made by <a href="https://makors.xyz">makors</a>. Something wrong? <a href="mailto:makors@discern.computer">makors@discern.computer</a></p>`;

export const homePage = (domain) => page(domain, `<main>
<h1>${domain}</h1>
<p>This is a joke. It takes ordinary links and makes them look terrible.</p>
<p>There is no casino, no parcel, no prize and no late uncle. Nothing here asks you to sign in, pay or download anything.</p>
<p>To see where a link goes without opening it, add a <b>+</b> to the end.</p>
${who}
</main>`);

export const missingPage = (domain) => page("Nothing here", `<main>
<h1>Nothing here</h1>
<p>This link looks like a scam, but it is only broken. <a href="https://${domain}/">What is this?</a></p>
</main>`);

export const previewPage = (domain, target) => page("Where this goes", `<main>
<h1>Where this goes</h1>
<p style="word-break: break-all"><a href="${escape(target)}" rel="noreferrer">${escape(target)}</a></p>
<p class="muted">It only looked like a scam. <a href="https://${domain}/">What is this?</a></p>
</main>`);

/**
 * What preview bots, link scanners and very old browsers get. It has no title,
 * description or picture for a chat to show, but it is honest about the target.
 */
export const plainPage = (target) => page("", `<main>
<p>This link goes to <a href="${escape(target)}" rel="noreferrer" style="word-break: break-all">${escape(target)}</a></p>
</main>`);

export const adminPage = (domain) => page("Make a link shady", `<style>
form { display: flex; gap: 6px; padding: 6px; background: var(--field); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 1px 2px #0000000d; }
form:focus-within { border-color: var(--muted); }
input, select, button { font: inherit; color: inherit; background: none; border: 0; border-radius: 7px; }
input { flex: 1; min-width: 0; padding: 8px 10px; }
input:focus-visible { outline: none; }
input::placeholder { color: var(--muted); }
select { padding: 8px; color: var(--muted); cursor: pointer; background: var(--field); }
button { padding: 0; cursor: pointer; }
.go { padding: 8px 16px; background: var(--ink); color: var(--bg); font-weight: 500; }
#note { margin: 12px 0 0; color: #c0262d; }
#note:empty { display: none; }
#made { margin-top: 32px; }
#made a { font: 26px/1.3 "Times New Roman", Times, serif; color: var(--link); text-decoration: underline; word-break: break-all; }
#made button { display: block; margin-top: 14px; padding: 7px 14px; border: 1px solid var(--line); font-weight: 500; }
#made button:hover { border-color: var(--muted); }
#list { margin: 56px 0 0; padding: 0; list-style: none; }
#list li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 0 16px; padding: 12px 0; border-top: 1px solid var(--line); font-size: 14px; }
#list .to { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#list .link { grid-column: 1 / -1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--muted); text-decoration: none; }
#list .link:hover { color: var(--link); text-decoration: underline; }
#list button { color: var(--muted); }
#list button:hover { color: var(--ink); }
@media (max-width: 600px) { form { flex-wrap: wrap; } input { flex-basis: 100%; } select { flex: 1; } }
</style>
<main>
<h1>Make a link shady</h1>
<form id="form">
<input type="text" id="target" aria-label="Normal link" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste a normal link" autofocus required>
<select id="kind" aria-label="Kind">
<option value="surprise">Surprise me</option>
${Object.entries(KINDS).map(([key, { label }]) => `<option value="${key}">${label}</option>`).join("\n")}
</select>
<button class="go">Make</button>
</form>
<p id="note" role="status"></p>
<div id="made"></div>
<ul id="list"></ul>
</main>
<script>
const $ = (id) => document.getElementById(id);
const el = (tag, props, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };

async function call(method, body) {
    const response = await fetch("/admin/links", { method, headers: body && { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "That did not work. Reload and try again.");
    return data;
}

async function copy(link, button) {
    try { await navigator.clipboard.writeText(link); button.textContent = "Copied"; }
    catch { button.textContent = "Select it to copy"; }
    setTimeout(() => { button.textContent = "Copy"; }, 1500);
}

function copyButton(item) {
    const button = el("button", { type: "button", textContent: "Copy" });
    button.onclick = () => copy(item.link, button);
    return button;
}

const shadyLink = (item, className) => el("a", { className, href: item.link, target: "_blank", rel: "noreferrer", textContent: item.link });

function row(item) {
    const remove = el("button", { type: "button", textContent: "Delete" });
    const to = item.target.replace(/^https?:\\/\\//, "").replace(/\\/$/, "");
    const entry = el("li", {},
        el("span", { className: "to", textContent: to + (item.opens ? " \u00b7 " + item.opens + (item.opens === 1 ? " open" : " opens") : ""), title: item.target }),
        copyButton(item), remove, shadyLink(item, "link"));
    let armed = false;
    remove.onclick = async () => {
        if (!armed) {
            armed = true;
            remove.textContent = "Sure?";
            setTimeout(() => { armed = false; remove.textContent = "Delete"; }, 3000);
            return;
        }
        try {
            await call("DELETE", { id: item.id });
            entry.remove();
            if ($("made").dataset.id === item.id) $("made").replaceChildren();
        } catch (error) { $("note").textContent = error.message; }
    };
    return entry;
}

$("form").onsubmit = async (event) => {
    event.preventDefault();
    $("note").textContent = "";
    try {
        const item = await call("POST", { target: $("target").value, kind: $("kind").value });
        const button = copyButton(item);
        $("made").dataset.id = item.id;
        $("made").replaceChildren(shadyLink(item, ""), button);
        $("list").prepend(row(item));
        copy(item.link, button);
    } catch (error) { $("note").textContent = error.message; }
};

call("GET").then(({ links }) => $("list").append(...links.map((item) => row(item))))
    .catch((error) => { $("note").textContent = error.message; });
</script>`);
