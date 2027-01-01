# Changes to the database

One file for each change: `0001-people-and-shops.sql`, `0007-order-hour.sql`, and so on. Small letters, no gap in the numbers.

- Files 1 to 6 are the database of the first version, one file for each topic. They may still be edited until the first release. After that, never.
- Leave out `begin` and `commit`. Each file is one step already: all of it works, or nothing.
- Never edit a file that has run. Write the next one.
- New things first. Remove an old thing two releases later, so the version before still works.
- A new table with `store_id` needs `select put_behind_wall('its_name');` and its rights for `app_user`. The app refuses to start without the wall.
- New functions: PostgreSQL gives the right to call them to nobody here. Grant it to `app_user` in the same file.
