# TheZeroApp

Sellers on WhatsApp and Instagram get a page, a calendar and one inbox. The AI prepares, the seller taps Send.

**This folder is for the real site only.** No demo, no made-up shops. The old folder `pv2` keeps the demo.

## Where to start

| You want | Open |
|---|---|
| To understand it all, in 20 minutes | [What we build](docs/1-for-you/1-what-we-build.md), then follow "Next" |
| To know what is built and what comes next | [Order of work](docs/1-for-you/4-order-of-work.md) |
| To see what waits for you | [Only you can do](docs/1-for-you/6-only-you-can-do.md), [still open](docs/1-for-you/5-decisions.md#still-open) |
| To learn how the site got onto a server, and what is behind it | [How we went live](docs/1-for-you/8-how-we-went-live.md) |
| To see how something happens, step by step | [Maps](docs/3-maps/README.md) |
| To build | [The app as it is built](docs/2-system/architecture.md), then [the system](docs/2-system/README.md) |
| To try it on this PC | `npm ci`, then `npm run try` |
| To draw or build a screen | [Design](docs/4-design/README.md) |
| To put it on the internet and keep it running | [Running it](docs/5-running/README.md) |

## The folder

```
docs/
  1-for-you/      plain words, for the owner
  2-system/       plans, database, reasons
  3-maps/         every sequence
  4-design/       look, words, movement
  5-running/      setup, releases, connections, alarms
src/, server.ts   the app: pages and API
worker/           what happens without a tap
web/              the pages: buyer, seller, our desk
db/changes/       one numbered file for each change of the database
test/             all tests, with a pretend bank, phones and Instagram
ops/              programs for releases, copies, alarms, numbers
.github/          tests and the release button
```

## State on 1 January 2027

| | |
|---|---|
| Documents, plans, maps | Here |
| Release, copies, alarms, numbers page | Written. A first start from the finished package worked on this PC. Never tried on AWS or GitHub |
| The app | **Here, written new.** Bakery and gift shop, orders, UPI, calendar, talks. [What is in it, and what is not](docs/2-system/architecture.md) |
| AI | **Here:** listens for danger in ten languages, and prepares replies in the talk. The seller sends them |
| Offers with codes, a seller's own domain | Here. The domain was tried only on this PC |
| Instagram inbox, automatic replies, flow map | Here, tested with an Instagram that exists only in the tests |
| WhatsApp and Facebook inbox, voice, Cashfree | Not built here yet |
| The real site | Not on the internet |
