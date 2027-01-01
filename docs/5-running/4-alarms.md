# 4. Alarms, and what to do

The email names the alarm. Find it here. **First open the numbers page**, `https://desk.thezeroapp.store/numbers/`: was there a release just before? Then [go back](2-how-a-release-works.md#going-back) first and search later.

Commands are for the server: [how to get there](3-connections.md#4-getting-on-the-server).

| Order | Alarm | How fast |
|---|---|---|
| 1 | `open`, `site-is-gone`, `danger`, `money`, `worker` | At once, at any hour |
| 2 | `problems`, `messages`, `inbox`, `faults`, `disk`, `stream` | Within an hour |
| 3 | `slow`, `cpu`, `memory`, `replies`, `ai`, `wrong`, `copy` | Today |
| 4 | `practise`, the bill | This week |

An alarm ends after 5 good minutes, and you get a second email. Every alarm that ends is a line on the page.

## open

**The site does not answer for 2 minutes.**

1. `systemctl is-active caddy postgresql@18-main thezeroapp-server`
2. The one that is not `active`: `sudo journalctl -u NAME -n 50 --no-pager`
3. `sudo systemctl restart NAME`
4. Database does not start? `df -h /`. A full disk is the usual reason: [disk](#disk).

## site-is-gone

**The checker outside got no answer twice.** If `open` came too, do that. If only this one came, the server thinks it is well, but nobody reaches it.

1. Is the address right? [Connection 1](3-connections.md#3-test-each-one).
2. AWS, EC2: is the server running, both checks green? If not: **Instance state, Reboot**.
3. The certificate: `sudo journalctl -u caddy -n 50 --no-pager`
4. The server does not come back in 15 minutes: [new server](5-copies.md#the-whole-server-is-gone).

## worker

**No replies, alerts and refunds for 3 minutes.** Buyers can still order.

1. `sudo journalctl -u thezeroapp-worker -n 50 --no-pager`
2. `sudo systemctl restart thezeroapp-worker`
3. Nothing is lost: the work waits in the database.

## danger

**Somebody feels ill or may be in danger, and the shop has not answered for 10 minutes.** Call the shop now.

1. Open the desk. "danger open" says how many. The shop's own phone rang already, also at night.
2. Call the owner. Ask them to read the message and to call the buyer at once. The talk has calm words ready, with the numbers 14416 and 112.
3. More than one buyer of the same shop is ill: stop the shop on the desk until it is clear what happened.

## money

**A refund did not work.** The buyer still waits for their money.

1. Open the desk. "refunds failed" says how many.
2. Look at the same refund at the bank partner. Most of the time the seller's balance is too small: call them.
3. Then tap **Try the money back again** on the desk. Never change it in the database.

A payment with another amount than the order needs nothing from you: the whole amount goes back by itself, and the buyer reads why.

## problems

**The app wrote down a problem that nobody has looked at.** Open the desk. Each kind stands there once, with how often it came. Looked at and understood: tap **Seen**. What the names mean: [the app says what is wrong](../2-system/architecture.md).

## messages

**A message or alert waits for more than 2 minutes.** `select kind, count(*), min(run_at) from jobs where done_at is null group by 1` shows which kind. All of one kind to Meta: look at [Meta's status page](https://metastatus.com). Otherwise restart the worker.

## inbox

**News from Instagram is not read, or a seller's message to Instagram is not sent, for more than 10 minutes.** The desk shows "news waiting" and "talks not sent". Look at [Meta's status page](https://metastatus.com), then restart the worker. Meta's news is saved already, so nothing is lost.

**Automatic replies do something wrong?** Desk, "Replies, in all shops", **Stop** at "go out by themselves". It stops all shops at once. Comments then go to the sellers.

## replies

**A reply takes more than 5 minutes.** Look at `cpu`. One busy shop, or the models have stopped: `sudo systemctl restart thezeroapp-ai`.

## faults

**More than 2 of 100 pages fail.** A release in the last hour? Go back. Otherwise: `sudo journalctl -u thezeroapp-server -n 100 --no-pager | grep -i error`.

## slow

**5 of 100 pages take over 1 second, for 10 minutes.** `cpu` or `memory` too? Do that. Alone: a slow question to the database. Write down the hour, look at it in daylight.

## cpu

**Over 80% for 10 minutes.** A festival day: the next larger server, [this way](#a-larger-server). An ordinary day: `top`, and see which program.

## memory

**Over 90% for 10 minutes.** `ps aux --sort=-rss | head`. Does one grow for days? Restart it and write it down: it is a fault of ours. All normal: a larger server.

## disk

**Less than 3 GB free.**

1. `sudo du -xh --max-depth=2 /var /opt | sort -h | tail -15`
2. Old versions: `ls /opt/thezeroapp/releases`. Five stay, more should not be there.
3. `sudo journalctl --vacuum-size=200M`
4. Much in `/var/lib/postgresql/18/main/pg_wal`: copies do not go out, see [stream](#stream). **Never delete anything in that folder.**
5. More room: EC2, Volumes, Modify, 50 GB. Then on the server `sudo growpart /dev/nvme0n1 1; sudo resize2fs /dev/nvme0n1p1`. Look at the names with `lsblk` first.

## ai

**A small model does not answer for 2 minutes.** Danger words still ring, and prices and hours are still answered. Less is understood, and more goes to the seller. `sudo systemctl restart thezeroapp-ai`. Killed again and again means too little memory.

## wrong

**3 or more wrong replies were reported today.** Founder's desk, "Replies". The same topic three times after a new model: back to the earlier model there. No restart needed.

## copy

**The last night copy is older than 26 hours.** `sudo /opt/thezeroapp/copies.sh night`, and read what it says.

## stream

**The copy of every few minutes does not go out.** `sudo -u postgres pgbackrest --stanza=main check`. Usually AWS cannot be reached, or the server's role was changed. Until it works, up to a day could be lost.

## practise

**Nobody has opened a copy for 40 days.** `sudo /opt/thezeroapp/copies.sh practise`. A copy that was never opened is only a hope.

## The bill

**50, 80 or 100% of the month's budget.** AWS, **Billing, Bills**: what grew? 50% on the 5th is bad. 50% on the 16th is normal.

## A larger server

CloudFormation, stack `thezeroapp`, **Update**, same template, `ServerType` = `t3a.medium`. The site is closed for about 5 minutes. **Read the list before you confirm:** it must say `Modify` and `Replacement: False` (or `Conditional`) for `Server`. If it says `True`, stop.

## After every alarm of group 1

Five lines in `docs/5-running/alarms/`, one file each: what happened, since when, who was hurt, what ended it, what we change so that it does not come back. An alarm that came three times without anything to do is changed or removed.
