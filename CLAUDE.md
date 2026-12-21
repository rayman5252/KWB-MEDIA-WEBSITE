# KWB Media website (kwbmedia.com)

Ray Wolters' ("Big Ray") business site for KWB Media LLC: video production, social media management, AI video, marketing. Also hosts his browser games and his Author's Corner.

## How it's built and hosted
- Plain static HTML/CSS/JS. No framework, no build step for the site itself. Shared styles in `styles.css`.
- Hosted on **Vercel**; the kwbmedia.com domain (registered at GoDaddy) points to it. Every push to `main` deploys to production.
- Redirects live in `vercel.json` (old GoDaddy URLs like `/about-us` → `about.html`). Add one when you add a top-level page that needs a clean URL.
- `.vercelignore` keeps `tools/`, `BLOG PHOTOS/` and `art-source/` in GitHub but off the live site.
- Ray hit his Vercel plan limit and isn't upgrading yet: keep things lean. No big uploads, no unnecessary deploys, no new Vercel projects without asking.

## Layout
- `drives/` — Drive Audit (internal tool, not in nav/sitemap, noindex): embeds a Google Apps Script web app bound to the Master Hard Drive Contents List sheet (project "Drive Audit" in Ray's thefrontline.com Apps Script; source copy in `tools/drive-audit/` (kept off the live site)). Update the app by editing the script and redeploying a new version of the existing deployment so the /exec URL stays the same.
- Top-level pages: `index.html`, `about.html`, `services.html`, `videos.html`, `specials.html`, `contact.html`, `authors-corner.html` (hub for his books, pen name Raymond W. Wolters), `video-production-hartford-ct.html`, `ai-game-fun.html` (games index).
- Games, each a self-contained folder with `index.html` + `assets/`:
  - `brand-fighter/` — Brand Fighter: Slop Strikes Back (arcade brawler; Ray calls it "the street fighter game")
  - `rays-realm/` — Ray's Realm (fantasy hex strategy)
  - `ww2-hex/` — Landfall: WWII (territory-and-sea-zone world strategy modeled on Ray's Realm; no save or online play)
  - `ak-assault/` — AK Assault: The Battle for Planet X392-4 (StarCraft-style sci-fi RTS, Three.js vendored; the source project with tests/docs lives on Ray's KWB55 drive in `AK ASSAULT/`, only `index.html` + `assets/` are shipped here)
  - `over-the-marne/` — Over the Marne (2D WWI biplanes)
  - `skull-cove-kart/` — Skull Cove Kart (racing)
  - `dead-air/` — Dead Air (first-person zombie shooter)
- **Brand Fighter always stays first on `ai-game-fun.html`.** New games go after it.
- Game art: full-size PNG originals in `art-source/<game>/`; the games load WebP copies from `<game>/assets/`. Change a sprite by editing the PNG, then export a same-size WebP (~quality 90) into `assets/`.

## Blog
- Posts are JSON in `tools/blog/posts/`. Never hand-edit `blog/*/index.html`.
- Build with `python3 tools/blog/build.py`. It regenerates the post pages, `blog/index.html`, the "From the Blog" cards on the homepage and the sitemap entries.
- **Read `tools/blog/STYLE_GUIDE.md` before writing any post.** Short version: Ray's voice, first person, funny, plain English; lanes are marketing, video, AI. Only say "the Northeast" for on-location video work.
- Ray's own photos go in `BLOG PHOTOS/`. Posts need his approval before publishing.

## Client names
Special Olympics and United Way can be named as clients. Do **not** name Electric Boat / General Dynamics or Mitsubishi anywhere on the site.

## Standing order: keep this file current (Ray asked for this permanently)
- Whenever you commit work in this repo, update the "Current state / where we left off" section below **in the same commit**: what changed, what's half-done, what's next. Don't wait to be asked.
- If anything above goes stale (new page, new game, hosting change, new gotcha), fix it in that commit too.
- Keep the "where we left off" section to the last few sessions; trim older lines so the file stays short.
- Ray works on two computers. At the start of a session, `git pull` before touching anything; push when done.

## Current state / where we left off
- Last work (Dec 21): added `/drives/` — KWB-branded page embedding the Drive Audit web app (scan an archive drive's top-level folders, compare to the sheet, add new projects, highlight missing ones yellow, stamp AUDIT column E with date + user email). "Open full screen" fallback for browsers that block Google sign-in in iframes. Help list at the bottom covers the Chrome "upload" prompt, scan time, Frontline vs personal Gmail stamps, and the first-time "Unverified" permission screen. Redirect `/drives` → `/drives/`. No client names on the page.
- Last work (Dec 17, pushed): Ray's Realm — **line of sight.** `clearLine(a,b,team)` walks the hexes strictly between a and b (`losLine`, cube lerp nudged both ways; clear if either side is clear; off-map hexes count as open): Crags block always; Forests block unless either end is high ground (`HIGH`: Hills or Crags, so a hill fort gets it too); the Emerald Court (team 3) ignore 1 forest. `shotClear(a,ac,ar,d)`: flyers (shooter or target) and Catapults (`lobs`) ignore it. Applied in `targetsFrom` (all attacks, ship passengers), `counterInfo` (no return fire without a line), `spellTargets`/chain lightning, `fortVolleys`, trap spotting (`spotterOn`, `watchesTrapOf`). Vision: `visTiles` adds a hex only if within radius and `clearLine` from the source (keeps/forts carry `los:{team}`; `revealAround` takes the unit); hexes with a flyer in them are always seen within range. Forts can now be built on Hills (`towerTiles` meadow or hills). Lesson raiders are placed with a clear line from their shooter. Rules, terrain notes, Forest Sight text and a `los` first-time tip updated. Tests: /home/claude/tests/los.py, aitime.py (updateVision 0.06→0.38 ms, AI game no slower).
- Last work (Dec 16): AK Assault title screen now has "Choose your army" (5 armies) above "Choose your enemy"; `main.js`, `data/factions.js` and the title `index.html` rows were updated in the site copy (same changes as the drive copy).
- Last work (Dec 16, pushed): **AK Assault added to the site** at `/ak-assault/`, card placed on `ai-game-fun.html` right after Ray's Realm (before Over the Marne); also in the JSON-LD and `sitemap.xml`. Site copy differs from the drive copy: title video re-encoded to 720p H.264 (~1.5 MB; the 19 MB original stays on the drive), title art is `home-screen.webp`, a small "KWB Media · AI Game Fun" back link was added on the title screen, and `title.jpg` is the card image. When the drive game changes, re-copy `index.html` + `assets/` and redo those four tweaks (don't copy over the video/poster). Never ship `AK ASSAULT.png` (personal photo).
- Last work (Dec 16, pushed): Ray's Realm — **trap sight is per army and live.** Nothing is stored any more (old `t.seen` is gone): `trapSeenBy(t,k,team)` is true only while one of that team's spotters (`SPOTTERS` scout/dirigible, not aboard) is within `spotRad`. Walk away or lose the spotter and the trap is hidden again (no avoiding, no Disarm). Used by `trapWarn`, `workActs().disarm`, `distMapMulti`, drawing, hover text, tips. `scoutTraps(ME)` (called in `refreshUI`) only posts the "spots a hidden..." log once per sighting (`tr.shown`). AI attack score +5 (+10 if it kills) for an enemy spotter watching one of its traps (`watchesTrapOf`). Rules text: destroy spotted traps fast, kill Scouts near your traps. Test: /home/claude/tests/sight.py.
- Last work (Dec 16, pushed): Ray's Realm — **Disarm spotted traps; Dirigibles spot traps.** Bug Ray saw: AI units stalled in front of a spotted trap because `distMapMulti` planned straight through it while `reach`/`canStop` forbid stepping on it. Now a spotted enemy trap costs +4 in `distMapMulti` (go around if short), and `workActs(u).disarm` lists spotted enemy traps beside a fighting unit; `doWork(...,'disarm')` destroys it and uses the turn (Orders panel "Disarm enemy trap", undoable). AI disarms in `aiAct` when its best move has no target and the trap is closer to its goal (`dm`) than it is. `SPOTTERS` {scout, dirigible}; see the next entry up for live per-army sight. Rules, tips, unit notes and Holding the Line text updated. Tests: /home/claude/tests/disarm.py, choke.py.
- Ray's Realm Training screen: `#trainscreen` lists `LESSONS` (no `army` → Lessons, with `army` → Army Trials). To add a lesson, add a `LESSONS` entry.
- Last work (Dec 16, pushed): Ray's Realm — **Army Trials** (lesson 4) + **fog performance fix**. `LESSONS` gained `army` (tutStart sets `ME`), chain hold → order → dark → valk → elf → dwarf. Trials (each finds its ground relative to that army's keep; `trialRaider(near,dist,hp,by)` sizes the raider so one hit from `by` kills it; units that landed with nothing in reach get `done=false` back): **Order** (seed 106) Paladin heals a 5-HP Foot Soldier, rally attack, tithe; **Dark** (seed 10) Hydra flies across water, strikes from 2, Spoils gold; **Valkyries** (seed 199) fly onto a far mine (Gold Hoard), hire a 2g Mercenary; **Emerald** (seed 1) Ranger into forest, shoots at range 4; **Dwarves** (`DWARF_SEED` 6) Warrior climbs a crag, stone wall, Steam Tank shot. `tutGo` re-selects the selected unit after a step's `enter` so new targets show up. **Fog fix**: `drawWeather` draws only the on-screen part (`viewRect`, clouds offset by scroll so they stay put on the map) and fog/plague paint into a quarter-size buffer stretched up once (`WX.pc`). Headless benchmark, large map at 200%: fog 321→33 ms/frame, plague 206→35, storm 29→6. Test: /home/claude/tests/trials.py, fogbench.py.
- Ray's Realm Basics lesson + first-time tips: `TUT_STEPS` (seed 106, 10 steps); `TIPS`/`firstTip`/`tipsPoll`, localStorage `raysRealm.tips`, reset link in How to Play. In training: no AI turns, omens, saving or win/lose. Next maybe: Taking Ground lesson (forts, supply, ZOC, capture a keep).
- Ray's Realm defensive works (Dec 15): Palisades 8g max 5, 12 HP, block every ground unit; Traps 4g, 3 per army (Snare 2 turns, Spike 5, Dwarf Rockfall 7, Wizard enchant 3 mana); teardown/pick-up for half refund via the Orders panel (`workActs`/`doWork`); placement within 2 of own unit/keep/fort (`worksOK`); AI fortifies via `aiDefend`.
- Ray's Realm team gotcha: army ids are `ARMY_IDS` [0,1,2,3,5]; 4 is the barbarians and the "abandoned keep" marker. `keepOwner`/`seenKeep` are per map corner, not per army. Use `isArmy(t)`, never `t<4`.
- Terrain art gotcha: `t_*` tiles are saved as pointy-topped hexes and the game draws them turned 90° clockwise, so scenery must lie on its side (top pointing left) in the file. Gold/crystal mine, keep and fort tiles are drawn as saved.
- Pinned for later: military "Leader" units (Ray wants to think about it first).
