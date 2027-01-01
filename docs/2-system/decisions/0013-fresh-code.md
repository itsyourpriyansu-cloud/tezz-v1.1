# 0013. The app is written new, with the old one beside it

**State:** asked for by the founder on 1 January 2027 and done the same day for the parts in [the app as it is built](../architecture.md).

**Why:** the old code grew around a demo. Its demo parts stood in 16 files, one key opened everything, every address checked its rights in its own way, and the pages asked the server all the time. Plan 59 wanted to move it over and repair it step by step. The founder asked for fresh code with the same design.

**Decision**

1. Same ground: one Node program, one worker, PostgreSQL, plain pages, one server. Decisions [0002](0002-modular-monolith-node-postgres.md) and [0004](0004-rule-driven-shop-types-and-rls.md) stay.
2. New code, written from the plans. The old code was read for its lessons, not copied.
3. The steps 1 to 10 of plan 59 are built into it from the start, as far as they concern a bakery and a gift shop.
4. A first version without AI, Meta and bank partner. It must carry a whole order alone, by UPI.
5. A second pair of eyes reads every large part and tries to break it. Its findings and their repairs are kept in [review 1](../review-1.md) and [review 2](../review-2.md).
6. Rules that a program can check are checked by a program: layers, sizes of files, one place for settings, walls between shops.

**Rejected:** moving the old code first. The demo parts, the one key and the asking pages would all have been rebuilt anyway.

**We give up:** the 166 old tests and what two months of trying had taught the old code. New faults must be found again. The locked exams of the small AI stay unopened and stay valid, because the AI itself does not change.

**Look again when:** the AI part moves over. Its models and word lists are kept as they are, and only the code around them is new.

Changes section 1 of [plan 59](../plans/platform/59-build-plan.md).
