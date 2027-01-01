# First review of the new code, 2027-01-01

A second agent read the backend and tried to break it. **All 25 were repaired the same day.** Five of them (7, 8, 10, 18 and 25) only in part, which the [second review](review-2.md) found; they were finished with it. The serious ones have a test that failed before: [hard.test.ts](../../test/hard.test.ts) and stronger checks in the other files. The list stays as it was written, in short words for a programmer.

1. claim must allow expired; openBill advance: pay_until=greatest(pay_until, now()+15m) with upper limit
2. settle/askBank/payments_to_ask/index: status in (open,failed) and at_bank; order by last asked with growing pauses, not oldest 200
3. chat: unproven number: unique per (customer, from_order); startFromOrder never reuses stranger chat; seller chat page: proven flag, hide orders unless proven or from order
4. ill/problem notice about = id of story line, not order id
5. refund 'waiting' not counted as a try; desk action try refund again; wrong amount payment: give back automatically or show owner
6. live.ts keepOpen first line: if (res.destroyed||res.closed||res.req.destroyed) return; small cap per about
7. check session/member/link before readBody; strangers' upload slots apart from members
8. codes: separate daily amount for members/desk; limit per address on wrong codes; bind code to random value of the asking page
9. double tap order 500: look for screen_key again after customer() (place.ts, quotes.ts)
10. deadlock: guard_order give_stock_back before free_day; rebook lock two days in date order
11. run_timers: list shops then one short tx per shop with own catch; askBank own every()
12. accepted quote whose order expired/cancelled within 48h: allow new; partial unique quote_id, new screen_key
13. db.ts step(): db.on('error', noop) after connect, remove before release
14. claims unanswered: remind owner, end after 24h
15. 500s: shop name taken 23505->NAME_TAKEN; address min length; isWellFormed in text(); min(100) step size; \0 in url; {"ref":{toString}} String(...) patterns; broken uploads no problem; limit equal problems per minute
16. whole rupees for prices, extras, totals
17. plan: page sends back moves it showed, compare
18. rebook(): not past, not > 365 days; date question ends at new date latest; money_arrived too_late when due_to<now()
19. notCollected: drop leftOf===0 check; cash task too
20. pickup code: 5 tries in 15 min instead of for ever
21. photos: createReadStream; refuse item/logo > ~1MB; max ~1000 jpeg parts
22. answerDesign: refuse when words changed after the design
23. desk code limit per phone before check; helper name = what owner typed
24. saveUpi blocked by open bills; my-orders write tx; setStock made-to-order->ready box; delete_old chunks, alerts count; keepAliveTimeout>proxy; per-address limits low for mobile networks
25. tests: orders.test 79-80 failed tap; walls.test 57-58 full bodies; shops.test 28-29 CODE_ENDED; add: failed then paid bank, late UPI claim, refund waiting, cancel beside order, two timers
