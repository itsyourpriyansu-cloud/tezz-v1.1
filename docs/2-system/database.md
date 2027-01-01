# All database changes in one place

> **The real tables stand in [`db/changes/`](../../db/changes/0001-people-and-shops.sql)**, written new on 1 January 2027: people and shops, items and photos, orders, money, talks and news, walls. Below is the list from the plans. Use it for the parts that are still to come: automatic replies, bookings, offers, own domains, old talks. Names can differ: `outbox` became `jobs` and `alerts`, `reservations` became `day_holds`, `revisions` became `order_changes`.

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

**Added by plan 55:** new tables `offers` and `offer_uses` in place of the unused `coupons`. Not loaded and not tried yet.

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
