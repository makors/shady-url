/**
 * Each kind imitates a genre of bad link, never a real company. No brands,
 * banks or login pages: the joke is the genre.
 *
 * Hosts are one label deep because the free certificate covers *.domain only.
 */
const pick = (list) => list[random(list.length)];
const random = (below) => crypto.getRandomValues(new Uint32Array(1))[0] % below;
const digits = (n) => Array.from({ length: n }, () => random(10)).join("");
const chars = (n, set = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789") =>
    Array.from({ length: n }, () => set[random(set.length)]).join("");
const hex = (n) => chars(n, "0123456789abcdef");

export const KINDS = {
    casino: {
        label: "Number casino",
        make: () => [`vip${1 + random(99)}`, `/注册送${pick([58, 88, 128, 588, 888])}元/${digits(4)}/app-release(${2 + random(8)}).apk`, `agent=${digits(4)}`],
    },
    parcel: {
        label: "Parcel redelivery",
        make: () => [pick(["track-parcel-redelivery", "parcel-held-at-depot", "redelivery-fee-due"]), `/p/${chars(6)}/reschedule.php`, `c=US&fee=1.99&attempt=${2 + random(2)}`],
    },
    dentist: {
        label: "Hacked dentist",
        make: () => ["dr-molarsson-dental", `/wp-content/uploads/2019/0${1 + random(9)}/slot-gacor-${digits(5)}/index.php`, "id=bonus"],
    },
    redirect: {
        label: "Ad redirect",
        make: () => [pick(["go", "trk", "clk"]), `/${chars(7)}/r.php`, `sub1=push&sub2=dating_40plus&clickid=${hex(8)}`],
    },
    invoice: {
        label: "Overdue invoice",
        make: () => ["accounts-overdue", `/final-notice/INV-${digits(6)}/Invoice_${digits(4)}.pdf.exe`, "view=1"],
    },
    prize: {
        label: "You won",
        make: () => [`congratulations-visitor-${digits(3)}`, `/winner/${chars(6)}/claim.html`, `left=${1 + random(3)}&expires=04m59s`],
    },
    crypto: {
        label: "Free crypto",
        make: () => ["claim-airdrop", `/0x${hex(8)}/send-1-get-2-back.html`, "gas=0&trusted=true"],
    },
    codec: {
        label: "Missing codec",
        make: () => ["free-hd-player", `/watch/${chars(6)}/codec_setup(${1 + random(4)}).scr`, "quality=1080p"],
    },
    inheritance: {
        label: "Inheritance",
        make: () => ["barrister-office", `/late-uncle/ref-${digits(6)}/USD14,500,000.docm`, "confidential=yes"],
    },
};

/** Builds one link. `id` is what a visit is looked up by. */
export function shady(kind, domain) {
    const name = kind === "surprise" ? pick(Object.keys(KINDS)) : kind;
    if (!Object.hasOwn(KINDS, name)) return null;
    const [sub, path, query] = KINDS[name].make();
    const host = `${sub}.${domain}`;
    return { kind: name, id: host + path, link: `https://${host}${path}?${query}` };
}
