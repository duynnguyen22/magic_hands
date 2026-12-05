# Laptop test pass (Phase 4)

Run this before Dec 20. Replace `<LINK>` with the live address, without a trailing slash.
Write down when the test pass starts and ends: you need the times to delete your test rows afterwards.

Machines: your Mac and the borrowed Windows laptop.
Browsers: Chrome, Edge, Safari (Mac only) and Firefox.

## Steps for each machine and browser

1. Open `<LINK>`. The start screen loads and the privacy note opens and reads well.
2. Start with the camera. The hand model loads and your hand shows on screen.
3. Make a gesture. The first gesture works in under 30 seconds.
4. Play one Gesture Rush round. The results show the board and the rating.
5. Copy the challenge link. Paste it into Zalo, Messenger and Slack. The preview image shows in each.
   Paste `<LINK>/c` too (the invite link): the generic card shows, and opening it lands on the game.
6. Open the preview image directly: `<LINK>/api/og?c=840-3f&n=Jolly+Elf+42`. It loads.
7. Open the challenge link on a second laptop. The game opens with the challenge banner.
8. Open the challenge link on a phone. The laptop-only screen shows and keeps the challenge;
   its link is the `/c?c=…` link.
9. Open DevTools. The console shows no errors from start to results.

Fallback for step 5: if a preview is missing, paste the link into Facebook's Sharing Debugger,
fetch it again and read what it reports.

## Results

Write OK, FAIL or - (not tried). Put notes under the table.

| Machine | Browser | 1 Start + privacy | 2 Camera | 3 Gesture < 30 s | 4 Rush + results | 5 Zalo | 5 Messenger | 5 Slack | 6 og image | 7 2nd laptop | 8 Phone gate | 9 Console clean |
|---------|---------|---|---|---|---|---|---|---|---|---|---|---|
| Mac | Chrome | | | | | | | | | | | |
| Mac | Edge | | | | | | | | | | | |
| Mac | Safari | | | | | | | | | | | |
| Mac | Firefox | | | | | | | | | | | |
| Windows | Chrome | | | | | | | | | | | |
| Windows | Edge | | | | | | | | | | | |
| Windows | Firefox | | | | | | | | | | | |

Facebook Sharing Debugger checked: yes / no. Result:

## Notes

-

## Where to look afterwards

- Supabase `events` table: rows with `name = 'js_error'`. The kind, message, source and line are inside
  `props` (for example `props->>'message'`). Fix anything that repeats before the launch.
- Supabase `scores` table: your test rounds should appear, with the right score and name.
- Your test scores on the live address are on the public top 10 (`env = 'production'`). Before Dec 20,
  delete your rows from `scores`: `env = 'production'` and `created_at` within the test pass times.
  Rounds played on a preview deployment have `env = 'preview'` and never show on the live board.
- If you want clean funnel numbers, also delete your `events` rows from the test pass
  (`props->>'env' = 'production'`, same times).
