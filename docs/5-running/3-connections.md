# 3. Every connection, from the phone to the server and back

For anybody who works on the system. Part 1 is the list. Part 2 shows the order in which one page and one order use them. Part 3 tests each one with a command. Part 5 is the daily work on your own PC.

Names used here: `thezeroapp.store` is our address, `crumbstudio` a shop.

## 1. The list

**Into the server**

| # | From | To | How | Who proves what | If it fails |
|---:|---|---|---|---|---|
| 1 | Phone | Name office | DNS | | Page not found. Nothing we can see |
| 2 | Phone | Front door (Caddy) | HTTPS, 443. Port 80 only sends to 443 | Certificate proves it is us | Browser tries again |
| 3 | Front door | Server | HTTP, 127.0.0.1:8787 | Only reachable on the same computer | Waits up to 20 seconds, for example during a restart. Then our page "Back in a moment", which asks again by itself |
| 4 | Phone | Server, **live line** | Through 2 and 3, stays open (server-sent events, address `/api/live`) | Cookie, or the secret link | The browser opens it again by itself, and asks for what it missed |
| 5 | Meta | Server | `POST /api/meta`, for Instagram, Facebook and WhatsApp | Signature `X-Hub-Signature-256`, made with our app secret | Meta tries again for 36 hours, WhatsApp 7 days |
| 6 | Cashfree | Server | `POST`, the payment news | Signature with a time and a shared secret | The worker asks Cashfree after a minute |
| 7 | Front door | Server | `GET /internal/domain?domain=…` | Only from the same computer | No certificate for a seller's own domain |
| 8 | Checker outside | `/health`, `/health?worker` | HTTPS, every 5 minutes | | Two failures: email |

**Inside the server**

| # | From | To | How | Who proves what | If it fails |
|---:|---|---|---|---|---|
| 9 | Server | Database | Socket, at most 10 lines | The Linux user `app_user`. No password exists | "This does not work for a moment", and the open page asks again by itself. Alarm "open" |
| 10 | Worker | Database | The same, at most 10 lines | The same | Alarm "worker" |
| 11 | Database | Server and worker | "Something new", over line 9 and 10 (`LISTEN`) | | The worker also looks by itself every few seconds |
| 12 | Server, worker | Small AI models | HTTP, 127.0.0.1:8090, 8091, and 8092 for the voice | Only on the same computer | Replies read words only. Alarm "ai" |
| 13 | Watcher | Database, server | Socket as `watcher`, and 8787 | May read counts only | The job cries by email |

**Out of the server**

| # | From | To | How | Who proves what | If it fails |
|---:|---|---|---|---|---|
| 14 | Worker | Meta | HTTPS `graph.facebook.com` | The shop's own key, locked in our database | Later again. If nobody knows whether it arrived: never twice |
| 15 | Server, worker | Cashfree | HTTPS | Our Cashfree key | Later again. 8 tries for a refund |
| 16 | Database | Store in Mumbai | HTTPS, each 5 minutes | The server's role at AWS | Alarm "stream" |
| 17 | Store in Mumbai | Store in Hyderabad | AWS does it | Role | Look once a month |
| 18 | Watcher, jobs | Email | AWS SNS | The server's role | The checker outside still works |
| 19 | Front door | Certificate office | HTTPS | Our address answers | Tries again for 30 days before the end |

**The road for a new version**

| # | From | To | How | Who proves what | If it fails |
|---:|---|---|---|---|---|
| 20 | Your PC | GitHub | `git push`, HTTPS | Your GitHub sign-in | Nothing is lost, it is still on the PC |
| 21 | GitHub | AWS | A key for one hour (OIDC) | The name of our project and the branch `main` | The release stops |
| 22 | GitHub | Store, then server | The package, and the order "release" through AWS. **No SSH, no port 22** | Fingerprint of the package | Nothing was touched |
| 23 | You | Server | AWS Session Manager, in the browser | Your AWS sign-in | |

## 2. The order of things

**A buyer opens a shop and pays**

```mermaid
sequenceDiagram
  participant P as Phone
  participant C as Front door
  participant A as Server
  participant D as Database
  participant K as Cashfree
  participant W as Worker
  P->>C: 1, 2 GET /crumbstudio
  C->>A: 3
  A->>D: 9 Which shop? Its items
  A-->>P: The page, then its pictures
  P->>C: 2 POST order
  C->>A: 3
  A->>D: 9 Price again, place kept
  A->>K: 15 Open a payment
  A-->>P: Where to pay
  P->>K: Pays
  K->>A: 6 Paid, signed
  A->>D: 9 Kept becomes booked
  D-->>A: 11 Something new
  A-->>P: 4 You are booked
  D-->>W: 11 Something new
  W->>D: 10 Takes the alert
  W->>W: To the seller, by connection 14
```

**A message from Instagram**

```mermaid
sequenceDiagram
  participant M as Meta
  participant A as Server
  participant D as Database
  participant W as Worker
  participant L as Small models
  participant S as Seller's phone
  M->>A: 5 News, signed
  A->>D: 9 Saved once
  A-->>M: 200, at once
  W->>D: 10 Takes the next one
  W->>L: 12 What does it mean?
  W->>D: 10 Reply is ready
  D-->>A: 11
  A-->>S: 4 A reply waits
  S->>A: 2, 3 Send
  A->>D: 9 Into the waiting line
  W->>M: 14 After 10 seconds
```

**The order in which programs start:** database, small models, worker, server, front door. They may start in any order, because each one waits and tries again. After a restart of the computer nothing has to be done by hand.

## 3. Test each one

In this order. The first one that fails is the place to look.

**From your PC**

| # | Command | Good |
|---:|---|---|
| 1 | `Resolve-DnsName thezeroapp.store -Type A -Server 1.1.1.1` | Our address |
| 2 | `curl.exe -sSI https://thezeroapp.store` | `200` |
| 2 | `curl.exe -sSI http://thezeroapp.store` | `301` or `308`, to https |
| 3, 9 | `curl.exe -sS https://thezeroapp.store/health` | `{"ok":true}` |
| 10 | `curl.exe -sS "https://thezeroapp.store/health?worker"` | `{"ok":true}` |
| 2 | `curl.exe -sSI https://seller.thezeroapp.store` | `200` |
| 7 | `curl.exe -sS -o NUL -w "%{http_code}" https://thezeroapp.store/internal/domain` | `404`: closed from outside |
| 5 | `curl.exe -sS -o NUL -w "%{http_code}" -X POST -d "{}" https://thezeroapp.store/api/meta` | Not `200`: news without a signature is refused |
| 23 | `Test-NetConnection thezeroapp.store -Port 22` | `TcpTestSucceeded : False` |

**On the server** ([how to get there](#4-getting-on-the-server))

```bash
systemctl is-active caddy postgresql@18-main thezeroapp-server thezeroapp-worker thezeroapp-ai
```

Five times `active`.

| # | Command | Good |
|---:|---|---|
| 3 | `curl -sS http://127.0.0.1:8787/health` | `{"ok":true}` |
| 9 | `sudo -u app_user psql -d thezeroapp -c "select count(*) from stores"` | `0`. **Not the real number:** the wall between shops works |
| 9 | `sudo -u postgres psql -d thezeroapp -c "select count(*) from stores"` | The real number |
| 10 | `sudo -u postgres psql -d thezeroapp -c "select part, now() - at as ago from beats"` | `worker`, under 90 seconds |
| 12 | `for p in 8090 8091 8092; do curl -sS http://127.0.0.1:$p/health; echo; done` | `{"status":"ok"}` three times |
| 14 | `curl -sS -o /dev/null -w "%{http_code}\n" https://graph.facebook.com` | Any number but `000` |
| 16 | `sudo -u postgres pgbackrest --stanza=main check` | Nothing, or "completed successfully" |
| 17 | `aws s3api get-bucket-replication --bucket thezeroapp-…` | `Enabled` twice. Run it in AWS CloudShell, the server may not ask |
| 18 | `sudo systemctl start thezeroapp-cry@test` | An email |
| 13 | `sudo systemctl start thezeroapp-watch; sudo tail -1 /var/lib/thezeroapp/numbers/minutes.jsonl` | A line of now |

**With real accounts:** write "hello" to a connected shop from another phone. It must stand in the inbox within seconds (5, 9, 11, 4). Answer it (14).

## 4. Getting on the server

AWS page, region Mumbai, **EC2, Instances**, tick `thezeroapp`, **Connect, Session Manager, Connect**. A black window opens in the browser. No password, no key, and AWS writes down who was there.

| You want | Command |
|---|---|
| What did the server say? | `sudo journalctl -u thezeroapp-server -n 50 --no-pager` |
| And the worker? | `sudo journalctl -u thezeroapp-worker -n 50 --no-pager` |
| The front door? | `sudo journalctl -u caddy -n 50 --no-pager` |
| Start one again | `sudo systemctl restart thezeroapp-worker` |
| Which version runs? | `readlink /opt/thezeroapp/current` |
| The last releases | `sudo tail -5 /var/lib/thezeroapp/numbers/releases.jsonl` |
| Is there room? | `df -h /; free -m` |
| What has waited longest? | `sudo -u postgres psql -d thezeroapp -c "select * from system_now()"` |
| Copies | `sudo -u postgres pgbackrest --stanza=main info` |

**Never on the server:** change a file under `/opt/thezeroapp`, change the database by hand, copy messages to your PC. The next release would not know about it.

## 5. Daily work on your own PC

| Step | Command |
|---|---|
| 1. Newest state | `git switch main` then `git pull` |
| 2. Own branch for one task | `git switch -c what-it-is` |
| 3. Parts | `npm ci` |
| 4. Start | `npm run try`, and it prints the addresses. It uses a database on your own PC, never the real one |
| 5. Work, small steps | |
| 6. Check | `node ops/check-release.mjs project`, `npm run check`, `npm test` |
| 7. Save | `git add` the files you mean, `git commit -m "feat(orders): …"` |
| 8. To GitHub | `git push -u origin what-it-is`, open a pull request, fill in the list |
| 9. Green? Join | Into `main`. The branch is deleted |
| 10. Release | [Guide 2](2-how-a-release-works.md) |
