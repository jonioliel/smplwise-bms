# REPORT-PAGE-PLACES-2850: the public report page keeps its places free

Target: 2.85. Backend only: `services/tickets/public_http.py`, `public_sticker.py`, `public_multipart.py`. No new setting, text, migration or route.

## What changes

1. **Words first.** The page sends the fields of a report before its photo. The listener now reads them first, in a *place for words* that has nothing
   to do with photos. A report without a photo never waits for a photo's place, for the upload memory or for the phone's other upload.
2. **A report of danger is taken also when every place is full.** With a photo that has no place, or that stops arriving on the way, its words are
   stored at once and the answer says `photo_saved: false`, which the page already shows.
3. **An ordinary report with a photo** still needs a place for it. Without one it is answered 429 `busy` with the number to call, as before.
4. **The other links keep their places.** The bodies of reports are counted apart from the listener's 16 requests, and all of them together take at
   most half of the upload memory.

## The numbers

| What | Limit |
|---|---|
| Words on their way | 24 at once, 10 seconds each, 16 KiB. When all are taken, the oldest of the network (an IPv6 site is one) that holds the most makes room (408) |
| Photos on their way | 10 at once; 4 of one network (/24 or /64), 8 of one IPv6 site (/48), **3 of one address** |
| Bytes of photos on their way | 12 MiB of one network, 16 MiB together (of 32 MiB) |
| Longest time of a photo | 80 seconds (60 before; the page itself waits 90), 5 seconds without a byte |
| **Least rate of a photo** | 3 KiB a second, measured over each 10 seconds; under it 408 |

**Why 3 KiB a second.** The page shrinks a photo to 1600 pixels, a few hundred KB. About the weakest cellular data that still delivers it within the
80 seconds is 8 KiB a second (64 kbit/s): 640 KB. The limit is well under half of that, and the window is twice the longest pause, so such a phone may
stand still for six of ten seconds (a lift, a change of cell) and is not cut. A phone slower than that did not deliver its photo before either; if it
reports a danger, its words are now stored.

## What stays

- The windows of attempts, phone and network (REPORT-STICKER-2820.md section 5) are unchanged, also for a danger ("still read": 60 a minute per
  network). This change is about places, not about counts.
- When a report is stored before its photo arrived, the answer goes out at once and the rest of the body is read and dropped for up to 20 seconds
  (6 at once), so that the phone does not lose the answer.
- A report that is sent again (the answer was lost) is the same report: one row, one request. When its words were stored without the photo, the photo of
  the second try is added to it: once, with the same limits of size, count and rate, and only while the report waits in the queue. When it cannot be added
  the answer says so (`photo_saved: false`).
- A client that sends a file before the fields is judged as before, after the whole body.

## Tests

`tests/test_report_page_places_2850.py`: the real listener on a real socket. In `tests/test_sticker_flood_2820.py` two cases that filled the places and
then sent a report **without** a photo now send an ordinary one **with** a photo: the refusal they check belongs to photos only; the first one also checks that
a danger is taken at that moment.
