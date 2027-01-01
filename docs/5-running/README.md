# Running it

For the real site only. There is no demo here.

| Guide | When you need it |
|---|---|
| [1 First setup](1-first-setup.md) | Once, from nothing to the first release. Every command, in order |
| [2 How a release works](2-how-a-release-works.md) | Before each new version, and when one must be taken back |
| [3 Every connection](3-connections.md) | Something does not reach something. Each line has a command to test it |
| [4 Alarms](4-alarms.md) | An email has arrived |
| [5 Copies and bringing them back](5-copies.md) | Something is lost |
| [6 Each week and month](6-each-week.md) | Monday morning |

**State on 1 January 2027:** the files are written. The parts that run on this PC are tested. AWS, GitHub and a real Ubuntu server were **not** tried, because those accounts and this project do not exist yet.

## The files behind it

| File | What it does |
|---|---|
| [ci.yml](../../.github/workflows/ci.yml) | Tests for every change |
| [release.yml](../../.github/workflows/release.yml) | The release button |
| [numbers.yml](../../.github/workflows/numbers.yml) | Counts how often tests are green |
| [production.yml](../../ops/aws/production.yml) | Everything we have at AWS |
| [second-place.yml](../../ops/aws/second-place.yml) | The second place for copies, Hyderabad |
| [setup.sh](../../ops/server/setup.sh) | Prepares a server |
| [release.sh](../../ops/server/release.sh) | Puts a version on it, looks after it, takes it back |
| [change-database.mjs](../../ops/change-database.mjs) | Changes the live database |
| [copies.sh](../../ops/server/copies.sh) | Copies, and the way back |
| [watch.mjs](../../ops/numbers/watch.mjs), [page.mjs](../../ops/numbers/page.mjs) | Alarms and the numbers page |
| [check-release.mjs](../../ops/check-release.mjs) | Stops keys, demo parts and broken links |
