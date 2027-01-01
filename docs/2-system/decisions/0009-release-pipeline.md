# 0009. How a new version reaches the real server

**State:** proposed, needs the founder's yes. The files are written and partly tested, nothing runs yet.

**Why now:** the founder asked for a pipeline with numbers, for the real site only.

**Decision**

1. Tests run on GitHub for every change. A release runs the same tests again.
2. A release starts only when a person types the version. GitHub's "approval by a second person" [is not in the small plans for private projects](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments), so typing the version is the approval.
3. GitHub holds no AWS key. It gets one that lives for an hour, and may start exactly one thing: our release.
4. The server takes only a package with the right fingerprint, and only if no demo part is inside.
5. Database first, then the new version, then three minutes of looking. If it is not well, the version before comes back by itself.
6. One server, as in the plans. Nobody can sign in to it from the internet.
7. Our own small numbers page and alarms. No paid watching service.

**We give up:** a second person's approval by GitHub, releases without the 2 to 10 seconds of restart (the front door lets visitors wait in that time), and nice extras of paid services.

**Look again when:** a second person works on the code, or a second server comes.
