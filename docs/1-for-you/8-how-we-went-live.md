# How we went live, and what is behind it

Your learning book. It tells what we did on 2 January 2027 to put the app on a real server, why, and what people who do this for a living know about it. Read it from top to bottom once. Later use it to look things up.

The exact fields and commands stand in the [first setup](../5-running/1-first-setup.md). Other words: [words used here](7-words.md).

## The whole picture

```mermaid
flowchart LR
  PC["Your PC<br/>the code is written"] -->|git push| GH["GitHub<br/>keeps the code, tests it, packs it"]
  GH -->|"borrowed right, one hour"| S3["S3<br/>keeps the package and the copies"]
  GH -->|"take this version"| SSM["Systems Manager<br/>the inside door"]
  SSM --> SRV["Server (EC2)<br/>front door, app, worker, database, small AI models"]
  S3 --> SRV
  B["Buyer's phone"] -->|https| SRV
```

A website is a program on a computer that is always on and always has the same address. Everything below is only about four questions:

1. **Where does it run?** The server.
2. **How does new code get there?** The release.
3. **Who may do what?** The rights.
4. **What if something breaks?** Copies, alarms, and going back.

## Step 1. Clean up the old demo

**What we did.** In Lightsail we deleted the old server, and then its fixed address.

**Why.** An old server costs money and can be attacked, also when nobody uses it.

**What is behind it**

- **Lightsail and EC2** are two shops of the same company. Lightsail is simple, with a fixed price. EC2 is the real toolbox: rights, templates, alarms. We moved to EC2 for these.
- **A server and its address are two things.** Delete the server, and the address stays. AWS can charge for an address that nobody uses.

**Remember:** after deleting, look again for what stays behind: addresses, disks, snapshots, storage.

## Step 2. Choose the plan

**What we did.** We read the page of the paid plan and did not press the button. The test runs on the free plan.

**What is behind it**

- The free plan pays from a credit of 100 dollars. Our server takes about 23 dollars a month from it.
- The free plan allows only some server sizes. We had planned `t3a.small`. It is not on the list, `t3.small` is. Both have 2 GB of memory.
- **How to read a size:** `t3.small` is family `t`, generation `3`, size `small`. `t3a` is the same with a cheaper AMD processor.
- **The `t` family saves up speed.** While it is quiet it collects points, and when it is busy it spends them. We set it to `standard`: without points it gets slower. The other setting, `unlimited`, stays fast and sends a bill.

**Remember: the free plan ends on 20 February 2027, or earlier when the credit is used up.** Change to the paid plan before that, or AWS closes the account with the site in it.

## Step 3. An address without buying a domain

**What we did.** We used sslip.io. If the server has the number `1.2.3.4`, then `1.2.3.4.sslip.io` leads to it.

**What is behind it**

- **DNS is the phone book of the internet.** People type a name, computers need a number. An `A` record is one line in that book: this name has this number.
- sslip.io is a phone book with a trick: the number already stands in the name.
- Any word in front works too, so we have `seller.` and `desk.`. That is called a subdomain.
- **HTTPS, the lock sign,** needs a certificate: a paper that says "this server really owns this name". Our front door asks for one by itself at Let's Encrypt, which is free, and renews it by itself.

**Remember:** it is good for a test. For real shops you want your own domain: you own it, people trust it, and it does not depend on a free service of somebody else.

## Step 4. Push the code

**What we did.** Three changed files went from your PC to GitHub.

**What is behind it**

- **Git** keeps every version of every file. A **commit** is one saved step with a sentence that says why. **Push** sends the commits to GitHub.
- After each push GitHub runs all our tests on a fresh computer. That is called **CI**. It finds the famous "but it works on my PC". It happened to us: one test needed a folder that existed only on your PC.
- **Look at what goes out before each push.** What was public once stays public, also when you delete it later. Robots search GitHub for keys all day.

## Step 5. The connection between GitHub and AWS

**What we did.** We started the release once, on purpose too early. It stopped and showed a name like `repo:you@123/project@456:ref:refs/heads/main`. This name went into the AWS template. Later the template gave us a role, and we wrote it at GitHub as `AWS_ROLE`.

**What is behind it**

- The old way: make an AWS key and store it at GitHub. If it leaks, a stranger has your account, for as long as the key lives.
- Our way is called **OIDC**. GitHub shows AWS a signed letter: "I am this project, on this branch." AWS looks at the name in the letter and lends a right for a short time. There is no key that could leak.
- The name contains numbers, because a project can be renamed and somebody else could take the old name. The numbers never change.
- A **role** is a uniform with rights. Whoever may wear it can do exactly these things. GitHub may only bring a package, start our release, and read how it went.

**Remember:** give each helper, person or program, only the rights the work needs. Professionals call it **least privilege**.

## Step 6. The template

**What we did.** In CloudFormation we uploaded [production.yml](../../ops/aws/production.yml), filled in 8 fields and pressed Submit. Four minutes later everything stood.

**What is behind it**

- This is **infrastructure as code**. The server is not clicked together by hand, it is written down. You can read it, compare it, and build it again.
- Everything that one template builds is a **stack**. AWS finds the right order by itself. In the list of events you could see it: first rights and storage, then the server, then the address on the server.
- **If one part fails, all of it is rolled back.** We also chose "Delete all newly created resources", so no half-built server stays and costs money.
- The tick "might create IAM resources" is a warning: this template hands out rights. Read a template of a stranger before you tick it.

**What was built**

| Part | In plain words | What to know |
|---|---|---|
| Server (EC2) | The computer, in Mumbai | Close to your buyers, so pages are fast |
| Disk (EBS) | 30 GB, encrypted | It stays when the server is deleted by accident |
| Address (Elastic IP) | The fixed number | Without it the number can change when the server is stopped |
| Door (security group) | Only 80 and 443 are open, for web pages | There is no sign-in from the internet. Most attacks look for that one first |
| Storage (S3) | Packages and copies | Private, and a deleted file stays for 30 more days |
| Alarms (SNS) | Sends emails | Works only after you click "Confirm subscription" |
| Bill warning (Budgets) | At 50, 80 and 100 percent of 30 dollars | **It warns. It does not stop anything** |
| Look from outside (Lambda) | A tiny program that asks: are you there? | A dead server cannot say that it is dead, so somebody else has to look |

## Step 7. Check, do not hope

**What we did.** We looked if the server runs, if it is online for the inside door, if its start went without a fault, and if closed doors are really closed.

**What is behind it**

- "Created" does not mean "works". Each layer is checked on its own: first the computer, then the network, then the program, then the page.
- A door that does not answer can be right. Port 22 (sign-in) and 5432 (database) must not answer from outside. Ports 80 and 443 answer only when the front door program is there.

## Step 8. The release

**What we did.** GitHub, Actions, Release, version `v1.0.0`. Nothing goes to the server by itself: typing the version and pressing the button is your yes.

**What happens then**

| | Where | What |
|---|---|---|
| 1 | GitHub | Runs all tests. One red test, and it ends here |
| 2 | GitHub | Makes one package and takes its fingerprint |
| 3 | S3 | Keeps the package |
| 4 | Server | Takes it and compares the fingerprint. A package that was changed on the way is refused |
| 5 | Server, only the first time | Installs PostgreSQL, Node, the front door (Caddy) and the small AI models |
| 6 | Server | Makes the secret keys by itself and puts them into AWS's safe, the Parameter Store |
| 7 | Server | Changes the database, then starts the new version |
| 8 | Server | Looks for three minutes if all is well. If not, the old version comes back by itself |
| 9 | GitHub | Puts the mark `v1.0.0` on the code |

**What is behind it**

- **A fingerprint (SHA-256)** is a short number made from a file. Change one letter, and the number is a different one.
- **Version numbers:** in `v1.2.3` the last number is a repair, the middle one something new, the first one a big change.
- **Planned releases only Monday to Thursday before 4 pm.** If something breaks, you want people awake and time to repair it. `repair` is for accidents.
- **Database changes only add things.** So the old version still works while the new one starts, and you can go back.
- **The worker is a program of its own.** It does what may take time: messages, refunds, reminders. So a slow bank does not make your pages slow.

### The first try stopped, and that is normal

The release stopped after two and a half minutes on the server. The database, the copies to S3, the AI models and the secret keys were ready. The front door did not start.

**How the cause was found.** This is the way for every fault:

1. Read the **last lines** of the release at GitHub. They said: `Job for caddy.service failed`.
2. Ask the program itself. On the server, its diary said: it cannot open the file `visits.log`.
3. Look at the file. It belonged to `root`, the main user. The front door runs as the user `caddy`, and may not write there.
4. Ask why. Our setup checks the settings as `root`, and this check makes the file.

**What is behind it**

- On Linux every file has an owner, and every program runs as a user. "Permission denied" nearly always means: the wrong user made the file.
- Programs do not run as `root`, on purpose. If somebody breaks into the front door, they can only do what `caddy` may do.
- The repair was one line: give the file to `caddy`. The more important part is the **new test**: GitHub now really starts the front door each time, so this fault cannot come back unseen.
- **Session Manager** opens the command line of the server in the browser. It needs no password and no open port, and AWS writes down who used it.

<!-- RESULT -->

## What went wrong, and what it teaches

Nobody has a day without these. The difference is to notice them.

| What happened | What it teaches |
|---|---|
| The address looked deleted, and was still there | Look again after every deletion |
| The planned server size was not allowed on the free plan | Check the limits before you build, not after |
| AWS sells no domain on the free plan | A wall can be a question: do we need this now? We did not |
| A click went next to the button, and nothing started | After every action ask: did it really happen? |
| A test was green on your PC and red at GitHub | Your PC hides things. Only a fresh computer tells the truth |
| The file of the front door had a fault that no test had seen | Let the real program check its own file. Now GitHub does that each time |
| The check read the settings but never started the program | "The file is right" and "it runs" are two things. Test the second one |
| The new test found a second fault: with the app down, the app's own pages got an empty answer, not "We are back in a moment" | Test the bad day too, not only the good one. And when a test is red, do not release "just this once" |

## Rules worth keeping

1. Never put a password or a key into code, a chat or an email.
2. Turn on the second sign-in step for AWS, GitHub, the domain shop, and your email. **Your email first:** who has it can reset all the others.
3. Look before you delete. Ask: is there a copy, and does it really come back?
4. A copy counts only after you have brought it back once.
5. Change one thing at a time. Then you know what broke it.
6. Before you change something, know how to go back.
7. Look at the bill once a week, until you know what is normal.
8. Everything that exists costs money or can be attacked. Delete what you do not need.

## Try it yourself

These only look. They change nothing.

| Look at | Where |
|---|---|
| Everything that was built | AWS, Mumbai, CloudFormation, `thezeroapp`, Resources |
| The order in which it was built | The same place, Events, from the bottom to the top |
| The address of the server | The same place, Outputs, `PointYourDomainHere` |
| If the server runs | EC2, Instances |
| How much credit is left | Billing and Cost Management, Credits |
| What a release did | GitHub, Actions, Release, the newest line |

**A good exercise:** open [production.yml](../../ops/aws/production.yml) next to the list of Resources, and find each part in both.

## Words from this page

| Word | In plain words |
|---|---|
| Region | A city with data centres of AWS. Ours is Mumbai, `ap-south-1` |
| Instance | One rented server |
| Image (AMI) | The ready disk a new server starts with. Ours is Ubuntu 24.04 |
| Port | A numbered door of a computer. 443 is for safe web pages |
| IAM | The part of AWS that says who may do what |
| ARN | The full name of one thing at AWS |
| Deploy, release | To bring a new version to the server |
| Rollback | To go back to the version before |
| Front door, reverse proxy | The program that takes every visitor and passes them to the app. Ours is Caddy |
| Log | The diary of a program. The first place to look when something breaks |
| Downtime | The time in which the site does not answer |

Next: [how a release works](../5-running/2-how-a-release-works.md), in more detail.
