import type { Cost } from './colony'
import type { Zone } from './world'

type Site = {
  zone: Zone
  x: number
  y: number
  name: string
  log: { x: number; y: number; name: string; text: string }
  cache: { x: number; y: number; loot: Cost; text: string }
}

export const SITES = {
  lantern: {
    zone: 'flats', x: 63, y: 38, name: 'Lantern Depot',
    log: { x: 64, y: 39, name: 'Read the depot chalkboard', text: 'FIRST WINTER: One cup per person. No exceptions, even for the foreman. “Left a spare under the broken lamp southwest of the depot. It’s for whoever comes next.”' },
    cache: { x: 59, y: 41, loot: { seed: 2, crop: 1 }, text: 'Someone wrapped a fresh leaf and seeds in a child’s winter scarf.' },
  },
  station: {
    zone: 'ruins', x: 13, y: 7, name: 'Last Light Station',
    log: { x: 13, y: 8, name: 'Power the departure board', text: 'LAST TRAIN 04:12 — Held for the families coming up from Tunnel B. No further departures. “Platform key and spares are behind the fallen ticket gate to the west.”' },
    cache: { x: 8, y: 9, loot: { alloy: 1, circuit: 2 }, text: 'The stationmaster’s key is rusted through; the spares are still good.' },
  },
  signalhive: {
    zone: 'ruins', x: 38, y: 14, name: 'Glassline Signal Hive',
    log: { x: 38, y: 15, name: 'Read the cracked repeater plaque', text: 'SIGNAL HIVE: civilian repeaters were never meant to carry the evacuation net alone. “The parts cache answers only while a living settlement relay holds today’s phase. No steady phase, no handshake.”' },
    cache: { x: 42, y: 17, loot: { alloy: 1, circuit: 2 }, text: 'Vacuum-sealed repeater contacts and two clean coils are nested beneath a violet insulating cloth.' },
  },
  yard: {
    zone: 'dunes', x: 99, y: 13, name: 'Sunspoke Salvage Yard',
    log: { x: 99, y: 14, name: 'Read the crane manifest', text: 'Recovery order: solar frames before sundown; no more pulling wrecks with people still inside. “Good stock’s under the striped pallet southeast of the crane. Leave the other pile for the dust.”' },
    cache: { x: 104, y: 16, loot: { alloy: 3, circuit: 1 }, text: 'The braided cable and clean brackets are sorted by size, ready for another shift.' },
  },
  nursery: {
    zone: 'canopy', x: 20, y: 65, name: 'Fernwake Nursery',
    log: { x: 20, y: 66, name: 'Cycle the nursery airlock', text: 'Trial 26: roots punched through the irrigation trays. Trial 27: we stopped calling it an escape. “Field stock’s in the planter southwest of the dome. Give it dirt, not glass.”' },
    cache: { x: 15, y: 68, loot: { crop: 2, seed: 2 }, text: 'Living cuttings curl toward the light as the false bottom lifts.' },
  },
  tide: {
    zone: 'coast', x: 73, y: 66, name: 'Tidemark Listening Post',
    log: { x: 73, y: 67, name: 'Play the tide recorder', text: 'The tide gauge plays three knocks, then a reply from beneath the waves. “If we miss the boat, look in the mooring locker southeast of the receiver. Keep listening.”' },
    cache: { x: 78, y: 69, loot: { circuit: 2, crop: 1 }, text: 'A waxed ration and two coils sit beneath a stack of pencilled tide tables.' },
  },
  solarspur: {
    zone: 'dunes', x: 196, y: 13, name: 'Sunspire Array',
    log: { x: 196, y: 14, name: 'Read the array maintenance plate', text: 'SUNSPIRE ARRAY: Final alignment complete. When the eastern panels wake, do not waste their charge on machines that no longer feed anyone. “Spare capacitors are under the striped service pallet by the east road.”' },
    cache: { x: 201, y: 16, loot: { alloy: 2, circuit: 2 }, text: 'Capacitor coils and clean array brackets wait in a dust-sealed service crate.' },
  },
  rootvault: {
    zone: 'canopy', x: 30, y: 140, name: 'Rootvault Greenhouse',
    log: { x: 30, y: 141, name: 'Open the rootvault ledger', text: 'ROOTVAULT LEDGER: The southern dome never failed. It simply chose the forest over the paperwork. “Cuttings and root tonic are buried southwest of the old irrigation arch. Plant them where people can see them grow.”' },
    cache: { x: 25, y: 143, loot: { crop: 2, emberRoot: 1 }, text: 'A living Emberroot cutting is wrapped in damp moss beside two edible leaf bundles.' },
  },
  sporeloom: {
    zone: 'canopy', x: 40, y: 120, name: 'Sporeloom Terraces',
    log: { x: 40, y: 121, name: 'Read the sporeloom growth chart', text: 'SPORELOOM TERRACES: luminous threads open their seed valves only when neon rain writes through the canopy. Dry hands force nothing here. “The tonic cache is in the moss basket southwest of the lower terrace.”' },
    cache: { x: 35, y: 123, loot: { crop: 1, seed: 2 }, text: 'Rain-bright seed packets and one tonic leaf bundle are folded inside a living moss basket.' },
  },
  reefpost: {
    zone: 'coast', x: 210, y: 144, name: 'Reeflight Mooring',
    log: { x: 210, y: 145, name: 'Read the mooring tide slate', text: 'REEFLIGHT MOORING: The beacon chain ends here, but the answering lights do not. Last keeper notes three green flashes beneath the southern shelf. “Emergency coil and seed wax are in the dry locker near the inner mooring.”' },
    cache: { x: 205, y: 147, loot: { circuit: 2, seed: 1 }, text: 'Two dry coils and a waxed seed packet survive under a tide-stained locker lid.' },
  },
  tidewell: {
    zone: 'coast', x: 132, y: 150, name: 'Tidewell Receiver',
    log: { x: 132, y: 151, name: 'Read the tidewell lens card', text: 'TIDEWELL RECEIVER: salt blinded the lens by daylight, but charged skies write the combination across the water. Aurora green is enough; stormglass is better. “The dry cell is cached southeast of the receiver cradle.”' },
    cache: { x: 137, y: 153, loot: { circuit: 2, crop: 1 }, text: 'Two salt-dry coils and a waxed leaf ration sit beneath a prismatic lens cloth.' },
  },
  heliograph: {
    zone: 'dunes', x: 226, y: 24, name: 'Dustglass Heliograph',
    log: { x: 226, y: 25, name: 'Read the heliograph mirror card', text: 'DUSTGLASS HELIOGRAPH: survey mirrors were tuned to write through the copper haze, not fight it. “The parts drawer answers when first light crosses ember dust. Clear dawn shows nothing; afternoon glare blinds the pattern.”' },
    cache: { x: 231, y: 27, loot: { alloy: 2, circuit: 1 }, text: 'Two mirror-braced alloy ribs and one dust-proof coil are folded beneath a copper glare shutter.' },
  },
  terminus: {
    zone: 'ruins', x: 4, y: 25, name: 'Maglev Terminus',
    log: { x: 4, y: 26, name: 'Read the terminus departure slate', text: 'GLASSLINE TERMINUS: end of the western line. The platform cache answers the line’s hum, not bare hands. “While a settlement station powers the line today, the drawer listens. A master station keeps the pilot signal burning on its own.”' },
    cache: { x: 8, y: 27, loot: { alloy: 1, circuit: 2 }, text: 'A sealed fare strongbox holds two clean coils and a line-inspector’s alloy bracket.' },
  },
  bloomvault: {
    zone: 'canopy', x: 42, y: 156, name: 'Bloomvault Seed Cipher',
    log: { x: 42, y: 157, name: 'Read the bloomvault seed ledger', text: 'BLOOMVAULT SEED CIPHER: the vault does not count stored harvests; it listens for living charge. “Bring no basket. Keep one Emberroot dust-paired in the nursery and one Lumenleaf rain-paired in the colony bed. While both still grow, the cipher opens.”' },
    cache: { x: 37, y: 159, loot: { crop: 2, emberRoot: 1 }, text: 'Two tonic leaf bundles and a living Emberroot cutting rest inside a moss-sealed cipher drawer.' },
  },
  viaduct: {
    zone: 'ruins', x: 21, y: 30, name: 'Hollow Viaduct',
    log: { x: 18, y: 30, name: 'Read the viaduct inspection plate', text: 'HOLLOW VIADUCT: the old service arches still carry the west road over the Glassline. Inspectors rode the capsule with a mirror lamp and marked what only motion reveals. “The inspection hatch beneath the arches is invisible from the ground. You have to read it from the moving line.”' },
    cache: { x: 22, y: 31, loot: { alloy: 2, circuit: 1 }, text: 'Inside the hollow arch, a line-inspector’s mirror lamp, two alloy braces and one sealed coil wait in a dust-dry inspection hatch.' },
  },
  eastreach: {
    zone: 'dunes', x: 98, y: 30, name: 'Eastreach Halt',
    log: { x: 96, y: 31, name: 'Read the halt lamp card', text: 'EASTREACH HALT: end of the eastern line, last platform before the green wall. The halt lamp was the only light the dust never learned to fake. “The lamp keeper’s tin opens at dusk, when the lamp is lit and the line hums home. Noon glare and midnight both leave it shut.”' },
    cache: { x: 100, y: 31, loot: { alloy: 2, seed: 1 }, text: 'A lamp keeper’s tin holds two eastern alloy braces and one waxed seed packet saved for whoever still rides the line.' },
  },
  tidepools: {
    zone: 'coast', x: 233, y: 160, name: 'Fossil Tidepools',
    log: { x: 230, y: 160, name: 'Read the fossil bed placard', text: 'FOSSIL TIDEPOOLS: the oldest survey team catalogued shell mirrors older than the colony ship. Their hollow was never marked on any map. “The mirror ledger on the crag below the ridge remembers where the fossil cache was sunk. Without it, the pools keep their own counsel.”' },
    cache: { x: 237, y: 160, loot: { crop: 1, circuit: 2 }, text: 'Beneath the fossil shelf, two mirror-wrapped coils and a waxed leaf ration rest in a dry survey pocket older than the Ark.' },
  },
  wainwright: {
    zone: 'dunes', x: 117, y: 4, name: 'Wainwright’s Rest',
    log: { x: 115, y: 5, name: 'Read the wainwright’s tally', text: 'WAINWRIGHT’S REST: the wagon-maker who mended half the circuit’s axles camped here above the driftline, and his strongbox outlived the wagons. His tally is carved deep: “I never opened the box for debtors or braggarts. It opens for a trader running the circuit proper—arriving on a due day of the caravan count with fresh goods in the pack, glowseed and lumenleaf together. Proof of work, not promises.”' },
    cache: { x: 119, y: 5, loot: { alloy: 2, circuit: 1, crop: 1 }, text: 'The wainwright’s strongbox holds two axle-brace alloy blanks, one circuit spool and a waxed lumenleaf ration stamped with the wainwright’s own seal.' },
  },
  milepost: {
    zone: 'ruins', x: 4, y: 7, name: 'Milepost Seven',
    log: { x: 2, y: 8, name: 'Read the waystation roster', text: 'MILEPOST SEVEN: the seventh waystation of the old caravan circuit, where drivers signed the roster and split the water tally. The supply grate is latched to a brass calendar drum that still counts the circuit. “The drum never stopped turning. The caravan was due every seventh day of the count, starting the third. Sign on a due day and the grate believes the circuit still runs.”' },
    cache: { x: 6, y: 8, loot: { alloy: 1, crop: 2 }, text: 'The waystation cache holds a driver’s alloy pry bar and two waxed lumenleaf rations packed for the seventh-day circuit.' },
  },
  keepermark: {
    zone: 'dunes', x: 178, y: 8, name: 'Keeper’s Mark',
    log: { x: 176, y: 9, name: 'Read the keeper’s epitaph', text: 'KEEPER’S MARK: a lone shrine above the northern driftline, raised for the last vaultkeeper of the glassline. Her signet ring was never buried with her—it was passed to a daughter, then a granddaughter. “The vault latch reads blood, not bone. It opens only for a keeper’s kin walking beside you. The colony knows her line better than the dunes do.”' },
    cache: { x: 180, y: 9, loot: { circuit: 2, seed: 2 }, text: 'The keeper’s vault holds two circuit spools wrapped in vault vellum and two glowseeds in a keeper’s waxed pouch, sealed for kin and no one else.' },
  },
  switchtower: {
    zone: 'ruins', x: 14, y: 24, name: 'Glassline Switchtower',
    log: { x: 12, y: 25, name: 'Read the switchkeeper’s card', text: 'GLASSLINE SWITCHTOWER: every freight consist was weighed here before the western climb. The interlock cabinet is not keyed to metal but to memory. “The cabinet opens for the reading order the switchkeepers drilled: departure slate first, switch card second. Read the terminus departure slate, then this card, and the interlock believes you know the work.”' },
    cache: { x: 16, y: 25, loot: { alloy: 2, circuit: 2 }, text: 'The interlock cabinet holds two switch-tongue alloy blanks and a pair of circuit spools once used to trim the weighing relays.' },
  },
  tithehouse: {
    zone: 'dunes', x: 68, y: 28, name: 'Siding Tithehouse',
    log: { x: 66, y: 29, name: 'Read the tollkeeper’s slate', text: 'SIDING TITHEHOUSE: rail-age tollkeepers never took coin—there was none worth counting. Their resin lock read the cargo you carried, not the credit you promised. “The tithe chest opens for travelers carrying fresh goods: glowseed and lumenleaf together, green and living. It reads the resin and takes nothing.”' },
    cache: { x: 70, y: 29, loot: { alloy: 2, circuit: 1, seed: 1 }, text: 'The tithe chest holds two rail-braced alloy straps, one tollkeeper’s circuit spool and a waxed glowseed pressed flat as a receipt for tithes never taken.' },
  },
  shrine: {
    zone: 'flats', x: 59, y: 36, name: 'Homestead Shrine',
    log: { x: 56, y: 36, name: 'Read the shrinekeeper’s vow', text: 'HOMESTEAD SHRINE: when the first wagons stopped here, the shrinekeeper swore the camp would never count its own hunger as wealth. Her vow is cut into the roadstone: “This shrine does not open for the strong or the clever. It opens for the traveler whose camp is kept—every settler sheltered, every promise to them paid. Bring me a kept hearth, not a heavy pack.”' },
    cache: { x: 57, y: 38, loot: { alloy: 1, circuit: 1, seed: 2, crop: 2 }, text: 'The shrine coffer holds one alloy band, one circuit spool and two each of waxed glowseed and lumenleaf—a starter tithe for a camp that keeps its people, left by the first wagons for whoever keeps the next one.' },
  },
  bargereserve: {
    zone: 'coast', x: 206, y: 32, name: 'Bargemaster’s Reserve',
    log: { x: 209, y: 32, name: 'Read the bargemaster’s bond', text: 'BARGEMASTER’S RESERVE: where the toll road met the water, the bargemasters ferried the tithe chests across. Their bond is tarred into the mooring stone: “The reserve does not open for readers or riders. It opens for the traveler the road already trusts—one who has laid a tithe on the siding seal and been paid exact. Deeds, not words.”' },
    cache: { x: 207, y: 35, loot: { alloy: 2, circuit: 2, crop: 1 }, text: 'The bargemaster’s reserve coffer holds two tar-sealed alloy bands, two circuit spools and a lumenleaf ration—the ferrymen’s share, banked against a tithe already paid.' },
  },
  tollgate: {
    zone: 'dunes', x: 82, y: 26, name: 'Verdigris Tollgate',
    log: { x: 80, y: 27, name: 'Read the tollkeeper’s plate', text: 'VERDIGRIS TOLLGATE: the east road was never free. Toll machines outlived the currency they counted, so the keepers re-keyed them to the one metal that still mattered. The plate is green with verdigris but legible: “TOLL: TWO ALLOY, EXACT, NO CREDIT. The scale reads what you carry. The gate keeps what you pay. The strongbox pays back in what the road owed us.”' },
    cache: { x: 84, y: 27, loot: { circuit: 2, seed: 1, crop: 1 }, text: 'The toll strongbox counts out the road’s back-pay: two clean circuit spools, a waxed glowseed and a lumenleaf ration, weighed exact against the alloy the scale just kept.' },
  },
  dredgerfloat: {
    zone: 'coast', x: 193, y: 100, name: 'Dredger’s Float',
    log: { x: 190, y: 99, name: 'Read the dredger’s manifest', text: 'DREDGER’S FLOAT: the salvage rafts worked the shallows in pairs—one crew skimmed the surface drift, one crew dove the sump below. Their manifest ends mid-route: “We banked the skim-share here in the float locker for any crew still working. The dive-share stays at the sump light southeast—it answers only rain on the water after dark, when the divers’ lamp could not lie about the weather.”' },
    cache: { x: 194, y: 103, loot: { alloy: 2, seed: 1, crop: 1 }, text: 'The float locker holds the skim-share: two salt-cured alloy bands, a waxed glowseed and a lumenleaf ration—wrapped around a tarred tide-chart marking the sump light southeast.' },
  },
  sumplight: {
    zone: 'coast', x: 228, y: 155, name: 'Sump Light',
    log: { x: 225, y: 156, name: 'Read the divers’ lamp oath', text: 'SUMP LIGHT: the dive crews moored their lamp raft over the sump and swore by weather they could not fake. The oath is barnacled into the lamp post: “Our share opens only when rain is on the water after dark—the hours no lamp could counterfeit. Skimmers and fair-weather hands need not knock.”' },
    cache: { x: 228, y: 158, loot: { circuit: 2, alloy: 1, seed: 1 }, text: 'The sump light locker holds the dive-share: two pressure-sealed circuit spools, one alloy band and a waxed glowseed, dry beneath three generations of barnacles.' },
  },
  tidesap: {
    zone: 'coast', x: 211, y: 113, name: 'Tidesap Hollow',
    log: { x: 209, y: 111, name: 'Read the hollow keeper’s patient notice', text: 'TIDESAP HOLLOW: the resin-tappers never sealed their stores with locks at all. Sap does the work, and sap cannot be hurried. The notice is half-crystallized into the bark: “The hollow reads patience, nothing else. The day you first read this, the seal begins to cure. Three dawns must cross the water before it will know you. Come back then—not before, not with anything but time.”' },
    cache: { x: 209, y: 115, loot: { alloy: 1, circuit: 1, seed: 2, crop: 1 }, text: 'The hollow’s resin seal gives way at last, cured amber flaking off in sheets: one alloy band, one circuit spool, two waxed glowseed and a lumenleaf ration, preserved in sap since the tappers left.' },
  },
  mirrorcrag: {
    zone: 'coast', x: 231, y: 167, name: 'Mirrorlight Crag',
    log: { x: 230, y: 168, name: 'Read the mirror ledger', text: 'MIRRORLIGHT CRAG: survey mirrors once heliographed the southern fleet from this shelf. The ledger marks the fossil hollow among the tidepools northwest. “Our own cache answers the sun only at true midday, when every mirror face agrees. Morning and afternoon split the pattern.”' },
    cache: { x: 234, y: 167, loot: { alloy: 2, circuit: 1 }, text: 'A mirror-strapped survey case holds two polished alloy ribs and one lens-clean coil beneath a cracked heliograph shutter.' },
  },
  lanternshoal: {
    zone: 'coast', x: 210, y: 117, name: 'Lanternfish Shoal',
    log: { x: 207, y: 117, name: 'Read the lightkeeper\'s float card', text: 'LANTERNFISH SHOAL: a tethered marker float where the lanternfish still run at dusk. The lightkeepers moored here to count the shoals, and their card is salt-stiff but legible: "We sank the galley\'s strongbox where the deep shelf drops, southeast of the shoal. Her manifest opens only for a traveler who reads the road the way the bargemasters did—the milepost roster first, the tithehouse slate second, then her own manifest. The float\'s tide-table marks the wreck on your map."' },
    cache: { x: 209, y: 120, loot: { alloy: 1, crop: 1, circuit: 1 }, text: 'Under the marker float, a waxed strongbox holds one alloy band, a lumenleaf ration and a barnacled circuit spool—and a tarred tide-table that marks the sunken galley southeast, charted on your sector map now.' },
  },
  sunkengalley: {
    zone: 'coast', x: 229, y: 129, name: 'Sunken Galley',
    log: { x: 227, y: 131, name: 'Read the galley manifest', text: 'SUNKEN GALLEY: the hull of the tithe barge\'s sister ship, ribs above the tide-line since before the colony. Her manifest is nailed to the mast and ends in the bargemaster\'s hand: "The strongbox answers the reading order of the road: milepost roster, tithehouse slate, then this manifest. Read them in order and the seal believes you crew the circuit still."' },
    cache: { x: 231, y: 131, loot: { alloy: 2, circuit: 2, crop: 1 }, text: 'In the galley\'s ribs, a tarred strongbox holds two hull-plate alloy bands, two circuit spools and a waxed lumenleaf ration—the sister ship\'s share, banked against the reading order of the road.' },
  },
  duewaterbell: {
    zone: 'coast', x: 204, y: 100, name: 'Duewater Bell',
    log: { x: 207, y: 99, name: 'Read the bellkeeper\'s tally', text: 'DUEWATER BELL: the tide-caravans never met the road-caravans, but they kept the same count. The bellkeeper\'s tally is bolted to the float: "The bell answers only when the two counts cross—rain on the water on a due day of the caravan count, every seventh day from the third. The drum and the rain must agree, or the bell keeps its silence."' },
    cache: { x: 203, y: 103, loot: { alloy: 1, circuit: 2, crop: 1 }, text: 'In the bell float\'s dry throat, a tarred coffer holds one alloy band, two circuit spools and a waxed lumenleaf ration—the tide-caravan\'s share, banked against the day the drum and the rain agree.' },
  },
  canopylattice: {
    zone: 'canopy', x: 18, y: 65, name: 'Tuned Canopy Lattice',
    log: { x: 17, y: 62, name: 'Read the lattice keeper\'s note', text: 'TUNED CANOPY LATTICE: the first wardens grew a receiver lattice into the vault trees, tuned to the colony relay\'s voice. The keeper\'s note is woven into the resin: "The lattice hears only a relay in tune. Calibrate the signal relay, and while that day\'s tuning holds, the lattice will open its seed hollow. Drift is drift—the lattice does not listen to yesterday."' },
    cache: { x: 18, y: 68, loot: { seed: 2, circuit: 1, crop: 1 }, text: 'In the lattice hollow, resin-sealed and still warm: two glowseeds in a keeper\'s pouch, one circuit spool and a waxed lumenleaf ration—the first wardens\' tuning gift to whoever still keeps the relay true.' },
  },
  riggersroost: {
    zone: 'coast', x: 237, y: 102, name: 'Rigger\'s Roost',
    log: { x: 239, y: 100, name: 'Read the roost winch card', text: 'RIGGER\'S ROOST: the shore riggers hung their high winch above the tide-line, and the brake is honest rope, not metal. The winch card is tarred against the weather: "The brake only holds wet—rain on the water swells the rope true. And no winch answers a landsman\'s hand: bring a rigger who knows the hitch, or the hook keeps its catch."' },
    cache: { x: 239, y: 104, loot: { alloy: 2, circuit: 1, seed: 1 }, text: 'In the winch crib, hung dry above the tide-line: two alloy braces, one circuit spool and a waxed glowseed—the riggers\' catch, swage-locked and waiting for a hand that knows the hitch.' },
  },
  stormglassspine: {
    zone: 'coast', x: 219, y: 134, name: 'Stormglass Spine',
    log: { x: 218, y: 131, name: 'Read the conductor\'s warning', text: 'STORMGLASS SPINE: the survey teams bolted a conductor spine to the reef where the rarest weather lands. The warning plate is scorched but legible: "The charge vault drinks lightning, not lamplight. It opens only while the stormglass is in the sky—when the air itself turns to green fire. Any lesser weather and the vault stays dead. Do not touch the spine while it sings. Sign first, then the vault trusts you."' },
    cache: { x: 220, y: 137, loot: { alloy: 1, circuit: 3, crop: 1 }, text: 'In the charge vault, still humming with borrowed lightning: one alloy band, three circuit spools wound with storm glass and a waxed lumenleaf ration—the conductor crew\'s tithe to whoever reads the sky properly.' },
  },
  gloamlamp: {
    zone: 'coast', x: 205, y: 123, name: 'Gloamlamp Anchorage',
    log: { x: 204, y: 120, name: 'Read the lamplighter\'s instructions', text: 'GLOAMLAMP ANCHORAGE: the lamp-lighters pressed their own oil and lit the anchorage only at gloaming, when the water first reads as glass. The instructions are brass-plated over the oil pot: "The lamp reads the oil you carry, not the oil you promise. Carry living lumenleaf at the gloaming hour—dusk, when the light lies down on the water—and the lamp will open its oil vault. Noon glare burns the reading off; midnight is too dark to read at all."' },
    cache: { x: 206, y: 126, loot: { alloy: 1, circuit: 1, crop: 2 }, text: 'In the oil vault, sealed in lamp-glass: one alloy band, one circuit spool and two waxed lumenleaf rations—the lamp-lighters\' reserve, pressed for whoever still lights the gloaming properly.' },
  },
  beachedbuoy: {
    zone: 'strand', x: 150, y: 204, name: 'The Beached Buoy',
    log: { x: 147, y: 202, name: 'Read the channel keeper\'s plate', text: 'THE BEACHED BUOY: a channel marker the sea left behind when the shallows dried. The keeper\'s plate is bolted below the light cage, salt-crowned but legible: "Moored in forty fathoms, beached in forty years. The tide doesn\'t owe anyone an explanation. Left the cache in the cage for whoever walks the strand when the water is done with it."' },
    cache: { x: 152, y: 206, loot: { alloy: 1, circuit: 2, crop: 1 }, text: 'In the buoy\'s light cage, dry since before the colony: one alloy band, two circuit spools and a waxed lumenleaf ration—the channel keeper\'s last moorage fee, paid to the strand itself—and a salt-crusted survey peg that marks the old drainage pans further south, charted on your sector map now.' },
  },
  drainagepans: {
    zone: 'strand', x: 168, y: 214, name: 'The Drainage Pans',
    log: { x: 165, y: 212, name: 'Read the saltern keeper\'s tally', text: 'THE DRAINAGE PANS: when the sea began its long retreat, the saltern crews dug evaporation pans to harvest what it left behind. The keeper\'s tally is brined stiff: "Last pan dried the same year the buoy beached. Banked the final harvest in the sluice crib—salt-cured, so it keeps forever. Whoever reads this is standing where the tide used to argue with the land, and the argument is over."' },
    cache: { x: 170, y: 216, loot: { crop: 2, alloy: 1, seed: 1 }, text: 'In the sluice crib, salt-cured and sound: two waxed lumenleaf rations, one alloy band and a glowseed in a brine-proof tin—the final harvest of the saltern crews, banked against the sea\'s retreat.' },
  },
  sunkendome: {
    zone: 'canopy', x: 30, y: 206, name: 'The Sunken Dome',
    log: { x: 28, y: 203, name: 'Read the dome warden\'s creed', text: 'THE SUNKEN DOME: the original cultivation dome the vault trees escaped, half-buried now under their roots. The warden\'s creed is etched where the airlock was: "The resin only drinks in the rain—water is the catalyst, not the key. And it reads what you carry: bring a living glowseed and the resin knows the vault\'s own blood. Dry hands, empty hands—the dome keeps its nursery."' },
    cache: { x: 32, y: 208, loot: { seed: 2, crop: 1, circuit: 1 }, text: 'In the dome\'s nursery cradle, resin-sealed and alive: two glowseeds in a warden\'s wrap, a waxed lumenleaf ration and one circuit spool—the first vault\'s inheritance, paid to whoever carries its blood in the rain.' },
  },
  auroralmirror: {
    zone: 'strand', x: 210, y: 210, name: 'The Auroral Mirror',
    log: { x: 208, y: 208, name: 'Read the mirror keeper\'s testament', text: 'THE AURORAL MIRror: the survey teams\' last vanity—a mirror array meant to catch the sky\'s rarest lantern and hold it. The keeper\'s testament is bolted to the array frame: "The array only drinks aurora. Not rain, not stormglass fire, not honest daylight—the green-cold curtains or nothing. When the sky dances, the mirrors feed the charge cell. Anything less and the cell stays as dead as the sea we came to measure."' },
    cache: { x: 212, y: 212, loot: { alloy: 1, circuit: 2, seed: 1 }, text: 'In the charge cell, still humming with borrowed skyfire: one alloy band, two circuit spools wound in mirror-silver and a glowseed in a dark-tin—the mirror keeper\'s tithe to whoever waited for the sky to dance.' },
  },
  caravanrest: {
    zone: 'strand', x: 88, y: 192, name: 'The Caravaner\'s Rest',
    log: { x: 85, y: 190, name: 'Read the trail warden\'s vespers', text: 'THE CARAVANER\'S REST: where the coastal detour caravans made their strand camp, nothing left but a wheeltop shrine the wardens kept lit. The vesper plate is rubbed smooth by a century of thumbs: "The lamp is not for the dark—it is for the count. Light it when the drum says a caravan is due AND the day is folding into night. Dusk on a due day, no sooner, no later. The wheel keeps what the road promised."' },
    cache: { x: 91, y: 194, loot: { alloy: 1, crop: 1, seed: 1 }, text: 'Under the wheeltop shrine, in the warden\'s oilskin wrap: one alloy band, a waxed lumenleaf ration and a glowseed in a twist of lantern paper—the road\'s promise, kept for whoever read both the drum and the dusk.' },
  },
  countinghouse: {
    zone: 'strand', x: 150, y: 240, name: 'The Counting House',
    log: { x: 147, y: 238, name: 'Read the tally-master\'s credo', text: 'THE COUNTING HOUSE: deep in the southern pans stands the saltern\'s counting house, where the harvest was weighed in caravan weeks because no other calendar survived the retreat. The tally-master\'s credo is nailed inside the door frame: "The count is a living thing and rusts in unpracticed hands. The door reads the drum\'s due days, and it opens only for a counter who keeps counts of their own—bring me a chartkeeper whose living is the count, or do not knock."' },
    cache: { x: 153, y: 242, loot: { alloy: 2, circuit: 1, crop: 1 }, text: 'In the counting house strongbox, weighed and entered in a ledger no rust ever reached: two alloy bands, one circuit spool and a waxed lumenleaf ration—the tally-master\'s final balance, paid to a counter the drum still counts for.' },
  },
  pumphouse: {
    zone: 'strand', x: 76, y: 246, name: 'The Pump House',
    log: { x: 73, y: 244, name: 'Read the pump-keeper\'s roster', text: 'THE PUMP HOUSE: the tide pumps that drained the first pans, crewed only at first light because the brine was calmest before the wind rose. The pump-keeper\'s roster is bolted to the flywheel housing: "The brake sets hard as soon as the sun is up—an hour past dawn and no hand alive can free it. And the flywheel is no landsman\'s machine: bring a mechanic who knows brine-crusted bearings, come with the first light, or do not come at all."' },
    cache: { x: 79, y: 248, loot: { alloy: 2, seed: 1, circuit: 1 }, text: 'In the flywheel housing, greased against a century of brine: two alloy bands, a glowseed in a pump-keeper\'s wrap and one circuit spool—the morning shift\'s last pay, banked for whoever frees the brake at first light.' },
  },
  lightstair: {
    zone: 'strand', x: 302, y: 204, name: 'The Lightkeeper\'s Stair',
    log: { x: 299, y: 202, name: 'Read the lightkeeper\'s ledger', text: 'THE LIGHTKEEPER\'S STAIR: a switchback stair of salt-stone climbing the strand scarp to the lamp platform where the shore watch hung the east light. The keeper\'s ledger is all weather and oil measurements, except the final page: "The watch is gone and the rotation with it. Whoever climbs here with the shore in their keeping—the lamp stores are yours. The light never once went out on my watch. See that it does not go out on yours."' },
    cache: { x: 305, y: 206, loot: { alloy: 2, circuit: 2, crop: 1 }, text: 'In the lamp stores, the keeper\'s measure laid in waxed rows: two alloy ingots for lamp brackets, two circuit spools of signal wire and a lumenleaf ration pressed in oilcloth—the lightkeeper\'s stores, passed to the watch that finally came.' },
  },
  strandwarden: {
    zone: 'strand', x: 268, y: 222, name: 'The Strandwarden Bothy',
    log: { x: 265, y: 220, name: 'Read the shore-watch rota', text: 'THE STRANDWARDEN BOTHY: shore-watch shelter of the wardens who kept the strand lights burning. The rota board still holds its last rotation: "The shore watch stands every seventh day of the drum, and the bothy keeps its stores for the watch alone. The stores hatch knows a keeper: come on a drum day carrying a provision ration for the watch, and it opens as it opened for every keeper before you. Come empty or early, and you are weather, not watch."' },
    cache: { x: 271, y: 224, loot: { crop: 2, alloy: 2, circuit: 1 }, text: 'In the stores hatch, the watch\'s laid-in provisions in waxed rows: two lumenleaf rations of the keeper\'s measure, two alloy ingots for lamp repair and a circuit spool for the signal line—the shore watch\'s stores, passed to a keeper\'s hands at last.' },
  },
  eelgrasslamp: {
    zone: 'strand', x: 302, y: 246, name: 'The Eelgrass Lamp',
    log: { x: 299, y: 244, name: 'Read the lamp-tender\'s shellbook', text: 'THE EELGRASS LAMP: the last light of the southern watch, a glass lamp buoy bedded in the eelgrass where the strand turns east. The tender\'s shellbook is all oil and tide, except the final page: "The lamp drinks weather, not oil. It was hung for the boats that ran the southern dark, and it knows its weather: rain on the eelgrass after sundown, the hiss of it, the green of it. In that weather the lamp unseals its keeper\'s stores for whatever watch still walks the strand. All other nights it is only glass."' },
    cache: { x: 305, y: 248, loot: { circuit: 2, alloy: 2, crop: 2 }, text: 'In the lamp\'s keeper stores, sealed in waxed oilcloth against the salt: two circuit spools of lamp wire, two alloy ingots of bracket plate and two lumenleaf rations—the southern watch\'s stores, yielded to the rain-dark at last.' },
  },
  gristkeeper: {
    zone: 'coast', x: 290, y: 48, name: 'The Gristkeeper\'s Rest',
    log: { x: 287, y: 46, name: 'Read the gristkeeper\'s bench carved lid', text: 'THE GRISTKEEPER\'S REST: a bench and weathered lean-to above the strait where the miller\'s keeper spent the grinding hours watching the tide turn. The bench lid is carved deep: "The wheel does the work and the keeper does the waiting. Whoever finds this bench found it because the wheel trusts you—so the rest is yours too. My measure is in the lean-to: oil for the axle, wire for the bell, seed for the shore garden I never finished planting. Sit a while. The strait is honest company."' },
    cache: { x: 293, y: 50, loot: { alloy: 2, circuit: 1, seed: 2 }, text: 'In the lean-to\'s waxed measure: two alloy ingots of axle plate, a circuit spool for the tide bell and two glowseeds of the shore garden that never got planted—the gristkeeper\'s rest, kept exactly as carved.' },
  },
  tidemill: {
    zone: 'coast', x: 292, y: 70, name: 'The Tidemill',
    log: { x: 289, y: 68, name: 'Read the miller\'s wheelbook', text: 'THE TIDEMILL: a strait-shore tide mill of the east shore wardens, its wheel frozen half out of the millpond. The miller\'s wheelbook is all grist weights, except the final entry: "The sluice answers the turning tide, and the miller\'s due is one alloy weight, exact—the wheel keeps the count, not the keeper. Bring the wheel its due at dusk, when the strait turns, and it will grind one last measure for whatever keeper still walks the shore. The tide turns twice a day. The wheel was patient. Be patient with it."' },
    cache: { x: 295, y: 72, loot: { alloy: 3, seed: 2, crop: 1 }, text: 'In the mill\'s grain loft, sealed in waxed oilcloth against the sea air: three alloy ingots of wheel plate, two glowseeds of the miller\'s own allotment and a lumenleaf ration—the last measure, ground and paid, as the wheelbook always promised.' },
  },
  wardenswharf: {
    zone: 'coast', x: 294, y: 150, name: 'The Warden\'s Wharf',
    log: { x: 291, y: 148, name: 'Read the harbormaster\'s slate', text: 'THE WARDEN\'S WHARF: the east shore landing where the wardens\' small boats beached between watches. The harbormaster\'s slate is all mooring arithmetic, except the final line: "The landing crane answers the old arrangement: mooring tithes fell due on the drum days, one alloy weight exact, and the crane keeps the count, not the keeper. Feed the crane its due on a drum day and it will lift the stores as it lifted them for every crew that paid honest weight. The drum remembers. The crane counts."' },
    cache: { x: 297, y: 152, loot: { alloy: 3, circuit: 2, crop: 1 }, text: 'In the crane-lifted stores, the harbormaster\'s reserve in waxed rows: three alloy ingots of boat plate, two circuit spools of signal wire and a lumenleaf ration—the tithe returned threefold, as the old arrangement always promised honest weight.' },
  },
  raincatch: {
    zone: 'dunes', x: 300, y: 8, name: 'The Raincatch Repeater',
    log: { x: 297, y: 6, name: 'Read the catchment log', text: 'THE RAINCATCH REPEATER: a catchment tower of the east line survey, built where the dunes almost never drink. The keeper\'s log is a century of dust entries, except the last: "Rain is the one signal this desert cannot noise out. The repeater drinks only when the sky does—when neon-rain falls on these dunes, the catchment gates open and the tower remembers it was built for water, not waiting. Come in the rain. There is no other key, because there is no other weather that matters here."' },
    cache: { x: 303, y: 10, loot: { circuit: 2, alloy: 2, seed: 1 }, text: 'In the catchment cistern, sealed against a hundred years of dust: two circuit spools of repeater wire, two alloy ingots of tower plate and a glowseed the keepers swore they would plant the day the rains came back—the tower\'s harvest, yielded to the rain.' },
  },
  duneanchor: {
    zone: 'dunes', x: 268, y: 6, name: 'The Dune Anchor',
    log: { x: 265, y: 4, name: 'Read the stormmaster\'s mooring log', text: 'THE DUNE ANCHOR: the caravan ground where east line crews moored their wagons against the ember-dust storms, four deadman anchors sunk in a ring around a stone-cold fire pit. The stormmaster\'s mooring log is a century of storm entries, except the last: "The anchor stone reads only weather and weight. When the ember-dust blows and the crew pays its storm due—one alloy weight exact, for the irons that hold—the stone keeps what it is given and opens what it guards. The storm is the doorkeeper. The weight is the key. There was never any other arrangement."' },
    cache: { x: 271, y: 8, loot: { alloy: 3, circuit: 1, crop: 1 }, text: 'In the anchor stone\'s storm cache, sealed against a century of blowing dust: three alloy ingots of anchor plate, one circuit spool of lightning ground wire and a waxed lumenleaf ration the stormmasters never needed—the storm due returned threefold, as the mooring log always promised honest weight.' },
  },
  seedstock: {
    zone: 'dunes', x: 302, y: 20, name: 'The Seedstock Convoy',
    log: { x: 299, y: 18, name: 'Read the convoy master\'s tally', text: 'THE SEEDSTOCK CONVOY: the east line\'s last train, six wagons heavy with nursery seedstock bound for the verdant wall, frozen mid-dune when the line failed. The convoy master\'s tally ends mid-column: "The seed vault is no strongbox. It answers the way all nursery things answer—it knows its own. Bring the vault a living glowseed carried by hands that raise living things, and it will open as it opened for us every morning of the march."' },
    cache: { x: 305, y: 22, loot: { seed: 3, crop: 1, alloy: 2 }, text: 'In the seed vault, cooled a hundred years in waxed strata: three glowseeds of the east line\'s finest nursery stock, one waxed provision crate and two alloy ingots stamped with the convoy guild mark—the train\'s cargo, delivered at last.' },
  },
  scalehouse: {
    zone: 'coast', x: 292, y: 122, name: 'The Scalehouse',
    log: { x: 289, y: 120, name: 'Read the weightmaster\'s ledger', text: 'THE SCALEHOUSE: the east shore weigh station where the wardens tallied every boat\'s catch and cargo against the strait\'s steep tithe. The weightmaster\'s ledger is a century of balanced columns, except the final entry: "The great scale trusts no ledger but its own beam. It answers weight carried by hands that know what weight means—bring a keeper of machines, for the beam\'s truth is a machine\'s truth, and pay the beam its due of one alloy exact. The scale keeps what it is given and yields what it guards. There was never any other arithmetic."' },
    cache: { x: 295, y: 124, loot: { alloy: 3, circuit: 2, crop: 1 }, text: 'In the scalehouse strong room, weighed and sealed a hundred years ago: three alloy ingots of beam plate, two circuit spools of tally wire and a waxed lumenleaf ration—the beam\'s due returned threefold, balanced to the gram, as the great scale always promised honest hands.' },
  },
  bondhouse: {
    zone: 'coast', x: 292, y: 168, name: 'The Bondhouse',
    log: { x: 289, y: 166, name: 'Read the bondmaster\'s bond book', text: 'THE BONDHOUSE: the bonded warehouse of the east shore wardens, where cargo too precious for open storage waited out the storms under seal. The bondmaster\'s bond book is a century of sealed entries, except the last: "A bond is two proofs, never one: proof of weight — one alloy exact, held against the bond — and proof of purpose — living cargo in transit, for sealed stores exist to serve the carrying of things. Bring the house its alloy bond with a living glowseed in your pack, and the seal answers as it answered every honest carrier. One proof is a promise. Two proofs is a bond."' },
    cache: { x: 295, y: 170, loot: { alloy: 3, circuit: 2, seed: 1 }, text: 'In the bonded vault, sealed against a hundred years of storm surge: three alloy ingots of vault plate, two circuit spools of seal wire and a glowseed of the wardens\' own carrying stock—the bond returned threefold, as the bond book always promised two honest proofs.' },
  },
  stormwatch: {
    zone: 'coast', x: 292, y: 90, name: 'The Stormwatch Redoubt',
    log: { x: 289, y: 88, name: 'Read the watch commander\'s rota', text: 'THE STORMWATCH REDOUBT: the sea-watch fort of the east shore wardens, built where the strait narrows and the storms turn. The watch commander\'s rota is a century of watch entries, except the last: "The redoubt does not open for the strong, the early or the well-intentioned. It opens for a watch kept properly: on the drum day, at the dusk turning, carrying living seed for the wall—as every relief watch carried it, so the wall never went a season untended. Three proofs, or no proof at all. The strait is watching."' },
    cache: { x: 295, y: 92, loot: { alloy: 3, circuit: 2, seed: 2 }, text: 'In the redoubt\'s magazine, sealed behind three proofs a hundred years: three alloy ingots of bastion plate, two circuit spools of signal wire and two glowseeds of the relief watch\'s wall stock—the watch\'s stores, yielded to a watch kept properly, as the rota always promised.' },
  },
  verdantwall: {
    zone: 'coast', x: 300, y: 110, name: 'The Verdant Wall',
    log: { x: 297, y: 108, name: 'Read the warden-general\'s seal', text: 'THE VERDANT WALL: across the eastern strait stands the wall the east line was carrying seedstock toward—a living windbreak a hundred years in the growing, now wild past all tending. The warden-general\'s seal is pressed into the gate resin: "The wall does not open for strength, nor for weather, nor for any single key. It opens for proof that the land is read and kept: show me the count kept at the counting house, the brake freed at the pump house, the lamp lit at the caravaner\'s rest—and the gate will believe the frontier is in keeping hands."' },
    cache: { x: 303, y: 112, loot: { seed: 2, crop: 2, circuit: 2 }, text: 'In the wall\'s seed vault, a hundred years of careful breeding in waxed rows: two glowseeds of the wall\'s own line, two waxed lumenleaf rations and two circuit spools wound in green-silver—the warden-general\'s grant to hands the frontier can be trusted to.' },
  },
  wrecklight: {
    zone: 'strand', x: 290, y: 228, name: 'The Wrecklight',
    log: { x: 287, y: 226, name: 'Read the wrecker\'s confession', text: 'THE WRECKLIGHT: a false beacon tower of the bad years, when wreckers lit lying lights to bend ships onto the strand rocks. The last wrecker\'s confession is nailed inside the lamp door: "We never kept a ledger, but the tower kept one for us. It opens only for a reader of rigging, in the rain-dark, when no honest ship would be out—because only a rigger can tell a lying light from a true one, and only the rain-dark knows what we did. Three signs, or the door stays shut. Let the sea witness I am glad it never opened for us."' },
    cache: { x: 293, y: 230, loot: { alloy: 3, circuit: 2, crop: 1 }, text: 'In the wrecker\'s hidden strongbox, a hundred years of ill-gotten salvage the sea never let them spend: three alloy ingots of ship plate, two circuit spools of lantern wire and a waxed lumenleaf ration—yielded at last to hands the rain-dark judges honest.' },
  },
  mourninglight: {
    zone: 'strand', x: 296, y: 216, name: 'The Mourning Light',
    log: { x: 293, y: 214, name: 'Read the memorial plaque', text: 'THE MOURNING LIGHT: a small true beacon built by the families of the wrecked, close enough to the wreckers\' tower to answer it. The memorial plaque is weathered almost smooth: "We could not unlight their lying lamp. So we lit a true one beside it, and kept it swept, and read the names every year at the turning of the dark. A true light is not vengeance. It is the opposite, lit nightly. If you found the tower\'s strongbox, then the worst is over—sit a while. The names are read. The light is true."' },
    cache: { x: 299, y: 218, loot: { crop: 2, seed: 1, circuit: 1 }, text: 'Beneath the memorial stones, in a dry tin the families kept for whoever would finish the story: two waxed lumenleaf rations, a glowseed of the memorial garden and a circuit spool of lamp wire—the vigil\'s small inheritance, left for the one who read both lights.' },
  },
  prismshelf: {
    zone: 'coast', x: 290, y: 44, name: 'The Prism Shelf',
    log: { x: 287, y: 42, name: 'Read the tuner\'s prism book', text: 'THE PRISM SHELF: the aurora-tuning shrine of the east shore wardens, a shelf of tuned prism glass angled at the northern sky. The tuner\'s prism book is a century of tuning entries, except the last: "The prisms drink only sky-fire, and they tune only toward living things. Three offerings, one night: the aurora overhead, a living glowseed to tune toward, and one alloy weight for the shelf\'s keeping—the metal remembers the tuning. The sky does the work. The seed aims it. The weight pays for the remembering."' },
    cache: { x: 293, y: 46, loot: { alloy: 3, circuit: 2, crop: 1 }, text: 'In the prism shelf\'s tuning case, sealed against a hundred years of dark nights: three alloy ingots of shelf plate, two circuit spools of tuning wire and a waxed lumenleaf ration—the tuning due returned threefold, as the prism book always promised honest nights.' },
  },
  tunersrest: {
    zone: 'coast', x: 294, y: 54, name: 'The Tuner\'s Rest',
    log: { x: 291, y: 52, name: 'Read the tuner\'s daybook', text: 'THE TUNER\'S REST: the small camp where the prism tuners waited out the dark nights between aurora. The tuner\'s daybook is mostly weather tallies, except the last page: "They think tuning is the work. It is not. The work is the waiting—keeping the fire low, the tea warm, the prism cloth dry, and the watch honest through a hundred dark nights for one hour of sky-fire. Whoever reads this: the shelf is tuned. Sit a while. The waiting was never wasted."' },
    cache: { x: 297, y: 56, loot: { crop: 2, seed: 1, alloy: 1 }, text: 'In the tuner\'s fireside tin, dry a hundred years: two waxed lumenleaf rations, a glowseed of the tuner\'s own carrying stock and an alloy ingot of prism-shelf plate—the waiting\'s small inheritance, left for whoever the sky-fire brings.' },
  },
  dawnlighter: {
    zone: 'coast', x: 292, y: 66, name: 'The Dawnlighter',
    log: { x: 289, y: 64, name: 'Read the dawnlighter\'s rota', text: 'THE DAWNLIGHTER: the east shore\'s rain-fed signal lamp, a tall copper head that drank the rain-dark and answered it at first light. The dawnlighter\'s rota is a century of ignition entries, except the last: "The lamp is not lit by hand. It is lit by agreement: the drum must count a due day, the sky must weep its neon rain, and the light must be first—the lamp reads all three or none. Caravan morning, rain-dark, first light. The old lamps did not burn for the lazy, the early, or the dry."' },
    cache: { x: 295, y: 68, loot: { circuit: 3, alloy: 2, crop: 1 }, text: 'In the dawnlighter\'s ignition case, sealed since the last due-day rain-dawn: three circuit spools of lamp wire, two alloy ingots of head plate and a waxed lumenleaf ration—the lamp\'s keeping, yielded to the reader who brought all three agreements at once.' },
  },
  lamptender: {
    zone: 'coast', x: 288, y: 72, name: 'The Lamptender\'s Cot',
    log: { x: 287, y: 70, name: 'Read the tender\'s narrow ledger', text: 'THE LAMPTENDER\'S COT: the narrow shelter of the keeper who waited out the due-day nights below the lamp. The tender\'s ledger is mostly tallies of wick and oil, except the last page: "They think the lighting is the work. It is not. The work is the week before—counting the drum, reading the sky, sleeping in your boots so the first light finds you awake. Whoever lit the lamp: you already know. The cot is yours the next time the drum and the rain agree. The coffee tin is behind the door stone."' },
    cache: { x: 291, y: 74, loot: { crop: 2, seed: 1, circuit: 1 }, text: 'Behind the door stone, in the tender\'s coffee tin, dry a hundred years: two waxed lumenleaf rations, a glowseed of the cot\'s window box and a circuit spool of wick wire—the waiting\'s small wages, left for the one the lamp woke.' },
  },
  glasswright: {
    zone: 'coast', x: 292, y: 84, name: 'The Glasswright\'s Furnace',
    log: { x: 289, y: 82, name: 'Read the glasswright\'s batch book', text: 'THE GLASSWRIGHT\'S FURNACE: the shore glassworks where every prism on the shelf was blown, a brick-mouthed furnace that never fully cooled for ninety years. The glasswright\'s batch book is all melt arithmetic, except the last page: "Glass reads what the blower carries. Dead hands make dead glass. The furnace opens for two proofs carried together: a living seed, because glass is only frozen light and light belongs to growing things, and a wound circuit, because the tuning wire is the furnace\'s own child come home. Bring life and wire, or bring nothing."' },
    cache: { x: 295, y: 86, loot: { circuit: 2, alloy: 2, seed: 1 }, text: 'In the furnace\'s annealing arch, wrapped in a century of ash-felt: two circuit spools of the furnace\'s own tuning wire, two alloy ingots of door plate and a glowseed of the glasswright\'s window row—the melt\'s keeping, yielded to hands that carry life and wire together.' },
  },
  wardsmith: {
    zone: 'coast', x: 292, y: 98, name: 'The Wardsmith\'s Anvil',
    log: { x: 289, y: 96, name: 'Read the smith\'s tally iron', text: 'THE WARDSMITH\'S ANVIL: the shore smithy where every lamp cage and prism frame on the keeper\'s coast was forged, an anvil of fused glass-steel that never once rang for free. The smith\'s tally iron is stamped with a century of accounts, except the last: "The anvil reads three things or nothing. The hour—dusk, when the fire was banked and the true metal was poured. The price—one alloy weight, exact, for the forge\'s keeping, because iron remembers what it cost. And the craft—one wound circuit carried, because the tuning wire was the smith\'s own child and the anvil opens only for family. Come at dusk, pay the weight, carry the wire. The anvil knows its own."' },
    cache: { x: 295, y: 100, loot: { alloy: 3, circuit: 2, seed: 1 }, text: 'Beneath the anvil\'s quench trough, in a forge-sealed strongbox: three alloy ingots of anvil plate—the forge price returned threefold, as honest iron always pays—two circuit spools of cage wire and a glowseed of the smith\'s window row.' },
  },
  smithslean: {
    zone: 'coast', x: 288, y: 104, name: 'The Smith\'s Lean',
    log: { x: 287, y: 102, name: 'Read the smith\'s wall charcoal', text: 'THE SMITH\'S LEAN: the driftwood lean-to where the wardsmith slept between dusk pours, close enough to hear the anvil cool. The wall charcoal is mostly forge-tally, except one long sentence: "They think the pour is the work. It is not. The work is the banking—raking the coals just so, so the dusk fire lights true and the metal pours honest. Whoever rang the anvil: you already know. The lean is dry, the bunk is sound, and there is a tin of nails behind the door post that never once rusted. The waiting was the craft."' },
    cache: { x: 291, y: 106, loot: { crop: 2, alloy: 1, circuit: 1 }, text: 'Behind the door post, in the smith\'s nail tin, dry a hundred years: two waxed lumenleaf rations, an alloy ingot of anvil plate and a circuit spool of cage wire—the banking\'s small wages, left for the one the dusk fire knew.' },
  },
  stormcount: {
    zone: 'dunes', x: 292, y: 16, name: 'The Stormcount Pillar',
    log: { x: 289, y: 15, name: 'Read the counter\'s tally stone', text: 'THE STORMCOUNT PILLAR: the caravan waymark that counted ember-dust storms for a hundred years, a fused glass pillar the desert itself sandblasted into a ledger. The counter\'s tally stone is set at its foot: "The pillar does not open for the curious. It opens when three counts agree: the drum\'s count—a due day, when the storm-counters walked their rounds; the sky\'s count—ember-dust blowing, the storm itself present to be counted; and the traveler\'s count—one waxed ration carried, the counter\'s provision, because no count was ever taken on an empty stomach. Three counts, or the pillar keeps its own."' },
    cache: { x: 295, y: 17, loot: { alloy: 2, crop: 2, circuit: 2 }, text: 'In the pillar\'s hollow foot, sealed against a century of blowing dust: two alloy ingots of waymark plate, two waxed lumenleaf rations of the counters\' own issue and two circuit spools of tally wire—the storm-count\'s keeping, yielded to the traveler who brought all three counts at once.' },
  },
  countersrest: {
    zone: 'dunes', x: 290, y: 21, name: 'The Counter\'s Rest',
    log: { x: 287, y: 21, name: 'Read the counter\'s daybook', text: 'THE COUNTER\'S REST: the stone windbreak where the storm-counters waited out the dust they came to count. The counter\'s daybook is mostly tally marks, except the last page: "They think the counting is the work. It is not. The work is the standing—keeping the tally stone dry, the ration unopened, the watch honest, while the desert tries to bury you in arithmetic. Whoever read the pillar: the counts agreed. Sit a while behind the windbreak. The storm does the counting now. It always did."' },
    cache: { x: 293, y: 22, loot: { crop: 2, seed: 1, alloy: 1 }, text: 'Beneath the windbreak\'s flat stone, in the counter\'s ration tin: two waxed lumenleaf rations, a glowseed of the counter\'s carrying stock and an alloy ingot of waymark plate—the standing\'s small wages, left for the one the three counts knew.' },
  },
  emberward: {
    zone: 'dunes', x: 292, y: 25, name: 'The Emberward Stone',
    log: { x: 289, y: 24, name: 'Read the wardkeeper\'s toll plate', text: 'THE EMBERWARD STONE: the waystation stone where caravans paid their storm insurance in the bad years, a fused pillar the color of banked fire. The wardkeeper\'s toll plate is bolted at its foot: "The stone is not a charity. It opens when the need is proven three ways: the storm—ember-dust blowing, because insurance is only owed in weather; the hour—dusk, when the caravans made camp and counted their losses; and the premium—one alloy weight for the stone\'s keeping, because a promise without a price is only a wish. In dust, at dusk, with the weight. The stone remembers every crew that paid, and not one of them ever needed it."' },
    cache: { x: 295, y: 26, loot: { alloy: 3, crop: 1, circuit: 2 }, text: 'Beneath the stone\'s toll shelf, in a dust-sealed strongbox: three alloy ingots of waymark plate—the premium returned threefold, as honest insurance always pays—two circuit spools of tally wire and a waxed lumenleaf ration.' },
  },
  wardkeepershollow: {
    zone: 'dunes', x: 290, y: 30, name: 'The Wardkeeper\'s Hollow',
    log: { x: 287, y: 30, name: 'Read the wardkeeper\'s accounts', text: 'THE WARDKEEPER\'S HOLLOW: the dugout hollow where the toll-keeper waited out the storms he insured against. The wardkeeper\'s accounts are a century of premiums, except the last line: "They think the paying out is the work. It is not. The work is the never paying—not because we cheated, but because the crews who paid the stone learned to read the weather, and the weather never once beat them after that. Insurance is a teacher charging tuition. Whoever read the stone: you already know. The hollow is dry. The tuition was never wasted."' },
    cache: { x: 293, y: 31, loot: { crop: 2, seed: 1, alloy: 1 }, text: 'In the hollow\'s floor cache, beneath the wardkeeper\'s own bed stone: two waxed lumenleaf rations, a glowseed of the hollow\'s window pot and an alloy ingot of toll plate—the tuition\'s small refund, left for the one the stone educated.' },
  },
  pilgrimcache: {
    zone: 'dunes', x: 292, y: 7, name: 'The Pilgrim\'s Cache',
    log: { x: 289, y: 6, name: 'Read the pilgrim\'s vow stone', text: 'THE PILGRIM\'S CACHE: the waymark cache of the walking years, before caravans, when the frontier was crossed on foot or not at all. The pilgrim\'s vow stone is worn to the grain: "The road read what you carried, and it reads it still. This cache opens for no storm, no drum, no hour and no price. It opens for empty hands—for the traveler who arrives carrying nothing but the walking. Lay down your alloy, your wire, your seed and your bread, and the cache will know you for a pilgrim. The walking was the wealth. It still is."' },
    cache: { x: 295, y: 8, loot: { crop: 2, seed: 2, circuit: 1 }, text: 'In the pilgrim\'s stone boot, sealed since the walking years: two waxed lumenleaf rations, two glowseeds of the road\'s own scattering and a circuit spool of vow wire—the road\'s provision, yielded to the traveler who arrived with empty hands and full walking.' },
  },
  pilgrimrest: {
    zone: 'dunes', x: 290, y: 11, name: 'The Pilgrim\'s Rest',
    log: { x: 287, y: 11, name: 'Read the pilgrim\'s sand letters', text: 'THE PILGRIM\'S REST: the shaded scrape where the walkers slept their one night between the dunes and the shore. The sand letters are re-cut every generation, the last cutting still sharp: "They think the arriving is the work. It is not. The work is the walking light—leaving behind everything that makes the road shorter, because the road is the point. Whoever read the vow stone with empty hands: you already know. Rest. The scrape is cool, the night is short, and the road keeps what you carried for you. It always did."' },
    cache: { x: 293, y: 12, loot: { crop: 2, alloy: 1, seed: 1 }, text: 'Beneath the scrape\'s night stone, in the pilgrim\'s walking tin: two waxed lumenleaf rations, an alloy ingot of waymark plate and a glowseed of the road\'s scattering—the walking\'s small wages, left for the one who came light.' },
  },
  glassmirage: {
    zone: 'dunes', x: 140, y: 28, name: 'The Glassmirage',
    log: { x: 137, y: 28, name: 'Read the mirage survey stake', text: 'THE GLASSMIRAGE: a heat-glassed crater pool in the deep interior, where some old burning fused the sand into a sheet of green-black glass that holds the sky like water. The survey stake is scorched but legible: "They crossed the interior before the rail, before the rim road—nine waystations, dug and stocked, numbered north to south. The glass you are standing on was waystation seven. The burning took six of them. If you are reading this with the wind wrong and the light strange, do not trust what the crater shows you: the glass keeps every sky it has ever held, and it shows them all at once. Waystation Nine still stands east of here. The waybill in the cache marks it."' },
    cache: { x: 144, y: 30, loot: { alloy: 1, crop: 2, seed: 1 }, text: 'In a copper tube sunk at the crater\'s rim, sealed against the heat that made the glass: an alloy ingot of survey plate, two waxed lumenleaf rations and a glowseed of the interior\'s scattering—and the waybill, ink still dark, charting the last standing waystation of the nine.' },
  },
  waystationnine: {
    zone: 'dunes', x: 160, y: 26, name: 'Waystation Nine',
    log: { x: 163, y: 26, name: 'Read the waystation clock card', text: 'WAYSTATION NINE: the last standing waystation of the interior crossing, its dugout roof still tight after a hundred years of burning nights. The clock card is nailed inside the door, the printing small and exact: "This station keeps storm hours. The cache opens when the burning is on the dunes after dark—ember-dust falling in the night hours, when a pinned traveler needs the stores most and can least be turned away. Daytime is for the able. The night storm is for the desperate. The station was built for the desperate. —Stationkeeper, ninth of nine."' },
    cache: { x: 160, y: 29, loot: { crop: 2, alloy: 1, circuit: 1 }, text: 'In the station\'s floor locker, beneath a century of drifted ember-dust: two waxed lumenleaf rations, an alloy ingot of station plate and a circuit spool of clock wire—the desperate hour\'s provision, yielded to the traveler the storm hours admitted.' },
  },
  brinebarge: {
    zone: 'coast', x: 146, y: 52, name: 'The Brine Barge',
    log: { x: 143, y: 52, name: 'Read the bargemaster\'s salt manifest', text: 'THE BRINE BARGE: a basin trader\'s barge, beached upright in the middle of the desert, fifty miles from any water the maps still show. The salt manifest is fused to the helm post: "They called it the mirrorland then—an inland sea so still the stars drowned in it whole. We carried salt and glass across it for forty years. Then the water stepped back one winter and never once looked over its shoulder. The basin is dry but the sea never really left: it weathers this ground still, the same rain, the same sky. East of here the mirrormere remains—the last water of the mirrorland, a shallow pool no wider than a courtyard. It keeps the old habit: it reads the stars. The barge\'s cache marks the shore."' },
    cache: { x: 150, y: 54, loot: { crop: 2, circuit: 1, seed: 1 }, text: 'In the barge\'s salt-crusted strongbox, dry since the water left: two waxed lumenleaf rations, a circuit spool of helm wire and a glowseed of the basin\'s scattering—and a star chart of the mirrorland\'s last water, inked for the traveler who walks the sea floor.' },
  },
  mirrormere: {
    zone: 'coast', x: 170, y: 48, name: 'The Mirrormere',
    log: { x: 167, y: 48, name: 'Read the mere keeper\'s lens card', text: 'THE MIRRORMERE: the last water of the inland sea, a shallow hypersaline pool ringed with salt crust that no wind ever seems to ripple. The lens card is bolted to the keeper\'s lectern: "The mere reads starlight, nothing else. When the sky is clear and the night is on the water, the surface becomes the old mirrorland entire—and the starlight lens at the pool\'s heart focuses, and the cache seam opens. Rain ripples it blind. Dust films it blind. It must be a clear night sky, the kind the basin only keeps when the weather is looking elsewhere. The stars were the first cargo. The mere still takes them."' },
    cache: { x: 170, y: 51, loot: { alloy: 2, circuit: 1, crop: 1 }, text: 'In the mere keeper\'s lens case, dry inside its triple seal: two alloy ingots of ballast plate, a circuit spool of focus wire and a waxed lumenleaf ration—the starlight cargo, yielded to the traveler the clear night admitted.' },
  },
  burnedwaystation: {
    zone: 'dunes', x: 128, y: 24, name: 'The Burned Waystation',
    log: { x: 131, y: 24, name: 'Read the third keeper\'s scorched tally', text: 'THE BURNED WAYSTATION: the ruin of waystation three, the first of the six the burning took. The roof fell a century ago and the dunes have been sifting the ashes ever since, but the third keeper\'s scorched tally is still nailed to the door frame that no longer holds a door: "We knew the storm hours by heart, all nine of us. What we did not know was that the burning could last four nights. The stores went out the door on the second night, all of them, every seed and every ration—travelers pinned in the lee, forty-one souls. On the fourth night the station itself fed them: the beams, the door, the roof, all of it burned for warmth and nobody once said the word cost. The ninth keeper asked me once what a waystation is for. It is for the night you do not survive without it. Everything else is bookkeeping."' },
    cache: { x: 128, y: 28, loot: { alloy: 2, crop: 2, circuit: 1 }, text: 'In the third keeper\'s fireproof floor vault, sealed against the heat that took the roof: two alloy ingots of station plate, two waxed lumenleaf rations and a circuit spool of clock wire—the provision the third keeper never once regretted not having, left for the traveler who read the tally.' },
  },
  longboat: {
    zone: 'coast', x: 204, y: 110, name: 'The Longboat',
    log: { x: 201, y: 110, name: 'Read the rowing master\'s last entry', text: 'THE LONGBOAT: the fleet\'s own longboat, sixteen oars, found hull-up on the basin\'s eastern slope, halfway between the anchorage and the dead sea. The rowing master\'s last entry is pinned under the stroke oar: "The others chose to wait for the water. We chose to go and look for it. Nine of us, sixteen oars, provisions for a week. We carried her over the dry floor for six days and the hull never once touched water. I am not sorry. A boat is for rowing, not for waiting, and the basin kept every hull that forgot it. If any of ours read this: the fleet is back west, and they will tell you the waiting was the craft. They are wrong, but they are ours. Tell them we rowed. The chart in the bow locker marks every hull we passed on the way out—anchorage, whistle, saltwright, flagship, bell. Take it. Someone should know where the fleet lies, even if the fleet does not care to know itself."' },
    cache: { x: 204, y: 115, loot: { crop: 1, alloy: 2, seed: 1 }, text: 'In the bow locker, dry behind the stroke thwart: the rowing master\'s chart of the fleet, a waxed lumenleaf ration, two alloy ingots of oarlock plate and a glowseed of the provisions garden that never got planted—the longboat\'s provision, left for the traveler who walks between waters.' },
  },
  fleetanchorage: {
    zone: 'coast', x: 150, y: 88, name: 'The Fleet Anchorage',
    log: { x: 150, y: 91, name: 'Read the anchorage berth-master\'s board', text: 'THE FLEET ANCHORAGE: the mirrorland fleet\'s night anchorage, where forty years of convoys made fast their hulls between the dusk bell and the dawn sortie. The berth-master\'s board is still chalked in the old hand: "A hull that anchors here is a hull that rests. Crews likewise. The anchorage does not ask your business, your cargo or your crew list—it asks only that you rest while you are in it, because a fleet that does not rest is a fleet that the basin keeps. Berth, eat, sleep. The mirrorland does the watching. It was always better at it than us."' },
    cache: { x: 146, y: 89, loot: { crop: 2, seed: 1, alloy: 1 }, text: 'In the berth-master\'s stores locker, stocked for crews that never came home: two waxed lumenleaf rations, a glowseed of the anchorage garden patch and an alloy ingot of mooring plate—left where the board said it would be, no lock but the resting.' },
  },
  fogwhistle: {
    zone: 'coast', x: 84, y: 84, name: 'The Fogwhistle',
    log: { x: 81, y: 84, name: 'Read the whistle-keeper\'s tuning card', text: 'THE FOGWHISTLE: the fleet\'s fog-signal tender, the smallest hull in the graveyard, her deck dominated by the great bronze whistle that called convoy positions through the mirrorland\'s white mornings. The tuning card is wired to the whistle valve: "The whistle is not blown for nothing. Three things agree before the valve opens: the drum\'s due day, because the whistle kept the convoy\'s calendar in fog; a tender\'s hands, because the valve is a machine and machines deserve machinists; and the tuning tithe of one alloy plate, because bronze sings best when it is fed. Blow it so, and the whistle cache opens. Mind the quiet after. The graveyard has been quiet a long time, and it remembers sound."' },
    cache: { x: 88, y: 86, loot: { alloy: 2, circuit: 2 }, text: 'In the whistle-keeper\'s valve chest: two alloy ingots of resonance plate and two circuit spools of signal wire, one plate richer for the tuning tithe the valve kept—the fog signal\'s provision, yielded to the machinist the three agreements admitted.' },
  },
  saltwrightbarge: {
    zone: 'coast', x: 100, y: 122, name: 'The Saltwright\'s Barge',
    log: { x: 100, y: 125, name: 'Read the saltwright\'s evaporation log', text: 'THE SALTWRIGHT\'S BARGE: the fleet\'s salt-harvest vessel, the working barge of the graveyard, decked with shallow evaporation pans and the big lens condensers that distilled the mirrorland\'s brine into the fleet\'s reagent salt. The log is the saltwright\'s own hand: "They will tell you the fleet died when the water left. Mine is the one barge that never noticed. Brine is brine: the sea was only ever the delivery mechanism, and the basin floor is still brined a foot down wherever the sun can see it. The pans evaporate on any clear day, same as they did on the water. The condensers run themselves. I have left the reagent hoppers open to any traveler the dry admits—take what the day makes, once a day, no more, because a hopper emptied twice in a day is a hopper emptied forever. The salt does not care that the sea is gone. Neither should you."' },
    cache: { x: 96, y: 123, loot: { alloy: 1, crop: 1, circuit: 1 }, text: 'In the saltwright\'s dry-locker: an alloy ingot of pan rivet-plate, a waxed lumenleaf ration and a circuit spool of condenser wire—the working barge\'s provision, no lock but the finding.' },
  },
  commodorebarge: {
    zone: 'coast', x: 120, y: 100, name: 'The Commodore\'s Barge',
    log: { x: 120, y: 103, name: 'Read the commodore\'s last chart', text: 'THE COMMODORE\'S BARGE: the flagship of the mirrorland fleet, the largest of the graveyard hulls, beached deeper than all the others—because the commodore stayed with the water longest, following it down as it withdrew, until there was no more water to follow. The last chart is nailed to the wheel post, the ink salt-pale but readable: "They think the fleet died when the sea left. Wrong twice. The fleet died when the commodore admitted it. I never once admitted it. The bell is still rigged on the bell barge southeast of here—the fleet\'s own bell, the one that called the evening convoy home across the mirrorland every dusk of forty years. It answers the old hour still, and the old hands, and the old hunger. Ring it the way the fleet did and the bell\'s own cache will open. The fleet is not dead. It is waiting for someone who knows the hour."' },
    cache: { x: 116, y: 101, loot: { crop: 2, alloy: 1, circuit: 1 }, text: 'In the commodore\'s chart chest, dry behind the wheel post: two waxed lumenleaf rations, an alloy ingot of ballast plate and a circuit spool of helm wire—the flagship\'s small provision, left for the traveler who found the deep floor.' },
  },
  mirrorbell: {
    zone: 'coast', x: 140, y: 116, name: 'The Mirrorbell',
    log: { x: 137, y: 116, name: 'Read the bellkeeper\'s ringing card', text: 'THE MIRRORBELL: the fleet\'s convoy bell, still rigged in its frame on the bell barge\'s deck, greened but sound. The ringing card is wired to the clapper chain: "The bell calls the convoy home at the evening hour, rung by a ringer\'s hands, never on an empty watch. Three things agree or the bell stays dumb: the dusk hour, as it always was; a ringer who knows rigging, because the clapper chain is rigged like a halyard and landsmen jam it; and a fed hand, because the fleet never once let a hungry hand ring the hour—carry a ration and eat after. Ring it so, and the bell cache opens. The convoy is not coming home anymore. Ring it anyway. Some things are for the ringing."' },
    cache: { x: 144, y: 118, loot: { alloy: 2, crop: 1, seed: 1 }, text: 'In the bell frame\'s copper-shod cache: two alloy ingots of bell plate, a waxed lumenleaf ration and a glowseed of the fleet\'s scattering—the convoy hour\'s provision, yielded to the ringer the three agreements admitted.' },
  },
  overlook: {
    zone: 'coast', x: 240, y: 110, name: 'Cartographer’s Overlook',
    log: { x: 240, y: 112, name: 'Read the cartographer’s final plate', text: 'CARTOGRAPHER’S OVERLOOK: the last survey post, abandoned mid-inventory. The final plate is etched with a map of the whole frontier — and a warning. “This cache does not answer the greedy. It opens for the traveler who has already read the frontier: the mirror crag, the fossil pools, the eastern halt, the dustglass mirrors. Bring their stories and the map completes itself.”' },
    cache: { x: 241, y: 114, loot: { alloy: 2, circuit: 2, seed: 1, crop: 1 }, text: 'The cartographer’s sealed survey chest opens along every etched line at once: two alloy braces, two clean coils, a waxed seed packet and a leaf ration, packed for the traveler who finished the map.' },
  },
} satisfies Record<string, Site>

export type SiteId = keyof typeof SITES

export const CACHE_LOCKS: Partial<Record<SiteId, { closed: string; hint: string }>> = {
  solarspur: {
    closed: 'The service pallet stays magnetically shut. Its latch angles toward the eastern panels; the maintenance plate says they wake with first light.',
    hint: 'Hint: the maintenance plate is the clue source; first light means morning.',
  },
  signalhive: {
    closed: 'The repeater cache keeps its violet handshake shuttered. The cracked plaque says it answers only while the settlement relay phase is correctly calibrated today.',
    hint: 'Hint: the repeater plaque is the clue source; calibrate the relay to the correct phase today, then return.',
  },
  rootvault: {
    closed: 'The buried cache will not lift while the irrigation arch is dry. The rootvault ledger points back to the old arch before it mentions the cache.',
    hint: 'Hint: read the rootvault ledger again, then care for the irrigation arch before opening the cache.',
  },
  sporeloom: {
    closed: 'The moss basket stays tightly furled. Its threads glisten only in theory; the growth chart says the seed valves open when neon rain reaches the canopy.',
    hint: 'Hint: the growth chart is the clue source; return while neon rain is falling over the Verdant Vault.',
  },
  tidewell: {
    closed: 'The receiver cache stays dark behind its prismatic shutter. The lens card says only a charged sky can write the opening pattern across the water.',
    hint: 'Hint: the lens card is the clue source; return beneath an aurora or stormglass night.',
  },
  reefpost: {
    closed: 'The dry locker looks ordinary in daylight. The tide slate says the green flashes belong to the dark southern shelf.',
    hint: 'Hint: the tide slate is the clue source; return after dark when the green flashes answer.',
  },
  heliograph: {
    closed: 'The glare shutter keeps the parts drawer dark. The mirror card says the pattern appears only when first light crosses ember dust; clear dawn and afternoon glare both fail.',
    hint: 'Hint: the mirror card is the clue source; return on a dusty Copper Expanse morning before noon.',
  },
  terminus: {
    closed: 'The platform drawer listens for the line’s hum and hears nothing. The departure slate says a settlement maglev station must power the line today—or a master station must keep its pilot signal burning.',
    hint: 'Hint: the departure slate is the clue source; ride the colony maglev line today, or raise the station to tier III.',
  },
  eastreach: {
    closed: 'The lamp keeper’s tin stays shut inside the cold lamp housing. The lamp card says it opens only at dusk, when the halt lamp is lit.',
    hint: 'Hint: the lamp card is the clue source; return at dusk, between late afternoon and full dark.',
  },
  wainwright: {
    closed: 'The strongbox stays shut on its double latch. The wainwright’s tally says it opens only for a trader running the circuit proper: a due day of the caravan count and fresh goods in the pack, glowseed and lumenleaf together.',
    hint: 'Hint: the wainwright’s tally is the clue source; carry at least one Glowseed and one Lumenleaf and return on a caravan due day—every seventh day of the count, starting the third.',
  },
  milepost: {
    closed: 'The supply grate stays latched to the brass calendar drum. The waystation roster says the caravan was due every seventh day of the count, starting the third—and the drum never stopped turning.',
    hint: 'Hint: the waystation roster is the clue source; return on a day of the count divisible by seven after the third—day 3, 10, 17, 24 and so on.',
  },
  keepermark: {
    closed: 'The vault latch stays shut beneath the signet seal. The epitaph says it reads blood, not bone: it opens only for a keeper’s kin walking beside you.',
    hint: 'Hint: the keeper’s epitaph is the clue source; the keeper’s granddaughter is one of your crew—recruit Nova and return with her line in the colony.',
  },
  switchtower: {
    closed: 'The interlock cabinet stays shut on its memory latch. The switchkeeper’s card says it believes only the drilled reading order: the terminus departure slate first, then this card.',
    hint: 'Hint: the switchkeeper’s card is the clue source; read the Maglev Terminus departure slate first, then read this card again, and return.',
  },
  shrine: {
    closed: 'The shrine coffer stays shuttered. The roadstone vow says it opens only for a traveler whose camp is kept—every caravan settler’s first promise paid in full.',
    hint: 'Hint: complete the initial request of each of the three caravan settlers—Mira, Tobin and Ila—then return.',
  },
  bargereserve: {
    closed: 'The reserve coffer stays tarred shut. The mooring stone bond says it opens only for a traveler the road already trusts—one who has laid a tithe at the siding tithehouse.',
    hint: 'Hint: pay a daily tithe at the recovered Siding Tithehouse first, then return.',
  },
  tidesap: {
    closed: 'The resin seal holds fast, amber still soft around the edges. The half-crystallized notice says three dawns must cross the water after your first reading before the sap will know you.',
    hint: 'Hint: the seal started curing when you first read this notice. Come back three days later—patience is the only key.',
  },
  sumplight: {
    closed: 'The sump locker stays pressure-sealed. The barnacled oath says it opens only when rain is on the water after dark.',
    hint: 'Hint: return on a neon-rain night on the coast—after dark, while the rain is falling.',
  },
  tollgate: {
    closed: 'The toll scale rocks and refuses. Its verdigris plate says the gate wants two alloy in the traveler’s pack—carried, exact, and forfeit to the scale.',
    hint: 'Hint: carry at least two Alloy in your pack when you open the cache; the scale will keep them as the toll.',
  },
  tithehouse: {
    closed: 'The tithe chest stays resin-sealed. The tollkeeper’s slate says it reads carried cargo, not promises: fresh glowseed and lumenleaf together, and it takes nothing.',
    hint: 'Hint: the tollkeeper’s slate is the clue source; carry at least one Glowseed and one Lumenleaf in your pack, then return.',
  },
  wrecklight: {
    closed: 'The lamp door reads the night and stays shut. Three signs: a reader of rigging, the rain-dark, the hour when no honest ship would be out.',
    hint: 'Hint: the confession names the terms; come with Jax in the crew when neon-rain falls on the strand after dark.',
  },
  prismshelf: {
    closed: 'The prism shelf drinks only darkness. It wants three offerings: the aurora overhead, a living glowseed, one alloy weight.',
    hint: 'Hint: the prism book names the terms; come when the aurora dances on the coast, carrying a glowseed and two alloy—the shelf keeps one.',
  },
  dawnlighter: {
    closed: 'The lamp head reads the morning and finds no agreement. The rota is plain: a caravan due day, neon rain on the shore, and first light—all three, or the head stays dark.',
    hint: 'Hint: the rota is the clue source; due days come every seventh day from the third, first light is the early morning, and the rain decides itself.',
  },
  glasswright: {
    closed: 'The furnace mouth reads your hands and stays dark. The batch book is plain: it opens for life and wire carried together—a living glowseed and a wound circuit spool.',
    hint: 'Hint: the batch book is the clue source; carry both a glowseed and a circuit spool when you come.',
  },
  wardsmith: {
    closed: 'The anvil reads the hour, the price and the craft, and finds the account short. The tally iron is plain: dusk, one alloy weight for the forge\'s keeping, and one wound circuit carried.',
    hint: 'Hint: the tally iron is the clue source; dusk is the hour between late afternoon and full dark—come then, with alloy to pay and wire to prove the craft.',
  },
  stormcount: {
    closed: 'The pillar reads the counts and finds them disagreeing. The tally stone is plain: a drum due day, ember-dust blowing, and one waxed ration carried.',
    hint: 'Hint: the tally stone is the clue source; due days come every seventh day from the third, and the desert\'s ember-dust decides itself.',
  },
  emberward: {
    closed: 'The stone reads the storm, the hour and the premium, and finds the claim unproven. The toll plate is plain: ember-dust blowing, dusk, and one alloy weight for the stone\'s keeping.',
    hint: 'Hint: the toll plate is the clue source; dusk is the hour between late afternoon and full dark, and the desert\'s ember-dust decides itself.',
  },
  pilgrimcache: {
    closed: 'The cache reads your hands and finds them full. The vow stone is plain: it opens for empty hands—for the traveler carrying nothing but the walking.',
    hint: 'Hint: the vow stone is the clue source; arrive carrying no alloy, no circuit, no seed and no rations at all.',
  },
  waystationnine: {
    closed: 'The floor locker stays shut, its clockwork still. The clock card is plain: the station keeps storm hours—ember-dust on the dunes, after dark.',
    hint: 'Hint: the clock card is the clue source; wait for ember-dust falling on the dunes in the night hours, then return.',
  },
  mirrormere: {
    closed: 'The lens case stays triple-sealed, the starlight lens dark. The lens card is plain: the mere reads starlight—a clear night sky on the water, no rain, no dust.',
    hint: 'Hint: the lens card is the clue source; wait for a clear night sky over the basin—no rain, no dust, no dancing lights—then return after dark.',
  },
  fogwhistle: {
    closed: 'The whistle valve stays shut, the great bronze throat silent. The tuning card is plain: the drum\'s due day, a machinist\'s hands, and one alloy of tuning tithe—three agreements or no sound.',
    hint: 'Hint: the tuning card is the clue source; come on a caravan due day with someone who knows machines, and carry alloy for the tithe.',
  },
  mirrorbell: {
    closed: 'The bell stays dumb in its frame, the clapper chain slack. The ringing card is plain: the dusk hour, a ringer\'s hands, and a fed hand—three agreements or no ringing.',
    hint: 'Hint: the ringing card is the clue source; come at dusk with someone who knows rigging, and carry a lumenleaf ration.',
  },
  overlook: {
    closed: 'The survey chest stays shut along every seam. The final plate says it opens only for the traveler who has already read the frontier: mirror crag, fossil pools, eastern halt, dustglass mirrors.',
    hint: 'Hint: the final plate is the clue source; chart the Mirrorlight Crag, Fossil Tidepools, Eastreach Halt and Dustglass Heliograph records, then return.',
  },
  tidepools: {
    closed: 'The fossil hollow is indistinguishable from a hundred other shell mirrors. The placard says only the mirror ledger on the crag remembers where the cache was sunk.',
    hint: 'Hint: the placard is the clue source; find and read the Mirrorlight Crag ledger southeast of the pools first.',
  },
  mirrorcrag: {
    closed: 'The mirror-strapped case stays dark; the mirror faces disagree and the latch pattern scatters. The ledger says the cache answers the sun only at true midday.',
    hint: 'Hint: the mirror ledger is the clue source; return between late morning and early afternoon.',
  },
  viaduct: {
    closed: 'The inspection hatch is a flush seam in the arch brickwork — invisible from the ground. The plate says only a rider on the moving line can read where it sits.',
    hint: 'Hint: the inspection plate is the clue source; ride the colony maglev line once, then return.',
  },
  bloomvault: {
    closed: 'The cipher drawer stays moss-sealed. The seed ledger says it listens for two living charges at once: a dust-paired Emberroot still growing in the nursery and a rain-paired Lumenleaf still growing in the colony bed.',
    hint: 'Hint: the seed ledger is the clue source; do not harvest either paired crop before returning here.',
  },
  caravanrest: {
    closed: 'The wheeltop shrine lamp stays dark and the offering drawer will not slide. The vesper plate is explicit: the lamp is for the count—dusk on a caravan due day, no sooner, no later.',
    hint: 'Hint: the vesper plate is the clue source; return at dusk (17:00–19:30) on a day the caravan drum counts as due.',
  },
  countinghouse: {
    closed: 'The counting house door reads the air and finds nothing: no drum-due day, no keeper of counts at your shoulder. The tally-master\'s credo is explicit about both.',
    hint: 'Hint: the credo is the clue source; return on a caravan due day with a chartkeeper in your crew—Lyra keeps counts for a living.',
  },
  pumphouse: {
    closed: 'The pump brake will not free. The roster is explicit: the brake sets hard an hour past dawn, and the flywheel is no landsman\'s machine.',
    hint: 'Hint: the roster is the clue source; come at first light (5:30–8:00) with a mechanic in your crew—Kael knows brine-crusted bearings.',
  },
  bondhouse: {
    closed: 'The bonded seal holds. A bond is two proofs: one alloy of weight, and living cargo in transit.',
    hint: 'Hint: the bond book names the terms; carry two alloy and a living glowseed—the house holds one alloy as bond.',
  },
  scalehouse: {
    closed: 'The great scale holds its beam level and shut. It wants weight carried by hands that know machines, and its due: one alloy, exact.',
    hint: 'Hint: the ledger names the terms; come with Kael in the crew and two alloy in the pack—the beam keeps one.',
  },
  stormwatch: {
    closed: 'The redoubt gate reads you and stays shut. Three proofs, or no proof at all: the drum day, the dusk turning, living seed for the wall.',
    hint: 'Hint: the rota names the terms; come on a caravan due day at dusk (17:00–19:30) with a glowseed in the pack.',
  },
  verdantwall: {
    closed: 'The gate resin reads you and stays green-dark. It wants proof the land is read and kept: the count kept, the brake freed, the lamp lit across the deep southern reach.',
    hint: 'Hint: the seal is the clue source; recover the counting house, pump house and caravaner\'s rest caches, then return.',
  },
  seedstock: {
    closed: 'The seed vault stays shut. Its resin reader is nursery logic—it knows its own: a living glowseed, carried by hands that raise living things.',
    hint: 'Hint: the tally names the terms; bring a glowseed in the pack with Nova in the crew.',
  },
  strandwarden: {
    closed: 'The stores hatch reads you and stays shut. It knows a keeper: a drum day, and a provision ration carried for the watch.',
    hint: 'Hint: the rota is the clue source; come on a caravan due day with a lumenleaf ration in the pack.',
  },
  duneanchor: {
    closed: 'The anchor stone stays shut. It reads only weather and weight: ember-dust on the wind, and one alloy of storm due.',
    hint: 'Hint: the mooring log is the clue source; come when ember-dust blows over the dunes with two alloy in the pack—the stone keeps one.',
  },
  raincatch: {
    closed: 'The catchment gates stay shut. The tower drinks only when the sky does—neon-rain on these dunes.',
    hint: 'Hint: the catchment log is the clue source; come when neon-rain falls on the dunes.',
  },
  wardenswharf: {
    closed: 'The landing crane reads you and stays still. It keeps the count: one alloy weight exact, on a drum day.',
    hint: 'Hint: the harbormaster\'s slate is the clue source; carry two alloy on a caravan due day—the crane takes one as tithe.',
  },
  eelgrasslamp: {
    closed: 'The lamp stays sealed glass. It knows its weather: rain on the eelgrass after sundown.',
    hint: 'Hint: the shellbook is the clue source; come when neon-rain falls on the strand after dark.',
  },
  tidemill: {
    closed: 'The sluice stays shut. The wheel wants the turning tide at dusk, and its due: one alloy weight, exact.',
    hint: 'Hint: the wheelbook is the clue source; come at dusk with two alloy in the pack—the wheel keeps one.',
  },
}

export const FRONTIER_CARE = {
  solarspur: {
    label: 'Reset array panels', cooldown: 3, reward: { circuit: 1 }, rewardText: '+1 circuit',
    text: 'You clear dust from the tracking teeth and reset the eastern panels before their charge can scatter.',
    commendation: 'The eastern panels now answer care with a steadier charge. The journal marks the Warden as a Sunspire steward, not an owner: someone who returns because the frontier is worth keeping alive.',
  },
  signalhive: {
    label: 'Align repeater crystals', cooldown: 3, reward: { alloy: 1 }, rewardText: '+1 alloy',
    text: 'You realign the violet repeater crystals and recover one clean bracket released by the handshake frame.',
    commendation: 'The repeater hive answers with a steadier violet handshake after repeated care. The journal marks the Warden as a Signal Hive steward: someone who keeps the old civilian network listening.',
  },
  rootvault: {
    label: 'Clear irrigation arch', cooldown: 3, reward: { crop: 1 }, rewardText: '+1 crop',
    text: 'You open the mossed irrigation arch and harvest one leaf bundle the dome releases in thanks.',
    commendation: 'The greenhouse vents a clean green breath after repeated care. The journal marks the Warden as a Rootvault steward: someone the old irrigation arches begin to expect.',
  },
  sporeloom: {
    label: 'Thin sporeloom threads', cooldown: 3, reward: { crop: 1 }, rewardText: '+1 crop',
    text: 'You thin the luminous threads without forcing the seed valves, and the terrace releases one tonic leaf bundle.',
    commendation: 'The terraces keep their glow without overgrowth because somebody knows when not to force them. The journal marks the Warden as a Sporeloom steward of the vault.',
  },
  reefpost: {
    label: 'Check mooring lines', cooldown: 3, reward: { seed: 1 }, rewardText: '+1 seed',
    text: 'You tighten the beacon chain and recover a waxed seed packet tucked above the tide line.',
    commendation: 'The mooring lights hold steady through another tide because somebody keeps checking them. The journal marks the Warden as a Reeflight steward of the coast road.',
  },
  tidewell: {
    label: 'Clean receiver lens', cooldown: 3, reward: { circuit: 1 }, rewardText: '+1 circuit',
    text: 'You clean salt from the prismatic receiver lens and recover one dry coil from the maintenance cradle.',
    commendation: 'The receiver lens stays clear enough for charged skies to write their patterns. The journal marks the Warden as a Tidewell steward of the outer coast.',
  },
} satisfies Record<string, { label: string; cooldown: number; reward: Cost; rewardText: string; text: string; commendation: string }>
export type FrontierCareSiteId = keyof typeof FRONTIER_CARE
export const frontierCareSiteIds = Object.keys(FRONTIER_CARE) as FrontierCareSiteId[]
export const siteIds = Object.keys(SITES) as SiteId[]

export function siteGround(x: number, y: number) {
  return siteIds.find(id => {
    const p = SITES[id]
    return Math.abs(x - p.x) <= 6 && y >= p.y - 4 && y <= p.y + 4
  })
}

export function siteBlocked(x: number, y: number) {
  return siteIds.some(id => {
    const p = SITES[id]
    const dx = Math.abs(x - p.x)
    return (y === p.y && dx <= 2) || (y === p.y - 1 && dx <= 1)
  })
}
