# ShadierURL

May or may not put you on an FBI watchlist.

It turns a normal link into one that looks like a scam. The link still goes to the normal place.

![Turning typing.com into an overdue invoice that ends in .pdf.exe](docs/make.png)

Live at [77231982.win](https://77231982.win). Only I can make links there, so real scammers can't use it.

## What you get

- **Nine kinds of shady**, including parcel redelivery, number casino, hacked dentist and late uncle.
- **No spoilers.** Chat previews don't show the real page's title or picture.
- **A way to check.** Add `+` to the end of any link to see where it goes.

![The check page, showing that the link goes to typing.com](docs/check.png)

## Run it

It's a Cloudflare Worker with a D1 database, in [`worker`](worker). For your own copy, change the domain, database and Access settings in `worker/cloudflare.config.ts`.

```sh
cd worker
npm install
npm test
npm run deploy
```

New kinds go in `worker/src/kinds.js`. Please don't use real brands, banks or login pages.

The Express app in the root folder is the original 2023 version.

Made by [makors](https://makors.xyz).
