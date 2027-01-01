# 0016. Many at once: one page for all replies, and one Excel file for many changes

**1 January 2027. In use.** Changes one point of [0014](0014-replies-when-the-talk-is-opened.md): the page below can send several replies with one tap, which 0014 had given up. The rest of 0014 stays.

## The page with all replies

1. **The replies are worked out when the page is opened**, for at most 30 waiting talks, and never saved. So an old price cannot stand there.
2. **Every tick starts empty.** The seller reads a reply and ticks it. "Tick all" exists, but leaves out replies in a language other than the shop's, because the seller may not be able to check them.
3. **Ten seconds to stop.** The count goes on when the seller opens another page of the app. Closing the tab stops it, and nothing more goes out.
4. **The server works each reply out again at the moment of sending.** When the price, the day or the talk changed, that one does not go.
5. Danger, allergy, complaints and money back stand there without words. Only the seller answers them.

## The Excel file

1. **It is the shop's own file, with today's items in it.** A file of another shop is refused.
2. **Looking really tries every change in the database, and then takes it back.** So a row that would be refused is known before anybody saves.
3. **An empty box changes nothing, and a missing row deletes nothing.** Nothing is guessed: "1.5k" and "about 900" are refused with the row and the reason.
4. **What the seller saw is what is saved.** If the shop changed meanwhile, the app shows the changes again.
5. **Taking back** works for the last file, and leaves alone what the seller changed since. A sale of a ready box does not count as such a change.
6. The seller's own hard questions come in here too, with up to two more ways to ask. The AI uses the answer word for word. They do not stand on the public page.
7. We read and write the file with our own small code, without a new package. A file that Microsoft Excel itself had filled and saved was read correctly.

## What it costs us

- A shop that waits for more than 30 answers sees the first 30.
- "Write it again" from plan 55 is left out. Our AI would give the same words.
- Photos, choices such as flavours, and allergies in words we do not know are typed in the app, not in the file.
- A seller's own price list in any shape cannot be read. They copy it into our file.
- Google Sheets and phones were not tried yet.

## Not chosen

- **All ticks on from the start.** Faster, but then nobody reads, and our rule says that a person reads every AI reply.
- **Saving the good rows at once and naming the bad ones afterwards.** A seller who mistyped a column would repair a whole shop.
