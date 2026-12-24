import type { DecorationId, Inventory } from './colony'
import type { ArkProjectId } from './story'

export const CARAVAN_SETTLERS = {
  mira: {
    name: 'Mira Sen', role: 'Caravan quartermaster', color: '#f2a66d', x: 37, y: 32, work: { x: 41, y: 30 },
    request: { item: 'alloy' as const, amount: 1, label: 'one Alloy strip for the wagon brakes', complete: 'The brake shoes bite cleanly for the first time since the cold car. Mira presses a caravan token into your hand and immediately pretends it was nothing.' },
    supply: [
      { item: 'crop' as const, amount: 1, label: 'one Lumenleaf for caravan stew', complete: 'Mira folds the leaf into the caravan stew pot. By dusk the whole camp smells faintly of rain-warmed citrus.' },
      { item: 'circuit' as const, amount: 1, label: 'one Circuit for the ledger lamps', complete: 'The ledger lamps stop flickering over Mira’s inventory lists. She nods once, which is high praise.' },
    ],
    decorationReaction: { id: 'waylights' as DecorationId, text: 'The waylights make the square feel like a caravan rest stop that finally decided to stay.' },
    arkReaction: { id: 'fabricator' as ArkProjectId, text: 'Hearing that fabricator punch clean traces again sounds like a caravan forge learning a steadier rhythm.' },
    railReaction: { id: 'powered' as const, text: 'A working rail means a timetable, and a timetable means the frontier is becoming a route. I never thought I would price freight by the minute out here.' },
    arcBeat: 'Mira closes the ledger and almost smiles: three deliveries in, the camp runs like a caravan that chose to stop. “Quartermasters do not say thank you. I am writing it in the ledger instead—you are in the permanent column now.”',
    arcBeat2: 'Mira turns to a fresh ledger page and writes the colony\'s name at the top in the quartermaster\'s shorthand—the one caravans use for places that supply other places. “Six deliveries. You are not a camp with a ledger anymore. You are a ledger with a future.”',
    arcBeat3: 'Mira closes the ledger\'s first volume and presses the colony\'s seal into the back cover—the mark quartermasters give only to places other caravans write letters to. "Nine deliveries. The camp is finished becoming a camp. It is a settlement now—the kind that outlives its founders. The ledger will need a second volume, and I have already bought the paper."',

    stormReaction: 'A stone that keeps one alloy of storm due and returns it threefold a hundred years later—do you understand what that means? The desert ran a credit ledger with no paper, no clerk and no defaults. I have never been so jealous of a rock.',
    bargeReaction: 'A barge is a wagon that trusts the road completely. They beached her upright when the water left, cargo sealed, helm posted—like a teamster parking for a long night. Nobody looted her in a hundred years. The basin crews understood what my grandmother understood: you do not steal from a vehicle that did its job.',
    whistleReaction: 'Position called hull to hull, every hull counted by sound, never once wrong in forty years—that is not a fog signal, that is an inventory system with a voice. I have kept ledgers in whiteout mornings where you cannot see your own hand. What I would have given for that whistle. The fleet never lost a barge to the fog. Not one.',
    commodoreReaction: 'She never wrote the word end. I have closed a thousand ledgers and the closing line is always the hardest honest thing in the book—and she simply refused it, kept drawing the next sounding instead. I used to think that was cowardice. Now I think the commodore understood something about deep water that accountants never will.',
    burnedReaction: 'I keep ledgers because I believe everything should be counted. The third keeper counted forty-one souls and then stopped counting anything at all, and she was right, and it terrifies me. Some nights the honest answer is not a number. I am still learning how to write that down.',
    stationReaction: 'Nine waystations dug and stocked across the burning interior, and only the ninth kept its stores unopened for a century—because its keeper wrote down the rule and then obeyed it. That is the entire secret of every ledger I have ever kept. The storm-hours station is the best supplier the frontier ever had: it never once sold anything.',
    furnaceReaction: 'A furnace that pays two spools of wire for weight and life, once a day, never more—that is not a machine, that is a supplier with honest hours. I have been writing it into the ledger as a standing account. The frontier finally has a second income.',
    wardReaction: 'A toll stone that never once paid a claim because its customers stopped needing one—I have run ledgers for thirty years and I have never seen a cleaner business. The premium was tuition, the payout was weather sense, and the profit was everybody alive. I put it in the books as the best insurance the frontier ever sold.',


    eastReaction: 'A lightkeeper who never once let the light go out, on a shore with nobody left to see it. That is not duty, that is love of the work itself. The caravan had keepers like that—they are why anything of ours survives at all.',
    strandReaction: 'A buoy beached forty years and nobody looted it. That is not a frontier virtue, that is a frontier ledger—someone was keeping count the whole time. I checked our manifests twice after you told me.',
    rain: 'The rain makes every rivet glow. For once, the wagons sound like roofs instead of drums.',
    aurora: 'The aurora turns the whole caravan green. Even the spare rope looks ceremonial tonight.',
    dust: 'The dust gets into every ledger line. I count the crates twice and the sky once.',
    stormglass: 'The stormglass turns every crate edge into a ledger of light. I am counting twice and admiring once.',
    dialogue: [
      'We saw your beacon before we saw the buildings. That is the correct order on this frontier.',
      'Forty-seven beds, and not one of us asked for a palace. A dry corner is enough.',
      'The child with the blanket slept through the maglev stopping. I do not know how. I am grateful.',
      'The coast people measure distance in tides. I am learning to count that way too.',
      'The Ark asked if we needed transport elsewhere. Mira Sen, passenger zero, respectfully declined.',
    ],
  },
  tobin: {
    name: 'Tobin Vale', role: 'Wheelwright', color: '#c98768', x: 35, y: 34, work: { x: 40, y: 29 },
    request: { item: 'circuit' as const, amount: 1, label: 'one Circuit for the cold-box charger', complete: 'The cold-box hums without its usual cough. Tobin grins like the wagon itself just thanked him.' },
    supply: [
      { item: 'alloy' as const, amount: 1, label: 'one Alloy strip for spare wheel rims', complete: 'Tobin bends the alloy around a spare rim and listens to the wheel ring true before hanging it beneath the wagon.' },
      { item: 'emberRoot' as const, amount: 1, label: 'one Emberroot for a wheelwright’s meal', complete: 'Tobin shares the Emberroot with the night repair crew. Even the axle jacks seem less bitter afterward.' },
    ],
    decorationReaction: { id: 'memoryBench' as DecorationId, text: 'That bench is good joinery. Sitting down long enough to remember somebody is its own kind of repair.' },
    arkReaction: { id: 'hydroponics' as ArkProjectId, text: 'Those green racks mean soup that did not come out of a ration tin. That is civilization, Warden.' },
    railReaction: { id: 'ride' as const, text: 'I rode wagons that rattled my teeth loose for thirty years. That capsule does not even rock. I almost miss the rocking wagon. Almost.' },
    arcBeat: 'Tobin holds up three fingers, grease and all: that many deliveries means you are crew now, not custom. He hangs a spare rim with your name chalked on it—wheelwright\'s highest honor, he insists, wiping his hands like it was nothing.',
    arcBeat2: 'Tobin unhooks the oldest rim in his collection—the one from the wheel that survived the cold car—and re-hangs it over your colony gate. “Six deliveries. That rim carried everyone I ever lost and everyone I ever found. Now it carries this place.”',
    arcBeat3: 'Tobin chalks the wheelwright\'s sign—the circle with the road through it—on the colony\'s gatepost, the sign that means a wheel can be re-rimmed here by right, no questions, no coin. "Nine deliveries. Only three posts on the whole rim road carry that sign. Yours is the fourth, and I checked the post twice. It will outlast me. That is the whole point."',

    longboatReaction: 'They carried a boat overland for six days looking for water to put it in. People will laugh at that for a hundred years, and every one of them will be wrong. A vehicle is a promise that the journey matters more than the cargo. My grandmother pulled a wagon off a broken wheel for eleven days once, same reason. The longboat crew are the only sailors I have ever truly understood.',
    bellReaction: 'Every caravan I ever ran had a bell on the lead wagon, and the rule was the same as theirs: the ringer eats first. You think it is superstition until the first night a hungry hand misses the fork in the dark and you lose two wagons to the wrong ravine. The fleet fed their ringers because ringing is steering. Forty years of convoys came home on that.',
    wreckReaction: 'A false light on the rocks—I knew crews that lost everything to wreckers in the bad years, and I know what it means that the tower never opened for them. Some doors are the only honest witnesses left. You did right opening it, and the sea knows it.',
    dawnReaction: 'A lamp that would not light for the lazy, the early, or the dry—my mother ran a wagon by the same rule, and she outlived every crew that cut corners. Some machines are just patience with a wick. You did right waiting for it.',
    anvilReaction: 'An anvil that rings only for the hour, the price and the family—I have set a thousand wheel nails and I tell you the metal knows. My rims never once came loose on the rim road, and it was because I learned to wait for the right hour before I ever learned to strike. That smith and I would have gotten along.',
    pilgrimReaction: 'My grandmother walked the rim road before there were wheels on it—carried her own rims on her own back, if you can believe it. She used to say the wagon is just the road\'s way of letting you rest while you walk. A cache that opens for empty hands? That is the whole walking years in one vow. She would have cried, and then pretended she did not.',



    millReaction: 'A tide mill that ground for every crew but its own. I know that kind of keeping. You do not do it for thanks—you do it so that the shore stays a shore. I re-rimmed wheels for crews like that miller my whole life.',
    eastReaction: 'Six wagons of seedstock frozen mid-march, a hundred years, and the vault still knew its own. I have re-rimmed wheels older than that convoy. You can tell a crew by what their wagons refuse to forget.',
    strandReaction: 'Evaporation pans, all that work to harvest a retreating sea. I know crews like that. They would have re-rimmed the tide itself if they had the spokes.',
    rain: 'Rain in the wheel grease, light in the seams. Ugly weather, beautiful color.',
    aurora: 'Aurora nights make me want to grease every axle twice. Nobody knows why. I stopped asking.',
    dust: 'Dust is dry enough for the axles and mean enough for everything else.',
    stormglass: 'Stormglass makes the wheels look half lightning. Pretty, yes. I am still chocking every axle twice.',
    dialogue: [
      'A wagon wheel is just a circle that agreed to carry everybody.',
      'Your engineer Kael welds like he is apologizing to the metal. Good hands.',
      'I keep one spoke from every wheel that survived the cold car. It is becoming a heavy collection.',
      'The shore riggers promised me a winch that does not scream. I will believe it when I hear nothing.',
      'I am taking the old caravan harness apart tomorrow. We are done being a moving target.',
    ],
  },
  ila: {
    name: 'Ila Ren', role: 'Blanket keeper', color: '#a9d984', x: 39, y: 34, work: { x: 48, y: 33 },
    request: { item: 'crop' as const, amount: 1, label: 'one Lumenleaf for the seed pocket', complete: 'Ila folds the leaf into the blanket pocket. The green threads brighten, then settle like they recognize home.' },
    supply: [
      { item: 'seed' as const, amount: 1, label: 'one Glowseed for the blanket pocket seedlings', complete: 'Ila tucks the Glowseed into the blanket pocket. A green thread brightens like a tiny lamp being lit.' },
      { item: 'crop' as const, amount: 1, label: 'one Lumenleaf for restorative tea', complete: 'Ila brews the Lumenleaf into restorative tea and leaves a covered cup beside the colony lantern.' },
    ],
    decorationReaction: { id: 'memorialPlanter' as DecorationId, text: 'The flowers opened toward the blanket this morning. I am choosing to believe that means they know.' },
    arkReaction: { id: 'medbay' as ArkProjectId, text: 'The medbay lights are clean now. If the blanket has taught me anything, it is that clean light helps people remember gently.' },
    railReaction: { id: 'eastreach' as const, text: 'The last lamp before the green wall still burning after all these years—someone should write down what the east line was carrying, before the dunes finish forgetting.' },
    arcBeat: 'Ila ties a third green thread into the blanket\'s edge—one for each delivery. “The blanket keeps count better than I do,” she says. “Three threads means you are part of where it goes now.”',
    arcBeat2: 'Ila ties the sixth green thread and the blanket\'s edge closes into a full circle for the first time in her keeping. “The count is complete,” she whispers. “Wherever it goes next, it goes there with you in it.”',
    arcBeat3: 'Ila ties the ninth green thread and starts the blanket\'s second row—a new color, the deep blue she has carried unopened since the caravan\'s first winter. "The first row was the counting," she says. "The second row is the telling. Nine threads means the blanket has stopped recording what happened and started saying what it meant. You are in both rows now."',

    watchReaction: 'Three proofs every dusk, for a hundred years, so the wall never went a season untended. The blanket knows that kind of keeping—it is how the cold car survivors carried their seedstock through the long night. Some things are only kept by never once not keeping them.',
    eastReaction: 'A wall that asks whether the land behind you is read and kept before it opens. The blanket prickled green the whole way east—it has never once done that for a locked door before.',
    anchorageReaction: 'A place that asks nothing of you but that you rest—my grandmother would have called it the only honest building ever raised. The blanket was stitched by resting hands, every row of it. Tired hands drop stitches, and dropped stitches are how cold gets in. That berth-master understood what keepers understand: watchfulness is a debt you pay forward, and rest is how you pay it.',
    saltReaction: 'In the blanket stitch-count of the cold car, the rows that held longest were the ones worked by hands that never looked up. My grandmother said grief is a horizon and craft is a floor—one you watch, the other you stand on. That saltwright stood on her floor for forty years after the horizon left. I know exactly which rows of this blanket are hers now.',
    counterReaction: 'A pillar that counts only storms somebody stood inside—the blanket has never once recorded weather it did not feel, and I have never once trusted a number that cost nobody anything. The desert keeps honest books. That is rarer than rain.',

    strandReaction: 'The mirror keeper waited for a sky that only dances sometimes. The blanket understands that kind of patience—it hums greenest on the same nights.',
    rain: 'The blanket hates the rain, but the green threads drink it. I am told that is a metaphor.',
    aurora: 'The blanket loves the aurora. It hums so softly I have to hold my breath to hear it.',
    dust: 'The blanket goes quiet in the dust, like it is listening for feet on the road.',
    stormglass: 'The blanket answers the stormglass in tiny green sparks. I do not know what it remembers, but it is not afraid.',
    dialogue: [
      'The blanket is not really mine. I am just the one who remembers where it goes.',
      'Nova says the green threads are alive. I told the blanket not to get a big head about it.',
      'I counted the names twice. Once for the Vault and once because the first time made me cry.',
      'The tide beacon sounds like somebody breathing underwater. I like it anyway.',
      'I put the blanket in the Ark sunlight. It looked less old there. Not new. Just less tired.',
    ],
  },
} as const

export const CAMPFIRE_STORIES = [
  'Mira tells how the cold-car lantern went out twice and still reached the flats because nobody would let the last wick stay dark.',
  'Tobin tells how a cracked wheel rim carried forty-seven people through the salt wind after every spare bolt had already been spent.',
  'Ila tells how the blanket first answered the Vault names, one green thread at a time, until the road itself seemed to remember them.',
  'A courier from the ridge once swore the Ember Flats road hums at midnight—not with static, but with the footsteps of everyone who walked west before the lamps were strung.',
  'Mira remembers an old trade rule from the basin: you never price the first kettle of tea after a dust storm, and you never turn away a traveler holding a cracked compass.',
  'Tobin describes the first time he saw the Ark doors lit from the inside again. “Not like a ship waking up,” he says. “More like a town remembering where it left the porch key.”',
  'Ila keeps a small scrap of blue thread beside the fire ring. She says it belongs to the first child born after the Ark woke—someone who will only ever know the lights as home.',
  'Kael chalks a tiny crescent beside the hearthstone and says every colony has two maps: the one on paper for distances, and the one around the fire for reasons to stay.',
] as const

export type SettlerId = keyof typeof CARAVAN_SETTLERS
export const caravanOrder: SettlerId[] = ['mira', 'tobin', 'ila']
export type CaravanRequestStatus = 'accepted' | 'done'
export type CaravanSupplyState = { count: number; readyDay: number; accepted: boolean }
export type CaravanState = {
  arrived: boolean
  requests: Partial<Record<SettlerId, CaravanRequestStatus>>
  supplies: Partial<Record<SettlerId, CaravanSupplyState>>
}
export type CaravanSupplyOffer = { item: keyof Inventory; amount: number; label: string; complete: string }
