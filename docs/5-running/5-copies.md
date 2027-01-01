# 5. Copies, and bringing them back

## What is copied

| What | How often | Where | How long |
|---|---|---|---|
| Database, every change | At the latest after 5 minutes | Mumbai, then Hyderabad | 30 days |
| Database, whole | Each night at 2:30. Everything on Sundays, otherwise what is new | The same | 30 days |
| Before a release that changes the database | Each time | The same | 30 days |
| Photos, videos, certificates | Every hour | The same | Deleted ones 30 days more |
| Secret keys | At once | AWS's settings store | Until changed |
| `KEY_LINKS`, `KEY_CODES`, `KEY_LOCKS` | Once | **A safe place of yours, too** | Always |
| Code and documents | With every push | GitHub, your PC | Always |

**At most 5 minutes of orders can be lost, photos up to an hour.** Closed for about an hour, my estimate. The practice shows the real number.

**Is it real?** On the first Monday of a month, at 3:15 at night, the server opens the newest copy beside the real database, counts shops and orders, and closes it. The page shows how long that took.

## Something small is gone

Do not bring the whole database back for one shop. It would take back the work of all others.

1. Write down what is missing and when it was last there.
2. Look at the founder's desk and the order's history first. Most things are only hidden.
3. Otherwise a developer opens a copy beside the real one, as `practise` does, and reads the missing lines.

## The database is broken

On the server:

```bash
sudo /opt/thezeroapp/copies.sh bring-back
```

It asks you to type `BRING BACK`. It stops the app, puts the newest copy in place, and brings photos back. Then release the same version again with a new number.

## The whole server is gone

1. AWS, EC2: is it really gone, or only stopped? **Start** it first.
2. CloudFormation, stack `thezeroapp`. The address and the store stay. Ask for help here if you have never done it: a new server needs the old one to be let go of in the template (`DisableApiTermination`).
3. When the new server runs: start the release on GitHub with a new number. It prepares the server, then it says **STOP. This server is empty, but copies of your shops exist.** That is right.
4. On the server: `sudo /opt/thezeroapp/copies.sh bring-back`
5. Start the release again, with the next number.
6. [Test every connection](3-connections.md#3-test-each-one). Order one thing yourself.

**This way was never tried as a whole.** Try it once before the first real shop: [1, part G](1-first-setup.md#g-check-everything).

## Mumbai is gone

Everything in `copies/` and `files/` is in Hyderabad too. A new server there needs the template with another region and another server image. Not prepared, and not tried. I would prepare it at about 100 shops.
