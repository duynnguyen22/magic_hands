# Laptop test pass (Phase 4)

Run this before Dec 20. Replace `<LINK>` with the live address.

Machines: your Mac and the borrowed Windows laptop.
Browsers: Chrome, Edge, Safari (Mac only) and Firefox.

## Steps for each machine and browser

1. Open `<LINK>`. The start screen loads and the privacy note opens and reads well.
2. Start with the camera. The hand model loads and your hand shows on screen.
3. Make a gesture. The first gesture works in under 30 seconds.
4. Play one Gesture Rush round. The results show the board and the rating.
5. Copy the challenge link. Paste it into Zalo, Messenger and Slack. The preview image shows in each.
6. Open the preview image directly: `<LINK>/api/og?c=840-3f&n=Jolly+Elf+42`. It loads.
7. Open the challenge link on a second laptop. The game opens with the challenge banner.
8. Open the challenge link on a phone. The laptop-only screen shows and keeps the challenge.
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

- Supabase `events` table: rows with `name = 'js_error'`. Each shows the kind, message, source and line.
  Fix anything that repeats before the launch.
- Supabase `scores` table: your test rounds should appear, with the right score and name.
- Delete or ignore your own test rows so they do not count as players.
