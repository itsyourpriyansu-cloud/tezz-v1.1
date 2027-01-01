# 2. How a release works

```mermaid
flowchart TD
  A["Change joined into main"] --> B["Tests"]
  B --> C{"You press Release<br/>and type v1.3.0"}
  C --> D["Tests again, package,<br/>no demo inside?"]
  D --> E["Server: fingerprint, room,<br/>settings"]
  E --> F["Safety copy,<br/>database changes"]
  F --> G["New version starts"]
  G --> H{"Well for 3 minutes?"}
  H -->|yes| I["Version is marked.<br/>Email: well"]
  H -->|no| J["Old version again.<br/>Email: back"]
  E -->|no| X["Stopped.<br/>Nothing was touched"]
  F -->|no| X
```

## Releasing

1. Is everything joined into `main`, and green?
2. GitHub, **Actions, Release, Run workflow**.
3. Type the next version.

| Change | Number |
|---|---|
| Something was wrong, now it is right | `v1.3.0` to `v1.3.1` |
| Something new | `v1.3.1` to `v1.4.0` |
| Very different for users | `v1.4.0` to `v2.0.0` |

4. Stay for 10 minutes and look at the numbers page.

**When:** Monday to Thursday, before 4 pm. The button refuses other times, except for a repair. Never on the day before a festival: the button does not know festivals, you do.

## Going back

**By itself:** when the site or the worker is not well for three looks in a row in the first 3 minutes.

**By you:** the same button, "go back to the version before". It takes about a minute. The database stays as it is, because changes only add things.

## Changes to the database

1. One file with the next number in `db/changes`. Rules: [db/changes](../../db/changes/README.md).
2. First a release that **adds**. Then a release that **uses** it. The release that **removes** the old thing comes two later.
3. It waits at most 3 seconds for a busy table. Then it stops, and nothing was changed.
4. Before every change a safety copy is made.
5. A file that has run is never edited. The program compares and refuses.

## When it says "stopped"

Nothing was switched. The email says why.

| Words | What to do |
|---|---|
| The settings are not complete | The run on GitHub names the setting. Correct it in the Parameter Store |
| Less than 3 GB is free | [Alarm "disk"](4-alarms.md#disk) |
| A database change did not work | Read the line above it. Correct the file, take a new version number |
| This version was here before | Take the next number |
| The list of database changes is not right | Somebody edited an old file. Put it back |

## The five numbers

The page shows them for the last 30 days. They say if our way of working is healthy, not if a person is good.

| Number | Our goal |
|---|---|
| How often we release | 4 or more in 30 days |
| From finished to released | Under 2 days |
| Releases that caused trouble | Under 15 of 100 |
| Time until it is well again | Under 1 hour |
| Repairs in a hurry | Under 2 a month |

With few releases these numbers jump. Look at them over three months.
