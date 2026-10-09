# Discovery Dojo sizzle reel

A 55-second, 1920×1080 promo built as one HTML timeline. `index.html` plays in a
browser with play, scrub and chapter controls. `render.mjs` captures it frame by
frame into an MP4, so the motion stays smooth on any machine.

The reel follows the landing page's story and reuses its sample interview with
Nadia Okafor. The colors, fonts, call stage and debrief layout are the app's
own.

## Shot list

Every cut lands on a bar line of the 96 BPM music bed (one bar = 2.5 s).

| Time | Scene | On screen |
| --- | --- | --- |
| 0:00 | Hook | "Real customers are too valuable to practice on." / "So practice on customers who aren't real." |
| 0:05 | 01 · Set up | The context seed types itself in; a cursor picks Realistic, Voice and Timed (15 min), then Start interview. The setup loader runs through its four steps to "Your interviewee is ready". |
| 0:12.5 | 01 · Set up | "Every customer is holding something back." Nadia's portrait and persona file: her job, her recent story, then three hidden needs and a contradiction shown redacted. |
| 0:17.5 | 02 · Interview | "Customers answer the question you asked." A leading question gets polite agreement. A story question gets Saturday's 2:40am page, with three threads highlighted. |
| 0:27.5 | 02 · Interview | "Type your questions, or ask them out loud." The voice call with Nadia speaking, live captions and the 15-minute clock. The cursor ends the call. |
| 0:35 | 03 · Debrief | "See how far you got." The overall score counts up to 3.9 (depth 4.0, technique 3.8), the depth checklist shows 3 of 4 layers, and the six technique bars fill. |
| 0:42.5 | 03 · Debrief | "And what to ask next time." The missed "We manage." moment, the coaching note, and a better question. |
| 0:50 | End card | Logo, "Discovery Dojo", "Practice the interview before the one that counts.", Start practicing. |

The scores follow `src/lib/scoring/depth.ts`. Depth is 1 + 4 × (3/4) = 4.0, the
technique mean is 23/6 ≈ 3.83, and the overall score is the average of the two,
3.9.

## Render

Needs Node with Playwright (Chromium), ffmpeg, and Python 3 with numpy.

```bash
cd marketing/sizzle-reel
python3 music.py && ffmpeg -y -i music.wav -c:a libmp3lame -b:a 192k music.mp3   # music bed
node render.mjs                      # out/discovery-dojo-sizzle.mp4 and a silent copy
node render.mjs --fps 60             # smoother, for big screens
node render.mjs --stills 4,16.5,40   # review stills in out/
```

If Playwright is installed globally, prefix the command with
`NODE_PATH=$(npm root -g)`. Set `CHROMIUM_PATH` to use a specific browser
binary.

## Editing

All timing lives in `index.html`:

- Use `data-in` / `data-out` (in seconds) and `data-fx` (`up`, `fade`, `scale`, `left`, `pop`) for entrances.
- Use `data-type="start,end"` to type text out, and `data-on` on a `.hl` span to sweep a highlight.
- `data-count` and `data-bar` drive the debrief numbers and bars.
- Each `<section>`'s `data-s` / `data-e` set its scene window, and `cursorPath` in the script sets the cursor's moves.

`music.py` places its sections by the same scene times. If you move a cut,
move it in both files.

The music bed is synthesized and intended as a placeholder. To use a licensed
track instead, replace `music.mp3` (keep it about 55 s long) and render again.
