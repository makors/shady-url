import { bindings, defineConfig, triggers } from "cf/config";

const domain = "77231982.win";

export default defineConfig({
    worker: {
        name: "shady-url",
        entrypoint: "./src/index.js",
        compatibilityDate: "2026-12-01",
        // Access protects this domain only, so there is no workers.dev copy.
        workersDev: false,
        previewUrls: false,
        triggers: [
            triggers.fetch({ pattern: `${domain}/*`, zone: domain }),
            triggers.fetch({ pattern: `*.${domain}/*`, zone: domain }),
        ],
        env: {
            DB: bindings.d1({ id: "2d92b07f-a28d-4086-b19d-2e4c6ad6fe0b" }),
            DOMAIN: bindings.text(domain),
            // If either is empty, /admin refuses everyone.
            ACCESS_TEAM_DOMAIN: bindings.text("makors.cloudflareaccess.com"),
            ACCESS_AUD: bindings.text("0380479afb2d4fcc016cb4b9158832b679f81bb81f06b2025976ca88d489554b"),
        },
    },
});
