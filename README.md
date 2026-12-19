# StudyFold

Timeverse PS-09 local demo for Team Kuro, Rishabh and Piyush. Implementation assistance from OpenAI Codex. The original handout and private Book 1 index are supplied separately.

## Start on this Windows laptop

From the repository root in PowerShell, with Node 24, Python 3.12 and Ollama installed, run the following. The dependencies are already installed on this laptop.

```powershell
ollama list
python -I -c "import pymupdf"
npm ci
npm test
npm run typecheck
npm run lint
npm run build
npm start
```

Open http://127.0.0.1:3000. For development use `npm run dev -- --webpack` instead of building and starting. Stop the current server with Ctrl+C before reusing the port. Lint uses TypeScript unused-symbol checks. Install PyMuPDF if the import fails with `python -m pip install pymupdf`. Keep source.py beside package.json.

The private index defaults to Downloads/StudyFold-V4/StudyFold-V4/Book1-Local under the Windows user profile. To relocate it, set `$env:BOOK1_DIR` to the absolute folder path before starting. Never add that folder or book scans to Git. Book tests skip when the folder is absent.

## Rehearsal

1. Select Forces-Demo-Chapter.pdf from the extracted V4 folder. Confirm PDF viewer page 1 and build the kit. For other documents manually check the edition and chapter boundaries. Select at most 7,000 characters of readable text. Change to Paste text for an empty scan. A PDF can have up to 400 pages and 10 MB.
2. Read the notes, flip a card and open New practice. For the original handout, the normal-force question uses a checked answer key alongside generated material. Choose the third-law distractor. Both forces act on the same book. The upward support balances its weight.
3. Open Revision and make a study plan with ten daily minutes and a future exam. Review today's missed topic and tomorrow's recheck. Mark done and refresh, then return to Revision. The queue clears a topic after a correct retry.
4. Book 1 uses local candidate text. Try Paper I Chapter 4 and “Answer exercise question 1 in brief.” Pick the matching wording, correct OCR, and confirm. Compare with Paper II Chapter 4. Lesson references show the evidence supplied to Qwen. Check every answer with the original book. Chapter flashcards sample four lesson passages.
5. In Ask, select a source only if needed. Type or upload a cropped photo. Edit and confirm before choosing Hint, Explain simply or Direct answer.

## Recovery and limits

- Start the Ollama desktop app and check `ollama list` for qwen3.5:4b. Only loopback port 11434 is used. One inference runs at a time, two more can queue, with a four-minute per-call timeout and one retry for malformed structured data. Use a shorter excerpt after a timeout. Click Open demo chapter for the explicitly preloaded Forces kit. It never replaces failed live output automatically.
- Saved kits include selected text, attempts and planner state in this browser's local storage. Reopening identical material reuses its kit. Clear site data after rehearsal to discard it. Photos and PDF files are processed in memory. No device sync or accounts.
- The default is laptop-only. No tunnel or voice recognition is enabled. Real-phone camera, handwriting, poor lighting and physical edition matching require separate rehearsal. A second textbook has not been supplied.
- Generated answers and hints can be wrong. Verify them before judging. Scan references differ from printed page numbers. For uploaded PDFs the exercise finder looks for explicit exercise headings and numbered lines in the selected pages. It may miss unusual layouts. Confirm the wording and page. Use Ask with that kit selected for unnumbered questions.



## Verification log

- npm registry downloads were slow. Installed cached dependency versions and used the existing PyMuPDF installation for in-memory extraction.
- Initial model output mixed section labels with page numbers. The schema now restricts page numbers to the chosen source and keeps citations outside the note.
- Chrome with the supplied handout generated a live four-question kit in 234 seconds including queue time on CPU. Flipped a card, missed the normal-force question, saw it first in Next Review and confirmed completion after reload. Multi-minute waits are possible. Rehearse with a warm model.
- HTML question 1 returned three candidates. The first gave HEAD with relevant lesson references in about 28 seconds. Microcontroller question 1 resolved to scan 276. A new typed spoon conductivity question took about 10 seconds.
- To repeat the isolated fallback, grading and planner checks, run `python tests/browser.py` with Chrome, Python Playwright and the local server running. That test simulates a failed request and explicitly opens the backup. It makes no inference calls.
- Final production checks passed for the build, TypeScript, 13 automated tests and the separate Chrome fallback test. Revised general explanations correctly identified the book-table third-law pair. A photosynthesis hint used no unsupported book citation. An initial crop included a partial adjacent line and gave an incorrect digit. A tighter printed crop transcribed the full question correctly in 8.7 seconds. Review all OCR before asking.

## Ask and Book 1 repair

The original origin guard sent an empty 403, which the client parsed as JSON. It now returns a JSON error code and an actionable message. The app uses a same-origin POST to /api. Only the server calls Ollama and expects non-streaming JSON. No textbook database changes were made.

After the fix, a fresh question about Moon phases and a confirmed Paper I Chapter 4 exercise both returned HTTP 200 application/json and appeared in Chrome. The question is on scan 168. Scan 136 explicitly supports HEAD. Scans 135 and 134 provide related document structure. These are OCR scan numbers, not verified printed pages. Local tests simulated HTTPS request headers and exercised login and refresh in Chrome. No actual phone or tunnel was tested.

## Restart and optional demo mode

Stop any existing local server before changing modes. Run the commands below from the repository root.

For normal local use with the current build, run the following in PowerShell.

```powershell
Remove-Item Env:DEMO_ORIGIN,Env:DEMO_PASSCODE -ErrorAction SilentlyContinue
npm start
```

For an approved demo address, use these commands instead after stopping the current app. Enter only the exact HTTPS origin with no path or trailing slash. Use a unique random passcode of 12–128 printable ASCII characters without spaces. The commands configure the app only. They do not start or change a tunnel.

```powershell
$env:DEMO_ORIGIN = Read-Host 'Exact approved HTTPS origin'
$env:DEMO_PASSCODE = [System.Net.NetworkCredential]::new('', (Read-Host 'Demo passcode' -AsSecureString)).Password
try { npm start } finally { Remove-Item Env:DEMO_ORIGIN,Env:DEMO_PASSCODE -ErrorAction SilentlyContinue }
```

Reload the app after restarting. Sign in separately on each device. Both settings are required together and invalid configurations fail closed. In demo mode the laptop also requires sign-in to prevent bypass through a rewritten Host header. Sessions expire after one hour or on restart. After six failed login attempts wait one minute. The model queue admits one active call and two waiting. Keep the passcode out of source files, URLs and frontend environment variables. Never forward port 11434.


## Hint checks on the CPU laptop

Refresh the browser to load the current build. An ambiguous Python question asks for clarification without a model request. Edit the wording or select the appropriate source, confirm, then choose Hint. Explicit wording takes priority. A response labelled Study hint is an app-provided first step used when a short model clue fails a topic or answer check. These safeguards cover the demo topics and simple linear equations. They cannot guarantee every open-ended hint.

A seven-request sequence was replayed through the local app API before and after the change. The first request followed unloading qwen3.5:4b. No timing here is a guarantee.

| Hint | Before | After |
| --- | ---: | ---: |
| Python programming, cold | 14.98 s | 9.59 s |
| Python without a subject | 7.74 s | 0.012 s |
| Python programming, repeated | 7.84 s | 2.11 s |
| Python snake | 8.70 s | 5.06 s |
| Photosynthesis | 8.11 s | 4.79 s |
| Solve 3x + 5 = 20 | 8.64 s | 4.74 s |
| Book at rest on a table | 8.82 s | 5.17 s |

The last four warm requests had a median of 8.67 s before and 4.92 s after. The repeated programming question benefited from Ollama prompt reuse. The programming and snake examples used checked Study hints after inference. The other three warm topics showed model output. Each ordinary request made one model call in this run. Shorter prompts and responses reduced CPU time. Hints request a 15-minute keep-alive, use think false and cap output at 48 tokens, or 72 with a source. One matching excerpt is sent when available.

Additional selected-source checks passed for a reptile excerpt, a forces excerpt and an HTML link in Book 1. Explain, Direct and the original HTML exercise still worked. The Book answer took about 28 seconds. These timings were measured locally. No phone or public network test was performed.


## Personal Dashboard, Streaks, and Optional Supabase Google Login

- **UI & Onboarding**: Includes a 3-slide welcome carousel (`app/onboarding.tsx`) and a Personal Dashboard (`app/dashboard.tsx`) showing Today's Plan, Next Revision, Weak Topics (from actual quiz attempts), Recent Activity, Asia/Kolkata daily streak, and 3/7/14-day reward milestone previews (`Reward preview · not redeemable`).
- **Local vs. Supabase mode**:
  - By default (when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are unset), all study kits and study events are stored in browser `localStorage` (`studyfold.v4.1` and `studyfold.events.v1.<learnerId>`) with **no cross-device sync**.
  - When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured (and Google OAuth is enabled in Supabase), users can sign in with Google (`app/auth-pill.tsx`). Server-side `/api/study` verifies the Supabase Bearer token and scopes `study_events` and `study_days` strictly to `auth.uid()` via RLS (`supabase/migrations/001_study_dashboard.sql`).
  - Existing Cloudflare / demo origin gate (`DEMO_ORIGIN`, `DEMO_PASSCODE` in `lib/access.ts`) remains unchanged and protects `/api` and `/api/study`.
- **Rollback**: Switch back to `hackathon/antigravity-handoff` (`git checkout hackathon/antigravity-handoff`) or revert `feat/ui-dashboard-streak`. No remote migrations or production data are modified automatically.
