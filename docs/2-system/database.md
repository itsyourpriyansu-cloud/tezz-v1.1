# All database changes in one place

> **The real tables stand in [`db/changes/`](../../db/changes/0001-people-and-shops.sql)**, written new on 1 January 2027: people and shops, items and photos, orders, money, talks and news, walls, own domains, offers, Instagram with its flows. Below is the list from the plans. Use it for the parts that are still to come: bookings, old talks, training. Names can differ: `outbox` became `jobs` and `alerts`, `reservations` became `day_holds`, `revisions` became `order_changes`, `automations` became `flows`, `automation_runs` became `flow_runs`.

I loaded the ten drafted tables, and the drafted columns of chapters 49 to 52, **together** on our real database design. They fit. No code uses them yet. The columns that chapters describe only in words were not loaded.

| New table | For | Chapter |
|---|---|---|
| `order_work`, `plan_changes`, `date_questions` | Work day, Undo, asking for another date | 51 |
| `automations`, `automation_runs` | Recipes and what they did | 52 |
| `automation_versions`, `automation_posts` | Approved flows, never changed, and which flow has which post | 58 |
| `send_lanes` | A pace for each account | 52 |
| `message_consents` | Who agreed to which messages | 52 |
| `visits`, `time_off` | Several visits, days off | 48 |
| `calendar_links` | Google | 49 |
| Changes with numbers, and limits counted in the database | Safe releases, second server | 47, 44 |

| Existing table | New |
|---|---|
| `orders` | `due_to`, `checked_at`, `needs_approval`, `approved_at`, `moves`. New refund rules `until_work` and `none`, new way `at_buyer` |
| `offerings` | `options`, `food_mark`, `notice_hours`, `booked_by`, `hours`, `done_by`, `confirm`, `day_max` |
| `offering_variants` | `visits`, and the index on `(store_id, offering_id)` |
| `stores` | `cancel_rule`, `handover`, `areas`, `fssai_checked_at`, model on trial |
| `revisions` | `field`, `was`, `becomes`, state `refused` |
| `reservations`, `resources` | `visit_id`, `calendar_event`, `starts_at`; `hours` |
| `tasks`, `time_off` | `at_time`, `minutes`, `note`, `repeats`, `remind_before`; `starts_at` ([54](plans/orders/54-calendar.md#what-is-added-to-the-database)) |
| `outbox`, `webhook_events`, `messages` | `lane`, `urgent`; `account`; `automation_id` |

`offerings.notice_hours` stands in chapters 42 and 50. **It is one column and is made once.**

**Added by 56 and 57**, loaded and tried on 1 January 2027, without the rules that separate shops:

| New | For | Plan |
|---|---|---|
| `kept_names`, `store_domains` | Names in links, own domains | [56](plans/platform/56-addresses-and-own-domains.md#5-precise-design) |
| `person_keys`, `talk_files` | Old talks, locked for each person | [57](plans/messages/57-message-storage-and-training.md#5-tables) |
| `training_consents`, `training_examples`, view `training_ready` | The wall in front of training | [57](plans/messages/57-message-storage-and-training.md#the-wall) |
| `channel_accounts`: `old_chats`, `news_at`, `caught_up_at`. `stores.handle`: new rule | Old chats, catching up, names | 57, 56 |

**Proposed for the notices on top:** table `notices` ([design 15](../4-design/15-notices-on-top.md#7-for-the-build)). The table was not loaded yet. Quiet hours: three columns on `store_members` and the function `is_quiet`, loaded and tried on 1 January 2027.

**Built on 1 January 2027, four files:**

| File | Tables | What the database itself watches |
|---|---|---|
| [`0007`](../../db/changes/0007-own-domains.sql) | `store_domains` | One domain, one shop |
| [`0008`](../../db/changes/0008-offers.sql) | `offers`. An order keeps its offer and its saving. There is no `offer_uses`: uses are counted from the orders | How often an offer was used, under a lock |
| [`0009`](../../db/changes/0009-instagram-and-flows.sql) | `channel_accounts`, `posts`, `comments`, `flows`, `flow_versions`, `flow_posts`, `flow_runs`, `auto_replies`, `outbox`, `lanes`, `meta_news` | One post, one flow. An approved version never changes. Two workers never take the same message. Every line that goes out was written either by a person or by an approved text |
| [`0010`](../../db/changes/0010-replies-and-excel.sql) | `excel_undo`, one row for each shop. `messages.prepared`: the AI had written it. `store_answers.ways`: other ways to ask the same | Each shop sees only its own row |

**The buyer's own pages**, built on 1 January 2027: [`0013`](../../db/changes/0013-buyer-pages.sql) with the table `saved_items` and the column `users.ship_to`. Two functions delete a person: `forget_in_shop` for one shop, in one step, and `forget_person` for the sign-in, which waits while a shop still knows the number. They lock in the same order as money that arrives: orders, prices, buyer, talks. What goes and what stays: [0017](decisions/0017-delete-my-data.md). **A new table with words about a buyer has to be added there.** `test/buyer.test.ts` looks through every table after a delete.

**The last parts of the same day:**

| File | Tables | What the database itself watches |
|---|---|---|
| [`0011`](../../db/changes/0011-helper.sql) | `helper_talk`, `helper_jobs`. `stores.helper_pet`, `helper_name`, `helper_moves` | A job is done once. Both are deleted after 90 days |
| [`0012`](../../db/changes/0012-facebook-and-whatsapp.sql) | `customers.facebook_id`, `whatsapp_id`. `chats.there` | One person, one line. `forget_talks` deletes everything one buyer wrote |
| [`0014`](../../db/changes/0014-seller-pages.sql) | `task_skips`. Tasks that repeat and remind | No new orders after the food licence ended |
| [`0015`](../../db/changes/0015-desk.sql) | `taken_off`, `wrong_replies`. `stores.stopped_why`, `audit_log.by_desk` | Our own functions check the level and write down the reason |
| [`0017`](../../db/changes/0017-not-free.sql) | `tasks.hides`: "I am not free" | Buyers cannot choose those hours |
| [`0018`](../../db/changes/0018-robot-again.sql) | `chats.robot_from` | After "Turn on" automatic replies speak again in this one talk |

From `0015` on nobody may call a new function by itself. **A later file must grant each one to `app_user` by name.**

**Speaking to the helper** has no table. The sound is never saved. The words stand in `helper_talk` like typed ones, for 90 days.

**Sign-in links for testers**, built on 1 January 2027: [`0016`](../../db/changes/0016-first-link.sql) with the table `first_links`. One line for each person and side, and only the fingerprint of the link. The app can use a link up and cannot make one. When the number of a person changes or goes, the link goes too.

**Added for prepared replies**, built on 1 January 2027: `stores.ready_replies`, the table `switches` with one row that stops them in all shops, and the job `read`, with which the worker listens for danger. Replies themselves are never saved ([0014](decisions/0014-replies-when-the-talk-is-opened.md)).

## Cancelling, as the seller chose

```sql
alter table stores add column cancel_rule text not null default 'until_work'
  check (cancel_rule in ('until_work','until_cutoff','none'));
alter table orders drop constraint orders_refund_rule_check;
alter table orders add constraint orders_refund_rule_check
  check (refund_rule in ('until_cutoff','until_cutting','until_opened','until_work','none'));
```

## How a change reaches the live database

One numbered file for each change, run by [the change program](../../ops/change-database.mjs) before the new version starts. The rules are in [how a release works](../5-running/2-how-a-release-works.md#changes-to-the-database).
