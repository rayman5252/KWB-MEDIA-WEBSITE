# KWB Media website (kwbmedia.com)

Ray Wolters' ("Big Ray") business site for KWB Media LLC: video production, social media management, AI video, marketing. Also hosts his browser games and his Author's Corner.

## How it's built and hosted
- Plain static HTML/CSS/JS. No framework, no build step for the site itself. Shared styles in `styles.css`.
- Hosted on **Vercel**; the kwbmedia.com domain (registered at GoDaddy) points to it. Every push to `main` deploys to production.
- Redirects live in `vercel.json` (old GoDaddy URLs like `/about-us` → `about.html`). Add one when you add a top-level page that needs a clean URL.
- `.vercelignore` keeps `tools/`, `BLOG PHOTOS/` and `art-source/` in GitHub but off the live site.
- Ray hit his Vercel plan limit and isn't upgrading yet: keep things lean. No big uploads, no unnecessary deploys, no new Vercel projects without asking.

## Layout
- Top-level pages: `index.html`, `about.html`, `services.html`, `videos.html`, `specials.html`, `contact.html`, `authors-corner.html` (hub for his books, pen name Raymond W. Wolters), `video-production-hartford-ct.html`, `ai-game-fun.html` (games index).
- Games, each a self-contained folder with `index.html` + `assets/`:
  - `brand-fighter/` — Brand Fighter: Slop Strikes Back (arcade brawler; Ray calls it "the street fighter game")
  - `rays-realm/` — Ray's Realm (fantasy hex strategy)
  - `ww2-hex/` — Landfall: WWII (territory-and-sea-zone world strategy modeled on Ray's Realm; no save or online play)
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
- Last work (Dec 16, pushed): Ray's Realm — **Army Trials** (lesson 4) + **fog performance fix**. Menu: "4 · Army Trials" (`#lptrials`) opens `#lparmies`, one button per army; `LESSONS` gained `army` (tutStart sets `ME`), chain hold → order → dark → valk → elf → dwarf. Trials (each finds its ground relative to that army's keep; `trialRaider(near,dist,hp,by)` sizes the raider so one hit from `by` kills it; units that landed with nothing in reach get `done=false` back): **Order** (seed 106) Paladin heals a 5-HP Foot Soldier, rally attack, tithe; **Dark** (seed 10) Hydra flies across water, strikes from 2, Spoils gold; **Valkyries** (seed 199) fly onto a far mine (Gold Hoard), hire a 2g Mercenary; **Emerald** (seed 1) Ranger into forest, shoots at range 4; **Dwarves** (`DWARF_SEED` 6) Warrior climbs a crag, stone wall, Steam Tank shot. `tutGo` re-selects the selected unit after a step's `enter` so new targets show up. **Fog fix**: `drawWeather` draws only the on-screen part (`viewRect`, clouds offset by scroll so they stay put on the map) and fog/plague paint into a quarter-size buffer stretched up once (`WX.pc`). Headless benchmark, large map at 200%: fog 321→33 ms/frame, plague 206→35, storm 29→6. Test: /home/claude/tests/trials.py, fogbench.py.
- Last work (Dec 16, pushed): Ray's Realm — **three training lessons**. Training on the title screen opens `#lessonpick` (Basics / Waterways / Holding the Line). Engine: `LESSONS` {title, seed, setup, steps, next, raid}; `tutStart(id)`, `TUT.steps`, step `text` may be a function, `next:'Skip'` labels the button, finish step offers "Next lesson" (sessionStorage `raysRealm.lesson` + reload). **Waterways** (`WATER_SEED` 21, `waterSetup`/`WATER_STEPS`, 8 steps): ship + Archer + Knight at the keep's river, board both, sail beside a far gold mine (51-hex walk), Fire Archer from the deck at a 2-HP raider, Unload Knight onto the mine, fleet-safety note. **Holding the Line** (seed 106, `holdSetup`/`HOLD_STEPS`, 9 steps): 2 Foot Soldiers, Archer, Wizard, 30g/10 mana; Dig In, palisade, Spike Pit, Wizard enchant, then End Turn runs a scripted raid (`holdSpawn` at the Brace step picks spawn hexes whose `raidPlan` reaches each goal; `holdRaid` from `endTurn` when the step has `raid`): one raider into the pit, one charges the dug-in soldier, one hacks the palisade; then counter-attack (skippable), teardown/scout note. Tests: /home/claude/tests/lessons.py, tut.py.
- Last work (Dec 15, pushed): Ray's Realm — **Dig In is now an order, max +2** (`DIG_MAX` 2). No more automatic digging: a foot/mounted unit that hasn't moved or attacked this turn gets a "⛏ Dig In" button in the Orders panel (`#works`, `canDig`/`doDig`); it uses the unit's turn, +1 def each time up to +2, moving resets it. Undoable, synced (`mpRec {k:'dig'}`). AI digs in when it holds a spot with enemies within 5 (in `aiAct`). Painted earthworks on FAL: `assets/dig1.webp` (sandbag crescent, +1) and `dig2.webp` (rampart with stakes, +2), PNGs in `art-source/rays-realm/`; `drawDigArt` draws the back part behind the unit and the near bank over its plinth (`DIG_ART` sizes), shield pips by the health bar; `drawEarthworks` is the fallback. Texts updated (How to Play, training step 9, tip, unit notes).
- Last work (Dec 15, pushed): Ray's Realm — **Training** button on the title screen runs the Basics lesson (`TUT`, `TUT_STEPS`, `tutStart`/`tutGo`/`tutRefresh`): fixed small map `TUT_SEED` 106, Order of the Cross, your army only; 10 steps (keep, select, move to a hill, attack a 3-HP barbarian raider, End Turn, seize the nearest gold mine (forced unclaimed at start), recruit a Foot Soldier, army size, holding ground, finish). Coach card `#coach` top-center, gold hex rings (`drawTutHighlights`) and glowing buttons (`.coach-glow`). In training: no AI or barbarian turns, no omens, no saving (`canSave`), no win/lose (`checkEnd`), Give Up hidden; leaving reloads the page ("Start a real battle" reopens the story via sessionStorage). **First-time tips** (`TIPS`, `firstTip`, `tipsPoll` after each `refreshUI`): 16 one-time toasts (`#tiptoast`), remembered in localStorage `raysRealm.tips`; reset link at the end of How to Play. Next maybe: Taking Ground lesson (forts, supply, ZOC, capture a keep).
- Last work (Dec 15, pushed): Ray's Realm — defensive works, step 1 (rules with placeholder art drawn in code). **Dig in** (now an order, see top entry). **Palisades** (all armies but Dwarves): 8g, max 5, fill a hex, block every ground unit incl. the builder, 12 HP, any unit can hit them (`attackPali`), fire/siege x2 (`burns`). **Traps**: 4g, 3 out per army; Snare holds 2 turns (Steam Tank/Hydra 1) but the unit can still fight; Spike Pit 5 dmg / Dwarf Rockfall 7, can kill; owner's troops never trigger; flyers only when landing; Scouts reveal (`scoutTraps`), spotted traps are avoided; Wizard enchants for 3 mana (+3 dmg / +1 turn). **Teardown**: a unit beside its own wall/palisade/trap spends its turn to remove it (half refund, slot frees next turn via `freeing`), not while an enemy is adjacent ("works" panel, `workActs`/`doWork`). Placement: within 2 of own unit/keep/fort, never beside an enemy (`worksOK`). AI fortifies when enemies come within 7–10 of its keeps (`aiDefend`), hacks palisades in its way, enchants traps with spare Wizards. Saved, undone and synced online.
- Ray's Realm team gotcha: army ids are `ARMY_IDS` [0,1,2,3,5]; 4 is the barbarians and the "abandoned keep" marker. `keepOwner`/`seenKeep` are per map corner, not per army. Use `isArmy(t)`, never `t<4`.
- Terrain art gotcha: `t_*` tiles are saved as pointy-topped hexes and the game draws them turned 90° clockwise, so scenery must lie on its side (top pointing left) in the file. Gold/crystal mine, keep and fort tiles are drawn as saved.
- Pinned for later: military "Leader" units (Ray wants to think about it first).
