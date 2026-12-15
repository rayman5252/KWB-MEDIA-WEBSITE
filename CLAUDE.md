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
- Last work (Dec 15, pushed): Ray's Realm — real art for palisades and traps, made with FAL nano-banana (fort art as style reference) + birefnet cutouts: `assets/pali.webp`, `pali_damaged.webp` (shown at half health or less), `trap_snare.webp`, `trap_spike.webp`, `trap_rockfall.webp` (Dwarves); PNG originals in `art-source/rays-realm/`. One set for every army: the owner's colour is the hex ring and a pennant drawn in code; enchanted traps get a purple glow + dashed ring in code. `drawPali`/`drawTrap` use the art (`artReady`), with the old drawn versions as fallbacks (`drawPaliDrawn`/`drawTrapDrawn`). Earthworks for dug-in units are still drawn in code (Ray didn't ask for art there yet).
- Last work (Dec 15, pushed): Ray's Realm — **Training** button on the title screen runs the Basics lesson (`TUT`, `TUT_STEPS`, `tutStart`/`tutGo`/`tutRefresh`): fixed small map `TUT_SEED` 106, Order of the Cross, your army only; 10 steps (keep, select, move to a hill, attack a 3-HP barbarian raider, End Turn, seize the nearest gold mine (forced unclaimed at start), recruit a Foot Soldier, army size, holding ground, finish). Coach card `#coach` top-center, gold hex rings (`drawTutHighlights`) and glowing buttons (`.coach-glow`). In training: no AI or barbarian turns, no omens, no saving (`canSave`), no win/lose (`checkEnd`), Give Up hidden; leaving reloads the page ("Start a real battle" reopens the story via sessionStorage). **First-time tips** (`TIPS`, `firstTip`, `tipsPoll` after each `refreshUI`): 16 one-time toasts (`#tiptoast`), remembered in localStorage `raysRealm.tips`; reset link at the end of How to Play. Next maybe: per-army "trials" (Ray picked Basics + tips first), and step 2 of defensive works (FAL art).
- Last work (Dec 15, pushed): Ray's Realm — defensive works, step 1 (rules with placeholder art drawn in code). **Dig in**: a ground unit that stands still a whole turn gets +1 def per turn up to +3 (`u.dug`/`u.digAt`, earthworks + pips in `drawEarthworks`); moving resets it. **Palisades** (all armies but Dwarves): 8g, max 5, fill a hex, block every ground unit incl. the builder, 12 HP, any unit can hit them (`attackPali`), fire/siege x2 (`burns`). **Traps**: 4g, 3 out per army; Snare holds 2 turns (Steam Tank/Hydra 1) but the unit can still fight; Spike Pit 5 dmg / Dwarf Rockfall 7, can kill; owner's troops never trigger; flyers only when landing; Scouts reveal (`scoutTraps`), spotted traps are avoided; Wizard enchants for 3 mana (+3 dmg / +1 turn). **Teardown**: a unit beside its own wall/palisade/trap spends its turn to remove it (half refund, slot frees next turn via `freeing`), not while an enemy is adjacent ("works" panel, `workActs`/`doWork`). Placement: within 2 of own unit/keep/fort, never beside an enemy (`worksOK`). AI fortifies when enemies come within 7–10 of its keeps (`aiDefend`), hacks palisades in its way, enchants traps with spare Wizards. Saved, undone and synced online. **Next (step 2): real art on FAL** (earthworks x3, palisade + damage stages, snare, spike pit, rockfall, enchant glow) once Ray has playtested the numbers.
- Last work (Nov 28, pushed): Ray's Realm — Valkyrie attack 7 and health 10; Steam Tank 20 gold; Order of the Cross starts with a Paladin (replaces one Foot Soldier), +1 attack beside a friendly Paladin (`rallied`) and +1 gold per keep (`TITHE`); computer now buys Paladins, Valkyries and Rangers; side panel has large gold/mana/army boxes; gold shown as a drawn coin (`COIN`, `drawCoin`); back link sits on the map beside zoom. Ray is hand-testing balance. Last computer-only run (300 games, before the Tithe; even share 25%): Dark 42%, Valkyries 29%, Emerald 24%, Dwarves 18%, Order 15%. Not built: Dark Host starting-Hydra swap (tested, small effect), gold-per-kill test, Last Stand, Call the Crusade.
- Last work (Nov 27): Ray's Realm — fifth army, the Dwarves (Stonehold Clans, team 5): Crossbowmen, Steam Tank (20g), stone walls only siege units break, mountain climbing, forts 18g (walls are drawn in code, `drawWall`, so neighbours join up; stone faces from `assets/wall_stone.webp`), own research and art. Ships (all armies): archers/crossbows/rangers shoot from aboard and all return fire on any attacker; "Unload all" button. Battles stay four armies max, enemies drawn at random. AI never keeps archers aboard on purpose. Boosted Nov 27 (tank move 3, hardier troops, +1 gold a turn). AI uses walls and mountains poorly. Map corner matters a lot (300 games: bottom-left won 44%, top-right 11%).
- Ray's Realm team gotcha: army ids are `ARMY_IDS` [0,1,2,3,5]; 4 is the barbarians and the "abandoned keep" marker. `keepOwner`/`seenKeep` are per map corner, not per army. Use `isArmy(t)`, never `t<4`.
- Terrain art gotcha: `t_*` tiles are saved as pointy-topped hexes and the game draws them turned 90° clockwise, so scenery must lie on its side (top pointing left) in the file. Gold/crystal mine, keep and fort tiles are drawn as saved.
- Pinned for later: military "Leader" units (Ray wants to think about it first).
