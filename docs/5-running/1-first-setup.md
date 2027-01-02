# 1. First setup: every step, in order

From nothing to the first release. Each step says who can do it, the command, and how you know that it worked. **Do not skip a check.** If one fails, stop there.

**You need:** a GitHub account, an AWS account on the paid plan, the domain `thezeroapp.store`, and the app in this folder (step 0 of the [order of work](../1-for-you/4-order-of-work.md)).

```mermaid
flowchart LR
  A["A<br/>Your PC"] --> B["B<br/>GitHub"] --> C["C<br/>AWS"] --> D["D<br/>Domain"] --> E["E<br/>Keys"] --> F["F<br/>First release"] --> G["G<br/>Check all"]
```

## The short road: a test with a few people you know

For the first test you do **not** need Meta, Cashfree or a company. You need these six, in this order:

| | Step | Who | Time |
|---|---|---|---|
| 1 | AWS on the paid plan, with the second sign-in step (C1, C2) | You | 15 minutes |
| 2 | `thezeroapp.store` is yours, and you can change its records. **On 1 January 2027 this name was not switched on anywhere.** Buy it, or look in the place where you bought it | You | 10 minutes |
| 3 | GitHub and the AWS template (B3, C4 to C6). `SecondPlace` = `no` for now, the small server is enough. If the memory alarm comes: [a larger server](4-alarms.md#a-larger-server), 5 minutes | You, with this page | 30 minutes |
| 4 | The domain (D) | You | 10 minutes, then up to an hour of waiting |
| 5 | The first release (F1) and your own way into the desk (F3) | You | 1 hour, mostly waiting |
| 6 | One sign-in link for each tester (F3b) | You | 1 minute each |

**What works then:** shop page, items, orders, talks on our own pages, UPI that the seller confirms, calendar, offers, Excel, the helper. **What does not:** Instagram, Facebook and WhatsApp, messages to phones, paying by card. A buyer orders without signing in. Signing in as a buyer needs a code, so saved items on two phones and "delete my data" wait for Meta.

**Tell the testers** that it is a test, and take only orders you can also bake without the app.

### Without a domain, on the free plan

Your choice of 2 January 2027 for the first test. Steps 1 (only the paid plan) and 2, C3 and D fall away.

| | |
|---|---|
| In C4 | `Domain` = `test`, `ServerType` = `t3.small`, `SecondPlace` = `no` |
| The address | Made from the server's own number: `https://1.2.3.4.sslip.io` for buyers, `https://seller.1.2.3.4.sslip.io`, `https://desk.1.2.3.4.sslip.io`. The number stands in the Outputs as `PointYourDomainHere`. sslip.io is a free service of others: if it is down, the test is down |
| What it costs | Nothing from your card. About 23 dollars a month go from the credit of 100 dollars |
| **When it ends** | **20 February 2027, or when the credit is used up. Change to the paid plan before that (C2), or AWS closes the account with the site in it** |
| Later with the real domain | Buy it and do D. On the server: `sudo sed -i 's/^DOMAIN=.*/DOMAIN=thezeroapp.store/' /etc/thezeroapp/server.env; sudo rm /opt/thezeroapp/setup.done`. Then a release. Old links stop working, and everybody signs in again |
| Throwing the test away | Deleting the stack leaves the server, its address and the copies, on purpose, and they go on costing. Delete these three by hand, in EC2 and S3 |

## A. On your PC

**A1.** Programs: Git, Node 24 and PostgreSQL 18.

```powershell
git --version; node --version; & "C:\Program Files\PostgreSQL\18\bin\psql.exe" --version
```

Good: `v24…` and `18…`.

**A2.** Go to the project.

```powershell
Set-Location C:\Users\priyansu\Downloads\f1
```

**A3.** Is the project clean, and do the tools work?

```powershell
node ops/check-release.mjs project
```

```powershell
node --test "ops/test/*.test.mjs"
```

Good: `The project is clean.` and `fail 0`. The second takes about a minute.

**A4.** With the app here: its parts and its tests.

```powershell
npm ci
```

```powershell
npm run check
```

```powershell
npm test
```

## B. GitHub

**B1. You:** make a new, **private** and empty project on GitHub. No README, no licence file.

**B2.** Bring this folder there. Replace `YOU/PROJECT`.

```powershell
git init -b main
```

```powershell
git add -A
```

```powershell
git status --short
```

Look at the list. No `.env`, no key, no photo of a buyer. Then:

```powershell
git commit -m "The real site: documents, pipeline, tools"
```

```powershell
git remote add origin https://github.com/YOU/PROJECT.git
```

```powershell
git push -u origin main
```

Good: under **Actions**, "Tests" becomes green.

**B3. You:** open **Actions, Release, Run workflow**. Version `v1.0.0`. It stops with a message, and that is right: "Not connected yet. In the AWS template, write this as GitHubName: `repo:…`". Copy that name. On a Friday or after 4 pm, choose `repair` for this one test.

## C. AWS

**C1. You:** sign in with the main account once. Turn on the second sign-in step (MFA). Then work with a normal admin user, not with the main account.

**C2. You:** change to the paid plan. The free one closes the account on 20 February 2027.

**C3. You:** the second place first. In **Account**, turn on the region **Asia Pacific (Hyderabad)**. That can take some minutes. Then **CloudFormation**, region Hyderabad, **Create stack**, upload `ops/aws/second-place.yml`, name `thezeroapp-second`.

**C3b. You:** look first if something of the older demo stands in the way. Open **CloudShell** (the small window sign at the top of the AWS page), region Mumbai. These three only look, they change nothing:

```bash
aws iam list-open-id-connect-providers
```

Good: an empty list. If a line ends with `token.actions.githubusercontent.com`, stop: the template would not go through, because AWS allows this one only once.

```bash
aws ec2 describe-images --region ap-south-1 --image-ids ami-01545e17d67f713fd --query "Images[0].[Name,OwnerId,State]" --output text
```

Good: a name with `ubuntu-noble-24.04-amd64-server`, then `099720109477` (the makers of Ubuntu), then `available`.

```bash
aws cloudformation list-stacks --region ap-south-1 --query "StackSummaries[?StackStatus!='DELETE_COMPLETE'].[StackName,StackStatus]" --output text
```

Good: no `thezeroapp` in it.

**C4. You:** change to the region **Mumbai**. **Create stack**, upload `ops/aws/production.yml`, name exactly `thezeroapp`.

| Field | What you type |
|---|---|
| Domain | `thezeroapp.store` |
| Email | Where alarms go |
| GitHubName | The name from B3 |
| Budget | 30 (dollars a month) |
| SecondPlace | `yes`. On the short road `no`, and C3 waits |
| WatchFromOutside | `no`, for now |
| The rest | Leave it |

Tick "I acknowledge that AWS CloudFormation might create IAM resources".

Good: after about 5 minutes `CREATE_COMPLETE`. The tab **Outputs** shows `PointYourDomainHere` and `Role`.

**C5. You:** open the email from AWS and tap "Confirm subscription". **Without this no alarm reaches you.**

**C6. You:** on GitHub, **Settings, Secrets and variables, Actions, Variables**: new variable `AWS_ROLE` with the value of `Role`. It is not a secret.

## D. The domain

**D1. You:** where the domain was bought, add these records. The value is `PointYourDomainHere`.

| Type | Name | Value |
|---|---|---|
| A | `@` | the address |
| A | `www` | the address |
| A | `seller` | the address |
| A | `desk` | the address |
| A | `*.own` | the address |

**D2.** Does it work? It can take an hour.

```powershell
"thezeroapp.store","www.thezeroapp.store","seller.thezeroapp.store","desk.thezeroapp.store","test.own.thezeroapp.store" | ForEach-Object { "$_ " + (Resolve-DnsName $_ -Type A -Server 1.1.1.1 -ErrorAction SilentlyContinue).IPAddress }
```

Good: the same address five times.

## E. Keys

**You** type them in AWS, never in a file and never in a chat. **Systems Manager, Parameter Store**, region Mumbai, **Create parameter**, type **SecureString**, name `/thezeroapp/production/NAME`.

| NAME | From | Needed for |
|---|---|---|
| `KEY_LINKS`, `KEY_CODES`, `KEY_LOCKS` | Made by the server itself | **Write all three down once and keep them in a safe place.** Without them no buyer's link opens, and you cannot sign in to the desk |
| `META_WHATSAPP_TOKEN`, `META_WHATSAPP_PHONE_ID` | Meta, your app, WhatsApp | Sign-in codes and alerts. **Without them nobody can sign in** |
| `CODES_A_DAY`, `WHATSAPP_A_MONTH`, `WHATSAPP_A_MONTH_FOR_A_SHOP` | You, if the usual 500, 3,000 and 300 do not fit | The most that one day or month can cost. `CODES_A_DAY` counts for buyers, for sellers and for the team, each on its own |
| `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` | Meta, your app, Instagram | Connecting Instagram. Without them the sellers' page says that it is not ready |
| `INSTAGRAM_HELLO` | A word of 16 letters or more that you make up | The same word goes into Meta's page for the news |
| `META_APP_ID`, `META_APP_SECRET` | Meta, your app, Settings, Basic | Connecting Facebook and WhatsApp |
| `META_FACEBOOK_LOGIN`, `META_WHATSAPP_LOGIN` | Meta, Facebook Login for Business, two configurations | The numbers of the two. One that is missing says "not ready yet" on the sellers' page |

**At Meta:** return addresses `https://seller.thezeroapp.store/instagram`, `/facebook` and `/whatsapp`, news address `https://thezeroapp.store/api/meta` for all three, your word from `INSTAGRAM_HELLO`, and for deleting somebody `https://thezeroapp.store/api/meta/delete`. The news to tick:

| For | Tick |
|---|---|
| Page | `messages`, `message_echoes`, `message_edits`, `feed` |
| WhatsApp | `messages`, `smb_message_echoes`, `account_update` |

The keys for Cashfree come with the release that needs them.

A wrong name or a too short value stops the release, before anything is touched. A changed key counts from the next release.

**At Meta**, every message text must be approved before it can be sent. This prints them all, ready to copy:

```powershell
node ops/phone-words.ts
```

## F. The first release

**F1. You:** GitHub, **Actions, Release, Run workflow**, version `v1.0.0`. Monday to Thursday before 4 pm.

The first one takes 15 to 30 minutes, my estimate, because the server is prepared: database, front door. What happens, in this order:

1. All tests.
2. Package, with its fingerprint, to the store.
3. The server takes it, compares the fingerprint, and prepares itself.
4. Settings, database changes, start.
5. Three minutes of looking.
6. The mark `v1.0.0` in Git, and an email to you.

**F2. You:** the password of the numbers page stands in the Parameter Store under `/thezeroapp/ops/password`. The name is `founder`. Open `https://desk.thezeroapp.store/numbers/`.

**F3.** Let yourself in to the desk, with your own number. On the server ([how to get there](3-connections.md#4-getting-on-the-server)):

```bash
sudo bash /opt/thezeroapp/current/ops/server/desk-person.sh +91XXXXXXXXXX act
```

It shows a key once. Type it into an authenticator app. Then open `https://desk.thezeroapp.store`.

**F3b.** As long as Meta has not approved us, no code can be sent. Then make a **sign-in link** for a tester you know, or for yourself at the desk. On the server:

```bash
sudo bash /opt/thezeroapp/current/ops/server/first-link.sh seller
```

It asks for the number, like `+919812345678`, and shows one link. Send it to that person alone: whoever has it can sign in as them. They open it and tap **Sign in**.

| | |
|---|---|
| How long | It works once, for 24 hours |
| Lost, used or too late | Make a new one. The older one ends by itself |
| For the desk | `desk` in place of `seller`, and F3 first. The code from the authenticator app is still needed |
| After signing in | A seller stays signed in for 90 days, the desk for 12 hours. Then a new link is needed |

**F4. You:** CloudFormation, stack `thezeroapp`, **Update**, same template, `WatchFromOutside` = `yes`.

## G. Check everything

Go through [every connection](3-connections.md), from 1 to the end. Then three trials that must work before the first real shop:

- [ ] **Alarm:** stop the worker for 4 minutes. An email comes, and a second one when it runs again.
- [ ] **Going back:** release a small change, then "go back to the version before".
- [ ] **Copy:** `copies.sh practise` shows the right number of shops.

How to get on the server for that: [3, section 4](3-connections.md#4-getting-on-the-server).
