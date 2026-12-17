// Which kinds have FAL art. Files are cut-out WebPs made by tools/cutout.py; every unit image faces UP.
// A kind missing here (or whose file fails to load) keeps its code-made placeholder.
// scale is the on-map size multiplier: the cutout fills every image's frame, so size differences live here.
const unit = (k, scale) => ({ file: `assets/art/${k}.webp`, facing: 'up', scale });

// Buildings and the ore patch are drawn as upright billboards (facing 'camera'); scale multiplies the footprint-based size.
const bld = (k, scale = 1) => ({ file: `assets/art/${k}.webp`, facing: 'camera', scale });

export const ART = {
  worker: unit('worker', 1.1), rifleman: unit('rifleman', 0.95), antitank: unit('antitank', 1.1), lighttank: unit('lighttank', 1.3),
  mediumtank: unit('mediumtank', 1.7), artillery: unit('artillery', 2.0), heavytank: unit('heavytank', 2.1), repairrig: unit('repairrig', 1.5),
  hq: bld('hq', 1.25), depot: bld('depot', 1.0), barracks: bld('barracks', 0.9), factory: bld('factory', 0.95),
  techlab: bld('techlab', 0.65), labx: bld('labx', 0.85), turret: bld('turret', 1.0), patch: bld('patch', 1.6),
};

export function registerArt(setImageUrl, art = ART) {
  for (const [kind, a] of Object.entries(art)) setImageUrl(kind, a.file, a.scale ?? 1);
  if (art === ART) for (const [f, kinds] of Object.entries(FACTION_ART)) for (const [kind, a] of Object.entries(kinds)) setImageUrl(kind, a.file, a.scale ?? 1, f);
}

// Each rival army's own art, in assets/art/<army>/<kind>.webp (same cut-out rules; units face up). Missing kinds use the base art above.
const FA_KINDS = { worker: 1.1, rifleman: 0.95, antitank: 1.1, lighttank: 1.3, mediumtank: 1.7, artillery: 2.0, heavytank: 2.1, repairrig: 1.5,
  hq: 1.25, depot: 1.0, barracks: 0.9, factory: 0.95, techlab: 0.65, labx: 0.85, turret: 1.0 }; // building scales match the base art, so none is drawn larger than the Command Center
const FA = { swarm: FA_KINDS, bastion: FA_KINDS, phantom: FA_KINDS };
const BUILDING_KINDS = ['hq', 'depot', 'barracks', 'factory', 'techlab', 'labx', 'turret'];
export const FACTION_ART = Object.fromEntries(Object.entries(FA).map(([f, kinds]) => [f, Object.fromEntries(Object.entries(kinds).map(([k, sc]) =>
  [k, BUILDING_KINDS.includes(k) ? { file: `assets/art/${f}/${k}.webp`, facing: 'camera', scale: sc } : { file: `assets/art/${f}/${k}.webp`, facing: 'up', scale: sc }]))]));
