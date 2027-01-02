# Doomsday: Act Two design

Jan 1, 2027 · Joe Morrissey

The live, editable copy of this doc: [Doomsday: Act Two design](https://claude.ai/artifact/JKTAGicoiKXuCTCxL7Ez53). This file is a snapshot of it, kept with the code.

## Summary and status

Act Two is what happens after day 150 if your people are still alive. The bunker stops being where they hide and becomes the heart of a town that grows up around the hatch. It is a design only: parked until players start asking “what happens after 150?”. The one piece that is built is a teaser: the final report ends with an “Act Two: coming soon” card.

**The pitch in one line:** in Act One you kept your family alive; in Act Two you keep a town alive, fairly, and decide what it becomes once the world comes back.

**Two ways in:**

- **The reward path.** You thrived: self-sufficient, healthy, in good spirits. You become the Haven, then FEMA and the Red Cross’s partner, then a town the returning world has to deal with.
- **The dark mirror.** You survived but only just. A group of “saviors” arrives with everything you lack, and the price is the truth about what happened.

**How to pick this back up:**

1. Read *The arc* and *How you get into Act Two* for the shape.
2. Read *Decisions made and open questions*: settled choices are marked, open ones need Joe’s call.
3. Start at milestone 1 in *Build plan and milestones*. Every system in it names the Act One file it grows out of.

The game as built when this doc was written is v0.85.0, live at [gamedesignerjoe.github.io/doomsday](https://gamedesignerjoe.github.io/doomsday/). The code is in the `doomsday/` folder of the GameDesignerJoe.github.io repo.

## Where Act One ends today

Act One is a 150-day run (`DAYS` in `js/data.js`). It ends when the family surfaces, when everyone dies, or at day 150. Act Two hangs off that moment.

**How a run ends now.** The sim (`js/sim.js`) sets `sim.surf` to the day they came up and `sim.flags.upWhy` to why:

- `chose`: the player opened the hatch.
- `fema`: everyone left on the FEMA truck.
- `air`, `fuel`, `water`, `food`: something ran out and forced them up.
- No reason and day 150: they simply reached the end.

The final report (`finish()` and the report cards in `js/ui.js`) then shows who lived, what hurt them, and the “Now what?” letter.

**The “Now what?” letter already reads the things Act Two is built on.** `epilogue()` in `js/ui.js` is a Mad Libs generator that decides, from the run:

- **Thriving:** food covered (grow rooms keep up with eating, or a big stockpile), water covered (a well, or plenty stored), power covered (solar, biodiesel, or lots of diesel), average mood 50 or higher, and not forced out.
- **Owns the land:** kept at least one house, or only borrowed against it.
- Thriving and owns the land: the village ending (buy back the houses, hatch open). Thriving without the land: the eviction ending (the government takes it back). Otherwise the usual scraping-by ending.

Act Two takes those same two tests as its entry conditions.

**Act One systems Act Two reuses:**

| System | Where it lives | What Act Two uses it for |
| --- | --- | --- |
| Street scenes by radiation tier | `js/draw.js` (`AMB_T`, `drawAmb`) | New “normal world” traffic: U-Hauls, machinery, For Sale signs, ordinary people |
| Parked aid trucks | `js/draw.js` (`TSTOP`, `drawTStop`) | FEMA and Red Cross coming to ask for help |
| Help flow | `js/aid.js` | Template for town jobs: pick how, someone walks out, it plays out, a summary card |
| Questions and cards | `askText`, `choose`, `setHold` in `js/ui.js` | Disputes, planning, who gets in, the gate |
| Voices when followed | `js/voices.js` | Each character’s wants, growing older, Ruth’s last months |
| Rooms and upgrades | `ROOMS`, `opts()` in `js/data.js`; build mode in `js/state.js` | The shape for surface buildings and their upgrade paths |
| Workshop build points | `pts` in `js/sim.js` | Materials for surface projects |
| Day and night sky | `paintSky`, `dayAmt` in `js/draw.js` | Seasons and long time jumps |
| Resource breakdown panels | `resInfo` in `js/state.js` | Town-wide food, water, power, medicine |
| Bed rest, tying up, snapping | `js/sim.js`, `js/draw.js` | Town discipline and fairness cases |
| Ending letter | `epilogue()` in `js/ui.js` | Act Two endings, same Mad Libs approach |

## The arc

Act Two has one entry check and two very different roads: the Haven for runs that thrived, the Saviors for runs that scraped by.

![Thriving earns the Haven; scraping by earns the Saviors](act-two-arc.png)

Read down each column. The reward road runs through four stages, each ending on a milestone rather than a date. The dark road is shorter and is about one thing: whether the truth survives.

**Design pillars for everything in Act Two:**

1. **Keep a town alive, fairly.** Every choice sits between your own people and everyone else.
2. **The hole becomes where you’re from.** The bunker matters less and less as a place and more as a story.
3. **Characters drive departures.** People leave because of what they want, and that’s a beat, not a penalty.
4. **The world heals slowly and visibly.** The street shows it first: ash, then tents, then traffic, then For Sale signs.
5. **Reuse Act One’s machinery.** Street scenes, cards, voices, build upgrades and the ending letter all carry over.

## How you get into Act Two

Act Two is a reward for surviving; how well you survived decides which Act Two you get. A run that ends with everyone dead or doomed gets no Act Two.

**The check happens at the end of Act One** (day 150, or the day you choose to come up once it is safe). It uses the same tests as the ending letter:

| Result at the end of Act One | Path into Act Two | Starting position |
| --- | --- | --- |
| Thriving and owns the land | The reward path | Strong Haven. Your lot, your houses back, a head start on trust |
| Thriving, doesn’t own the land | The reward path | The Haven begins as squatters. An early event is the land question (buy it back, get it granted, or fight for it) |
| Alive but not thriving (hungry, sick, out of power, low mood) | The dark mirror | The saviors arrive within days and offer everything |
| Forced up (air, fuel, water or food ran out) or left on the FEMA truck | The dark mirror, or no Act Two (open question) | Weakest start |
| Everyone dead or doomed | No Act Two | The report and letter only |

**Time changes scale.** Act One counts days; Act Two counts weeks. Proposed: one play-day is one week, and the seasons turn visibly (the painted skies, snow in winter, green in spring). Act Two runs roughly two to three in-game years. That is how Sam learns to walk, the kids grow up and Ruth dies without it taking 900 days of play.

**What carries over from Act One:**

- Everyone alive, with their dose, health, mood and any secret you heard.
- The bunker as built, with its rooms still working (and still breaking).
- Stock: food, water, medicine, spare parts, building supplies.
- Reputation from the run: people you helped from the hatch, people you turned away, the looters, the Colonel.
- Guests who joined (Jojo, Lily, the recruit, Thorne if he’s still around).
- Anyone who left on a truck is waiting at Lincoln High and can come back as a story beat.

**The teaser (built now):** after the final report and the letter, a card reads “Act Two: coming soon”, with a line that hints at what the run earned (“Your people could have stayed forever. What happens next is coming soon.”). It promises the second act without committing to its details.

## Stage 1: The Haven

You are the healthiest place for miles, so people come, and without anyone voting on it, you are in charge. The Haven lasts roughly the first in-game year. Its job is to turn the player from “keep my family alive” into “keep a town alive, fairly”.

**How the town grows on the surface.** Newcomers arrive a few at a time. Each step is visible above ground:

1. Camping: tents and fires along the street, like the campers scene in Act One.
2. Staying: they ask to stay for good. You say yes, no, or “yes, if you work”.
3. Lean-tos and shacks: scrap shelters against fences and cars.
4. Houses: families move into the empty houses on the block and bolt homemade additions onto them (a tarp room, a second storey of pallets, a chimney made of pipe).

**The core loop (one play-day = one week):**

1. Newcomers arrive or ask.
2. A problem or request comes up (a dispute, a shortage, a planting choice, a job for someone).
3. You decide. Your people do the work, the same way a supply run or a repair works now.
4. The week plays out: the town grows, food and water move, trust shifts.

**Town-wide resources.** The bunker’s stocks become the town’s, with a few more:

| Resource | Comes from | Goes to |
| --- | --- | --- |
| Food | Grow rooms, the field, the garden, gifts, trade | Every mouth in town |
| Water | The well, the pump house | Every mouth, plus crops |
| Power | Solar, biodiesel, diesel, later the grid | Lights, pumps, grow lights, the clinic |
| Medicine | Stock, runs, Red Cross supply drops | The clinic |
| Materials | The workshop, scavenging, demolition | Building and repairs |
| People | Newcomers, children growing up | Crews for every job |

**Two trust scores.** Proposed: each runs from 0 to 100, and most decisions move one up and the other down.

- **Town trust:** do the newcomers believe you’re fair? High trust brings volunteers and fewer disputes. Low trust brings theft, a rival leader, and eventually a split.
- **Family trust:** do your own people believe you still put them first? High trust keeps them happy and staying. Low trust is how characters decide to leave.

The tension in one example: medicine for a feverish newcomer child, or kept back for Ruth. Giving it raises town trust and lowers family trust; keeping it does the opposite.

**Decisions the Haven asks for:**

- **Who gets in:** a sick family, a man with a gun, a group of twenty from the river camps, the family that turned you away in Act One.
- **Disputes:** two families want the same house; someone steals from the common garden; a newcomer wants the job one of yours already does.
- **Planning:** what to plant this season (food now, seed stock, oilseed for fuel).
- **Rules:** rationing, work shifts, curfew, what happens to a thief.
- **Making things for others:** water filters, spare parts, a second well.

**Your people become roles.** The jobs in the ending letter become live assignments:

- Linda or Tasha runs the clinic.
- Frank, Ray or Marcus fixes pumps and generators for the town.
- Rosa or Gio feeds everyone.
- Dale runs the field.
- Gus or Reyes keeps order.
- Ruth or Ms. Patel teaches.
- Ana leads salvage runs.

Anyone on a town job isn’t home, so every job is a trade-off against your own place.

**What ends the Haven and starts Stage 2:** the town reaches a set size (proposed: 40 people), or the first FEMA and Red Cross truck comes to talk, whichever is first.

## Stage 2: Partners, key buildings and upgrade paths

FEMA and the Red Cross are stretched thin and run by volunteers, so they come to you for help bringing the neighbourhood back. You become their hub. This stage is where the map opens up above ground and you rebuild it building by building, Stardew Valley style.

**FEMA and the Red Cross as partners.** They have people, maps and a radio net, but no food, no power and nobody who knows how to keep a place running. Their requests arrive as parked trucks (the `TSTOP` truck from Act One) with a volunteer who asks:

- “The school could be a shelter if it had power.”
- “The well on Maple is contaminated. Can you filter it?”
- “Forty people are coming from the river camps. Can you feed them for a week?”
- “We need a clinic that isn’t a tent.”

Taking a request builds the town and raises town trust. Sometimes they pay back in supply drops: medicine, seeds, a generator, volunteers for your crews. Turning requests down is allowed, but they stop coming, and in Stage 3 FEMA doesn’t speak up for you.

**The map grows.** Act One’s map is your lot and the street. In Act Two the neighbourhood opens around it: the houses on the block first, then a second street with the public buildings. Each building starts as a gray wreck. Fixing one lights its windows at night, greens its yard, or puts a fire pit in front of it. Late in the act you can zoom out and see a lit-up town with your hatch in the middle.

**Controlled building, not free placement.** The player doesn’t place walls or shop for toilet paper. They choose a building and its next upgrade; their people do the work over some weeks using materials and crew time. Each building has a short upgrade path, like the bunker’s rooms but on a town scale:

| Building | Tier 1 | Tier 2 | Tier 3 | Tier 4 | Natural lead |
| --- | --- | --- | --- | --- | --- |
| Community center (the anchor) | Cleared and roofed: a meeting place | Kitchen and storeroom: town meals | Bundles room: the town’s project board | Hall: markets, dances, the memorial wall | Everyone |
| Pump house | Hand pump | Filtered | Powered pump | Water for the whole block | Frank, Marcus |
| Clinic | Cot and a first-aid box | Exam room | Stocked clinic (Red Cross drops) | Small hospital with power | Linda, Tasha |
| School | Shelter for newcomers | Classroom (Ms. Patel, Ruth) | School for every kid in town | School plus library (Leo’s project) | Ms. Patel, Ruth |
| The field | Cleared | Vegetables | Grain and oilseed | Orchard and animals | Dale |
| Community garden (the park) | Beds in the rubble | Greens for the town | Seed bank | Garden market stall | Dale, Rosa |
| Power | Solar panels on one roof | Church roof solar | Battery shed | Powers every building on the block | Marcus |
| Market | Swap tables | Stalls | Weekly farmers’ market | Traders from other towns | Dave |
| Church hall | Cleared | Shelter overflow | Chapel and meeting room | Where the outside churches come to talk | Ruth |
| The block’s houses | Squatted, patched with tarps | Reclaimed, one family each | Additions and gardens | Proper homes | Ray |
| Fence and gate | Scrap fence | Lookout and gate | Lit gate with a bell | The gate policy (Stage 3) | Gus, Reyes |
| The hill | A place to bury people | Graves with markers | Memorial | Where the town gathers each year | Ruth’s grave is the first |

**The community center works like Stardew’s bundle board.** It holds a set of town projects, each asking for a mix of things: for example, “A winter’s warmth: 20 firewood, 6 blankets, a working stove”. Finishing a bundle unlocks something for the whole town: a new building tier, a festival, a trade route. Completing the board is the Stage 2 milestone that moves the story on.

**What ends Stage 2:** the community center board is finished, or enough buildings are running (proposed: six at Tier 2 or above). Either way the outside world takes notice.

## Stage 3: The world comes back

The wider world recovers slowly, and when it arrives it finds a town that runs itself. That is the conflict of Stage 3: the returning world wants a say in a place your people built.

**It comes back in waves, seen first on the street:**

1. **Traffic:** ordinary cars drive by, then U-Haul trucks, people walking normally.
2. **Rebuilding:** construction machinery, power company trucks, For Sale signs going up on the next block.
3. **Institutions:** the government, churches, news crews, developers, and fame: a recipe book, a book deal, interviews.

The first two waves are new street scenes in a “normal” tier after “safe” (`AMB_T` in `js/draw.js`), so they are cheap to add. The third wave is a run of events.

**The gate: the one dial for every outside event.** When the outside world knocks, the core choice is how open the town is. Proposed as three settings the player moves over time:

- **Open:** anyone can visit, trade, join. More people, more fame, more pressure on the town’s identity.
- **Guarded:** visitors by arrangement. Balanced, but every group that’s refused remembers it.
- **Closed:** no one in without a vote. The town grows closer and stranger. The government’s patience runs out faster.

**The events of this stage** (details in the event catalog):

- The government asks to talk: a county official, then a federal one. Letting them in eases pressure but costs some independence; refusing risks soldiers.
- Churches want the town to join them. Rumours that the town is “one big love community” anger them.
- Protesters show up, for or against the town, sometimes both.
- Hippies and drifters want to move in because they’ve heard it’s a paradise.
- A news crew wants to interview the leader. There isn’t one; they get a handful of the older people arguing.
- Someone wants to make a “shelter recipe” book. The town becomes minor celebrities.
- Developers want the land your people fixed up.
- The town declares itself something: a community, a co-op, a nation, a cult (depends on gate policy and choices).
- Campfire nights where people sing songs about the time they lived underground.

**Meanwhile the bunker quietly breaks down.** It still needs upkeep, but less, because people live above ground now. It becomes a shelter for storms, a storeroom, a museum for visitors, or a sacred place, depending on choices.

**What ends Stage 3:** a decisive event forces the town’s answer: the government’s final offer, a standoff at the gate, or the town voting on what it is. That answer picks the ending.

## The dark mirror: the Saviors

If you survived but didn’t thrive, a group arrives that gives you everything you lack, and the price is the truth. This path makes the struggling run mean something of its own instead of being a worse version of winning. Working name for the group: **the Saviors** (they’ll have a proper name of their own, like “the Restoration”).

**Tone reference.** Joe pointed to the ending of the TV show *Jericho*: the new authority rewrites what happened and takes power on the back of the rewrite. As remembered (not checked): the show ends with the group behind the new government tied to the attacks themselves. Check the details before leaning on them.

**How it unfolds:**

1. **Rescue.** Within days of coming up, trucks arrive: food, fuel, a generator, warm clothes, a doctor. Everything is real and everyone gets better. Mood soars.
2. **Belonging.** They give your people jobs, armbands, a place in the new order. The town grows faster than on the reward path, because they bring people.
3. **The story changes.** The radio (the rec room radio and TV from Act One) starts telling a new version: the bombs were a particular group’s fault, a group that didn’t do it. A leader’s name appears as the hero who saved everyone. He didn’t.
4. **Memories don’t match.** Your people remember things differently: what the radio said on day 1, who really helped, what the looters were. The voice lines are where this shows. Following someone reveals what they know and what they’re afraid to say.
5. **The cost of saying so.** Someone repeats the true version in public and is taken away for “re-education”, or loses their ration, or just stops being invited. You choose each time: stay quiet, keep a private record, or speak up.

**The record.** The central mechanic of this path is a hidden record of what really happened: radio transcripts, a journal, Leo’s book about everyone (his secret in `js/voices.js`), a photo from day 1. Keeping it is risky; losing it means the official version wins. Proposed: it is stored somewhere in the bunker, and where you hide it matters.

**Choices along the way:**

- Accept the armbands, or quietly refuse.
- Turn in the neighbour who says the bombs weren’t the enemy’s doing, or hide them.
- Let the Saviors read your people’s letters, or keep a second radio.
- Share the record with FEMA or the Red Cross (if they still exist independently), or keep it buried.

**Where it ends** (see *Endings*): the official history wins and your town believes it; your people live comfortably and know the truth in private; the record gets out; or the town breaks away from the Saviors and has to survive without their trucks.

## Characters: wants, growing up, Ruth

In Act Two each person wants something, and their wants decide who stays and who leaves. A departure is a story beat, not a lost resource. You learn someone’s want mostly by following them (the voices system), and their Act One secret can come back as part of it.

**Each character’s want and where it pulls them:**

| Character | What they want | Pulls them to | Act Two beat |
| --- | --- | --- | --- |
| Gus | To call his brother; to be useful | Stay, then maybe go | Finds his brother’s diner. Stays to guard the gate if trust is high |
| Dave | To build Rosa a real kitchen | Stay | Runs the market; his “boat money” secret can surface |
| Rosa | To open the restaurant they dreamed of | Stay (or go to the city) | The town kitchen becomes her restaurant |
| Frank | To see Maya graduate | Stay | His heart: the skipped cardiologist secret becomes a health scare |
| Linda | To see a hospital with the lights on | Stay | Builds the clinic; the morphine in her bag matters once |
| Maya | A birthday party; her friend Priya | Stay | Grows up; a teenage arc in year two |
| Ruth | One more spring; the children grown up in the sun | Stays | Dies peacefully in Act Two (below) |
| Leo | To be a writer about all this | Stay, later go | His book about everyone; on the dark path it becomes the record |
| Ana | To see the ocean | Go | The classic leaver: leaves with the town’s blessing or runs off |
| Sam | (a baby) | Stays | Learns to walk, becomes a toddler (below) |
| Jojo | A family, though he won’t say it | Stay | His real name comes out; he chooses the town as family |
| Lily | That her cat Pepper is okay | Stay | Finds Pepper (or a cat she decides is Pepper) |
| Thorne | To call his daughter and apologise | Go | Leaves on the first helicopter, or stays and earns a place |
| Ray | That his wife and daughter got out | Go, searching | A search arc with FEMA’s lists |
| Marcus | To see the city lit up | Stay | Powers the block; hides his lost licence |
| Tasha | Her son, who was at his dad’s | Go, searching | Found or not found: her biggest choice |
| Gio | To cook for a crowd again | Stay | The farmers’ market food stall |
| Ms. Patel | To ring a school bell again | Stay | Runs the school |
| Kenji | To ship a game, any game | Stay | Makes the board game about the shelter that the news crew loves |
| Dale | To plant again | Stay | Runs the field; the farm he nearly sold |
| Reyes | To coach his daughter’s team | Torn | Keeps order; the truth about why he left the force |

**Growing up.** Time moves in weeks, so children visibly age over the act:

- **Sam** goes from crawling (Act One art) to walking to a toddler who runs around the surface. New art needed.
- **Maya, Leo, Lily** grow a little taller and older in year two. Proposed: one “older” version of each head and body.
- **Ana and Jojo** become teenagers who want independence; both get leaving-or-staying choices.

**Ruth.** Ruth dies during Act Two, of old age, peacefully, in spring if possible (her want). Proposed beats:

1. Her voice lines turn to endings and to the children.
2. A quiet death at night, no warning card.
3. A funeral on the hill above ground: the whole town comes. Her grave is the first on the hill, and stays on the map for the rest of the game.
4. Leo and Ana carry her stories; Ruth’s lines appear in the ending letter.

**Voices grow with them.** Each character’s lines in `js/voices.js` gain an Act Two set: the want, year one, year two, when leaving, when staying. Proposed: about 10 more lines each.

## Event catalog

Every event is a card (a question with choices) plus something you can see happen on the map, the same pattern as Act One’s visits and help scenes. Each changes trust, resources, people or the town’s shape.

| Event | Stage | What triggers it | The choice | What it can lead to |
| --- | --- | --- | --- | --- |
| Campers ask to stay for good | Haven | Town has room and food | Yes / no / yes if they work | Population grows; tents become shacks |
| A sick family at the gate | Haven | Random, more often in winter | Take them in / medicine only / turn away | Town trust vs medicine for your own |
| The man with a gun | Haven | Random | Let him in and armed / in, gun surrendered / turn away | A guard, a threat, or a grudge |
| The family who turned you away | Haven | You were refused on a run in Act One | Forgive / make them work / refuse | A story about mercy or payback |
| Two families, one house | Haven | Houses are scarce | Give it to one / split it / make them build | Town trust, a lasting feud |
| Theft from the garden | Haven | Food is short | Forgive / make them work it off / exile | Sets the town’s justice |
| What to plant | Haven, each spring | Season | Food / seed stock / oilseed / medicinal herbs | Food next season vs fuel vs medicine |
| Rationing | Haven | Food low | Equal shares / workers first / children first | Trust and mood, who gets sick |
| A rival leader | Haven | Town trust low | Debate / share power / expel | A split, or a council |
| River camps: 40 people | Partners | FEMA request | Feed them for a week / a few days / no | Big trust jump, big food cost |
| Power for the school | Partners | FEMA request | Send Marcus and panels / later | School becomes a shelter |
| Contaminated well on Maple | Partners | Red Cross request | Filter it / close it | The pump house upgrade path |
| Clinic that isn’t a tent | Partners | Red Cross request | Build it / lend Linda only | Clinic tiers, Red Cross supply drops |
| Winter storm | Any | Season | Open the bunker to everyone / family only | The bunker’s role in the town |
| Ruth’s funeral | Partners or later | Ruth dies | (no choice) the town gathers | The hill, the first grave |
| Sam’s first steps | Any | Time | (no choice) a small celebration | Toddler art, mood up |
| Farmers’ market | World returns | Market Tier 3 | Open to outsiders or town only | Trade, fame, visitors |
| Campfire songs | World returns | Good mood, summer | (no choice) songs about the shelter | Mood up; lines for the ending |
| News crew wants the leader | World returns | Fame | Send the elders / refuse / send one person | Fame, a misquote, a following |
| Shelter recipe book | World returns | Rosa or Gio + fame | Agree / refuse | Money, visitors, a sell-out argument |
| Hippies want to move in | World returns | Fame | Welcome / limit / refuse | Population, a “love community” rumour |
| A church wants you to join | World returns | Fame or the rumour | Join / host them / refuse | Supplies and respect, or a feud |
| Protesters at the gate | World returns | Church feud or government pressure | Talk to them / ignore / disperse | Tension rises either way |
| Developers want the land | World returns | Land ownership unclear | Sell / lease / refuse | The land question comes back |
| The town names itself | World returns | A council vote | Community / co-op / nation / something stranger | Tone of the ending |
| The government’s first visit | World returns | Town size and fame | Let them in / talk at the gate / refuse | Gate dial; support or suspicion |
| The final offer | End of World returns | Government patience | Accept terms / negotiate / refuse | Picks the ending |
| Trucks full of supplies | Dark mirror | Struggling at day 150 | Accept (there’s no real “no”) | The Saviors arrive |
| The armbands | Dark mirror | Saviors settle in | Wear them / refuse quietly | Rations vs suspicion |
| The radio’s new story | Dark mirror | Weeks after arrival | Stay quiet / keep a record / speak up | The record; someone taken away |
| The neighbour who knows | Dark mirror | Record exists | Hide them / turn them in | Family trust, the record |

## Endings

Act Two ends when the town answers a question, not on a timer. Every ending is written the same way as Act One’s letter: Mad Libs built from the run, with a years-later jump and a line about each person who mattered.

**Reward path endings:**

| Ending | Roughly how you get it | What the letter shows |
| --- | --- | --- |
| **They endure** | High town trust, gate guarded or closed, the final offer refused or negotiated on your terms | Years later: grown kids, the hill with Ruth’s grave, the fence, visitors asking for the shelter tour, the hatch still open |
| **They dissolve on their own terms** | High trust, open gate, most characters’ wants pull them out | A last campfire, then where each person went: Ana at the ocean, Tasha with her son, Rosa’s restaurant in the city |
| **Absorbed** | You let the government in early and often | The town becomes an ordinary town with a plaque. Comfortable, a little sad |
| **Broken up** | Low town trust, gate closed, the final offer refused | The tanks come. The letter is angry and short, and still an ending |
| **The cult** | Gate closed, the town names itself something strange, fame high | Told by an outsider: a documentary voice describing the people who never came out of the hole, not really |

**Dark mirror endings:**

| Ending | Roughly how you get it | What the letter shows |
| --- | --- | --- |
| **The official history** | Stayed quiet, no record kept | The letter is written in the Saviors’ voice: their hero, their version. A single line at the end doesn’t match |
| **Comfortable and knowing** | Kept the record, never spoke up | Your people live well and tell the truth only to each other, in the bunker, at night |
| **The record gets out** | Kept the record and got it to FEMA, the Red Cross or the news | The official story cracks. Cost depends on who spoke up and what happened to them |
| **Breakaway** | Refused the armbands, hid the neighbour, lost the supplies | You’re on your own again, a smaller, truer town that has to survive without their trucks |

**Rules for every ending letter:**

- Each sentence is built from the run, like `epilogue()` now: who is alive, who left, who died, the wants that came true, the events you chose.
- Ruth appears in every ending as a memory or a grave.
- Every character with a revealed secret gets a line about whether it ever came out.
- The last line names the tone: “Hatch open. Ready for another day.” for the village, something darker for the others.

**Open question:** should there also be an endless mode after the ending, where the town keeps going with seasonal events? Proposed: not at first; the ending is stronger.

## Systems and tech plan

Act Two is a new mode layered on the existing game, not a rewrite. Most of it is new data plus new files that reuse Act One’s machinery. This section is written so a future session can start coding from it.

**Where it plugs in.** At the end of Act One, `finish()` in `js/ui.js` shows the report. The Act Two gate is a check there (using the same thriving and land tests as `epilogue()`), which offers “Continue to Act Two” instead of the teaser once Act Two exists. It starts a new `mode` (proposed `'act2'`) alongside the existing `'build'`, `'run'` and `'report'`.

**New files (same style as the current split):**

| File | Holds |
| --- | --- |
| `js/town.js` | The town model: population, town-wide stocks, the two trust scores, buildings and their tiers, the gate setting, the stage (Haven, Partners, World, or Saviors) |
| `js/act2sim.js` | The week-by-week simulation: arrivals, jobs, building work, events, seasons, ageing, deaths. Deterministic from a seed plus decisions, like `simulate()` is now |
| `js/act2events.js` | The event catalog as data: trigger, card text, choices, effects. Same pattern as `askText` and `AID` |
| `js/act2draw.js` | Drawing the surface town: the widened map, tents to houses, buildings by tier, the hill, the fence |
| `js/voices.js` (extend) | Act Two lines per character: wants, years, leaving, staying |

**The sim stays deterministic.** Act One’s rule holds: the sim is a pure function of the build, the seed and the player’s decisions (`runDec`). Act Two gets its own decision map (proposed `townDec`, keyed by week + event) and its own seed, so saves, replays and tests keep working the same way.

**The map.** The surface is currently one strip above the bunker, `WW` wide. Act Two widens it (proposed: the block, then a second street) and adds a building layer: each building is a slot with a position, a wreck sprite and tier sprites. The bunker stays drawn below, less often visited.

**Buildings are rooms at town scale.** Each building is data shaped like `ROOMS` and `opts()`: a name, a description, tiers with a cost (materials, crew-weeks) and an effect. Build mode’s pick-a-thing-then-pick-an-upgrade flow is reused; placement is fixed.

**Time.** One play-day is one week. The painted skies and `dayAmt()` still run, faster. Seasons come from the week count: snow in winter, green in spring. `DAYS` stays 150 for Act One; Act Two gets its own length (proposed: 104 to 156 weeks).

**Saves.** Add an Act Two block to the run save (`runSave()`): town state, `townDec`, week. A run can be continued into Act Two from the report.

**Balance and testing.** The `playtest/` scripts (`viable.js`) drive Act One with a decision policy. Act Two needs the same: a policy that plays the town and reports how often each ending happens, so the endings can be balanced like the 60 to 65% survival target.

**The teaser now.** A card after the letter in the report (`finish()` in `js/ui.js`): “Act Two: coming soon”, with a line picked from the run (thriving, struggling, or not survived).

## Art list

All new art follows Act One’s painted style and is made in ChatGPT the same way as the NPCs, props, crazy heads, skies and Sam’s poses: attach an existing piece as the style reference, ask for a transparent background, one item per image. Sizes here are about matching what’s in `art/p/` now.

| Item | What it shows | Notes |
| --- | --- | --- |
| Sam walking | Toddler Sam standing and walking, side view | Rig parts if possible (head, body, arms, legs), or a 2 to 3 frame walk |
| Sam toddler head set | Older, bigger-faced Sam: normal, closed eyes, crying, laughing | Same folder as `art/p/baby/` |
| Older kids | Maya, Leo, Lily a year older: head and torso | Rig parts like `art/p/ch/<name>/` |
| Teen Ana and Jojo | Older versions | Optional, year two |
| Tents | Two or three camping tents, different colours | The Act One tent prop is a start |
| Lean-tos and shacks | Scrap shelters: tarp and pallets, corrugated metal | Three or four variants |
| House additions | Tarp room, pallet second storey, pipe chimney, a porch from doors | To overlay on the existing house sprites |
| Building wrecks | Gray, broken versions of the school, clinic, church, pump house, market, community center | One per building |
| Building tiers | Each building at tiers 1 to 4 | About 24 images; the biggest art job |
| Field and garden | Rubble, cleared, planted, lush; rows of crops | Tiled strips |
| Fence and gate | Scrap fence, lookout, lit gate with a bell | Tileable fence section plus gate |
| The hill and graves | A small hill, wooden cross, stone marker, memorial | Ruth’s marker first |
| Fire pit and campfire scene | Logs, fire, people sitting around | Evening scenes |
| Market stalls | Swap tables, then proper stalls with awnings | Three or four |
| Normal-world traffic | Ordinary cars, U-Haul truck, construction digger, power company truck, For Sale signs | Street scenes |
| Government | County car, National Guard truck, soldiers, an official with a clipboard | Plus tanks for the breakup ending (the tank prop exists) |
| Outsiders | News crew with camera, church group, protesters with signs, hippies | NPC rigs like the current ones |
| The Saviors | Their trucks, armbands, uniforms, a leader’s portrait poster | Dark mirror path |
| Seasons | Snow on the ground and roofs; spring green | Reuse the fallout snow drifts for snow |

## Decisions made and open questions

Settled by Joe while designing this (January 2027):

| Decision | Detail |
| --- | --- |
| Act Two is a second act | Not a longer Act One. Day 150 stays the natural break |
| It’s a reward for surviving | Thriving gets the Haven path; surviving without thriving gets the dark mirror |
| The world recovers in stages | First the town-center Haven while the world is still broken; news crews, book deals and the government come much later |
| FEMA and the Red Cross are partners | Stretched-thin volunteers who ask you for help rebuilding |
| Controlled building | Key buildings with upgrade paths, Stardew Valley style; no micro-choices |
| Sam grows up, Ruth dies | Sam walks and becomes a toddler; the kids grow; Ruth is buried above ground |
| The dark mirror | Saviors who help at the cost of rewriting history; tone reference is *Jericho*’s ending |
| Tease it now | “Act Two: coming soon” after the final report |

Open questions, with the proposal this doc uses until Joe decides:

- [ ] **Time scale:** one play-day = one week? *Proposed: yes.*
- [ ] **Length:** two or three in-game years? *Proposed: about two years, ending on a decisive event.*
- [ ] **Forced up or left on the FEMA truck:** dark mirror, or no Act Two? *Proposed: dark mirror.*
- [ ] **Trust:** two scores (town and family) or one? *Proposed: two; the tension between them is the point.*
- [ ] **Town size for the Haven to end:** *Proposed: 40 people.*
- [ ] **Stage 2 milestone:** finishing the community center board, or six buildings at Tier 2? *Proposed: whichever comes first.*
- [ ] **The gate:** three settings (open, guarded, closed) or a slider? *Proposed: three settings.*
- [ ] **Endless mode after the ending:** *Proposed: no, at first.*
- [ ] **Saviors’ name and look:** *Open.*
- [ ] **Can the player steer a character’s want** (talk Ana out of leaving), or only react? *Proposed: influence, not control.*
- [ ] **Map size:** one block, or the block plus a second street? *Proposed: start with one block, add the second street in Stage 2.*
- [ ] **Does the bunker stay playable** (rooms, upgrades) in Act Two? *Proposed: yes but rarely needed; it becomes storm shelter, storeroom, museum or sacred place.*

## Build plan and milestones

Build in this order; each milestone is playable on its own and ends on a clear “done when”. Milestone 0 is already shipped. The rest start only when players ask what happens after day 150.

0. **Teaser** (shipped, v0.85.1). An “Act Two: coming soon” card after the final report, with a line from the run.
   - Done when: every finished run shows it.
1. **The gate and the time jump.** The entry check from *How you get into Act Two*, a “Continue to Act Two” button on the report, the `'act2'` mode, weeks instead of days, seasons on the surface, saves.
   - Done when: a thriving run continues into an empty week-by-week world without errors.
2. **The Haven loop.** `js/town.js` and `js/act2sim.js`: newcomers, tents to shacks, town stocks, the two trust scores, people assigned to roles, the first dozen Haven events.
   - Done when: a town of about 40 can grow, starve, split or hold together, and the playtest policy can play it.
3. **Buildings.** The widened map, the building slots, wrecks and tiers, the pick-a-building-pick-an-upgrade flow, the community center bundle board.
   - Done when: every building in the table can go from wreck to Tier 2.
4. **Partners.** FEMA and Red Cross requests as parked trucks, their supply drops, the rest of the building tiers.
   - Done when: the community center board can be finished.
5. **Characters.** Wants, Act Two voice lines, Sam walking, the kids growing, Ruth’s death and funeral, leaving and staying.
   - Done when: at least three characters can leave or stay because of their want, and Ruth’s beats play.
6. **The world comes back.** The “normal” street tier, the institution events, the gate dial, the final offer.
   - Done when: every Stage 3 event in the catalog can fire.
7. **Reward endings.** Five endings, the extended letter, balance with the playtest policy.
   - Done when: each ending is reachable and none dominates by accident.
8. **The dark mirror.** The Saviors’ arrival, the rewritten radio, the record, their four endings.
   - Done when: a struggling run plays from rescue to one of the four endings.

**Art runs in parallel:** order the art list by milestone. Sam walking and the tents are needed by milestone 2; buildings by milestone 3; the normal-world traffic by milestone 6.
