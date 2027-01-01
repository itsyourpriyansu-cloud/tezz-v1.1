# 8. Running the system

For the founder and for developers. How to do each of them by hand: [running it](../5-running/README.md).

## 8.1 A new version goes live

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A change is joined into main | It runs well, or the old one is back | numbers page | [46](../2-system/plans/platform/46-four-layers.md), [47](../2-system/plans/platform/47-changes-team-and-cracks.md) | 0 |

```mermaid
sequenceDiagram
  participant H as GitHub
  participant F as Founder
  participant R as Server
  participant D as Database
  participant A as App
  H->>H: Demo parts inside? Keys inside? Types and all tests green?
  F->>H: Presses "Run workflow" and types the version
  H->>R: One package with its fingerprint, over a short-lived key
  R->>R: Same fingerprint? Enough room on the disk?
  R->>D: Safety copy, then the numbered changes
  R->>R: Start the new version
  R->>A: Healthy for some minutes?
  R->>H: Well. Or: the old version is back
  R->>F: One email with the result
```

| If | Then |
|---|---|
| A test is red | It cannot be released |
| The change to the database fails | Nothing was changed, and the old version keeps running |
| The health page is bad | The version from before is put back by itself. The database still fits it |

## 8.2 Change the live database

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A file with the next number is in the release | It is written down as done | none | [47](../2-system/plans/platform/47-changes-team-and-cracks.md) | 4 |

```mermaid
sequenceDiagram
  participant R as Server
  participant D as Database
  R->>D: Take the lock, so only one runs
  R->>D: Which numbers are done?
  D->>R: Up to 0016
  R->>R: Was an old file changed since? Then stop
  R->>D: 0017, wait 3 seconds at most for a busy table
  D->>R: Done, with the file's fingerprint
```

| If | Then |
|---|---|
| A table is busy | Nothing changed. Try again in a quiet hour |
| An old part must go | Two releases later, never in the same one |

## 8.3 An alarm reaches you

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Something is over its limit | It is well again, and written down | A10, numbers page | [46](../2-system/plans/platform/46-four-layers.md) | 3 |

```mermaid
sequenceDiagram
  participant R as Server
  participant F as Founder
  participant X as Checker outside
  R->>R: Every minute: answers, waiting work, money, disk, copies
  R->>F: Email, once when it starts and once when it ends
  X->>R: Every 5 minutes from outside: are you there?
  X->>F: No answer twice: email
  F->>R: Opens the guide for this alarm
```

| If | Then |
|---|---|
| The whole server is dead | The checker outside still tells you |
| An alarm comes three times and you do nothing | Change it or remove it |

## 8.4 A copy, and bringing it back

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| Every few minutes, and every night | A copy was opened and counted | numbers page | [46](../2-system/plans/platform/46-four-layers.md) | 4 |

```mermaid
sequenceDiagram
  participant D as Database
  participant R as Server
  participant F as Founder
  D->>R: Every change, at the latest after 5 minutes
  R->>R: Locked, and sent to a second place in Mumbai
  R->>R: At night: one full copy
  F->>R: Once a month: practise
  R->>R: Opens the copy beside the real one, counts shops and orders
  R->>F: Worked, and how many minutes it took
```

| If | Then |
|---|---|
| The last copy is older than 26 hours | Alarm |
| The server is lost | New server from the setup file, then the copy. Aim: one hour |

## 8.5 A new AI model

| Starts | Ends | Screens | Details | Built in step |
|---|---|---|---|---|
| A new file passed the exam | All shops use it, or the old one is back | A8 | [45](../2-system/plans/platform/45-low-level-designs.md) | 7 |

```mermaid
sequenceDiagram
  participant F as Founder
  participant A as App
  participant D as Database
  participant S as Seller
  F->>A: Use the new one in one shop
  A->>D: 48 hours on trial
  S->>A: This reply was wrong
  F->>A: Good: for all shops. Bad: back to the old one
```

| If | Then |
|---|---|
| More wrong topics than before | It does not get on trial |
| A problem after the switch | The old file is still there. No restart |
