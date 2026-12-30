# Grimoire

A table companion for Pathfinder 1st Edition. Players keep character sheets that do the math, GMs run fights with a live initiative and health tracker, and anyone can search a library of 28,451 rules entries.

Fullstack Academy capstone: React (Vite), Express and PostgreSQL in one npm-workspaces repo.

## Features

- **GM and player accounts:** the front page asks "I'm a Player" or "I'm a Game Master". Each account is one or the other, chosen at sign-up, and opens its own book. Passwords are hashed with bcrypt, and logins are JSON Web Tokens that last 7 days.
- **Forgotten passwords:** "Forgot your password?" emails a link that works once, for an hour. Choosing a new password logs out every other device.
- **An open book everywhere:** every page is a two-page spread in a leather binding, with colored ribbon tabs down the right edge and a page turn between them. The front page and login show the book's cover. On a phone it becomes one page with the ribbons along the top.
- **A player's book:** Characters, Campaigns, Notes, Rules and Dice. Players can make characters before they're in any campaign, then bring one along when they join with an invite code, or move one in or out later from its sheet.
- **A GM's book:** Campaigns, Encounters, Bestiary, Notes, Rules and Dice. GMs can prepare fights before session night and move one into a campaign when it's time to run it.
- **Campaigns:** only GM accounts start them, and only player accounts join them. The GM can rename it, make a new invite code, remove players or delete it; players can leave. A player who leaves, or whose campaign is deleted, keeps their characters.
- **Campaign books:** players get Character, Party, Initiative, Map, World, Rules and Notes ribbons; the GM gets Party, Encounters, Map, World, Bestiary, Rules and Notes.
- **Character creator:** six steps (concept, abilities, classes, skills, feats, gear, plus a Mythic step for mythic characters) with a live preview. Point buy or rolled scores, multiclassing and gestalt. The server checks every build again, so the API can't be used to cheat.
- **Archetypes:** every class with a level table can take any of Paizo's archetypes (about 1,400 across 42 classes, including the ones from the Player Companion, Campaign Setting and Adventure Path books), picked in the Classes step with a search, a summary of each, its features and what they replace. Two archetypes that replace the same feature can't be taken together. The sheet's Class features list and the Level up screen show the archetype's features in place of the ones replaced (right-click to read them), and replaced features stop counting, like a fighter's armor training or bravery. The archetype's own features count too (see `shared/pf1e/featureEffects.js`): bonuses that always apply go onto the numbers (saves, AC, initiative, skills, CMB, CMD, speed, damage reduction, resistances), along with class skill changes, skill ranks per level, bonus feats and fewer spells per day. The sheet's **Abilities** list shows every archetype feature's rules with the character's numbers worked out, like an iaijutsu strike's damage dice, save DCs and uses per day. Unchained barbarians and rogues use the original classes' archetypes.
- **Class features for every class:** the Core Rulebook classes' features were already on the sheet; now every other class's are too (see `shared/pf1e/classFeatures.js`). What always applies changes the numbers: an inquisitor's stern gaze and cunning initiative, a brawler's or gunslinger's dodge bonus in light armor, a swashbuckler's weapon training, an unchained monk's or shifter's Wisdom to AC, fast movement, uncanny dodge, damage reduction, a dragon disciple's ability boosts, natural armor and wings, and more. Big combat abilities like sneak attack, challenge and studied target get a note with their numbers. Each class's own features also join the **Abilities** list with the character's numbers worked out (a level 7 samurai's challenge reads 3 times per day for +7 damage), read from the rules library by `server/src/lib/classFeatureText.js`. An archetype that replaces a feature takes it away. Bonus feats are counted for every class, including teamwork feats, bloodline feats and the Advanced Class Guide classes' feats after their first.
- **Class choices:** the creator's Classes step and the Level up screen ask for each choice a class makes, one pick at each level it comes: a sorcerer's bloodline, a cavalier's or samurai's order, an oracle's mystery, curse and revelations, a cleric's two domains (subdomains too), a druid's nature bond, an inquisitor's domain or inquisition, a wizard's school, a witch's patron and hexes, a shaman's spirit and hexes, a kineticist's element and wild talents, a psychic's discipline, a vigilante's specialization and talents, a ranger's favored enemies, terrains and combat style, and the talents classes pick as they level (rage powers, rogue talents, ninja tricks, discoveries, magus arcana, mercies, cruelties, exploits, ki powers, shifter aspects and more). The options are read from the rules library by `server/src/lib/classOptions.js`, and options that need a higher level wait until the class has it. What a pick does counts like an archetype feature: a mystery's or order's class skills, a witch's flight hex on Swim, an enchanter's smile on Bluff, Diplomacy and Intimidate, and bonus feats from talents like Combat Trick. Each pick's rules join the **Abilities** list with the character's numbers worked out, and the sheet names the picks under the class. Rage powers and shifter aspects only work in a rage or an aspect, so they are shown but not added. A choice an archetype replaces goes away, and the sheet reminds the player of any pick still to make. A shaman picks a spirit (17), whose spirit ability comes at 1st level, greater at 8th, true at 16th and manifestation at 20th; a wandering spirit at 4th (its abilities at 4th, 12th and 20th); hexes, where a spirit hex can only come from her own spirit; and wandering hexes from either spirit at 6th and 14th. The core spirits' full text, and the shaman hexes and spirit abilities whose numbers read "X", come from the books via `pf1e-extra-fixes.ndjson.gz`. Spirit magic gets a box a day for each spell level she can cast. A bloodrager picks a bloodline (24) and a warpriest two blessings (47, counting the versions from Healer's Handbook that swap one power); their powers work while bloodraging or when called on, so they're shown with their numbers rather than added.
- **Races, heritages and alternate racial traits:** 37 races, the 10 tiefling and 6 aasimar heritages, and about 570 alternate racial traits: the Advanced Race Guide's 224 and about 340 more from Paizo's other books (Player Companions, Inner Sea Races, Horror Adventures and others, in `pf1e-extra-racial-traits.ndjson.gz` and `shared/pf1e/moreAlternates.js`, with the setting taken out). A trait that asks for a pick gets one in the creator: skills (Fey Thoughts, Wyrmcrowned), an energy type (Scaled Skin, Elemental Resistance), an ability score (Kindred-Raised, Orc Atavism), a skill with a kind (Artistic's Perform skill, Memories Beyond Death's two Knowledge skills), the skill or school for a feat it grants (Human-Raised's Skill Focus, Focused Study's three by level), or spells (Fey Magic's three 0-level and one 1st-level druid spells, which become daily boxes). Feats a trait grants, like Unstoppable's Toughness or Fleet-Footed's Run, count without taking a feat slot and show in the sheet's feat list with where they came from. Picks show on the sheet beside the trait, and the sheet reminds the player of any pick left to make. Taking a trait turns off what the trait it replaces gave (like a tiefling's +2 Bluff and Stealth), and two traits that replace the same thing can't both be taken. Simple numbers, like Scaled Skin's natural armor or Fleet of Foot's speed, go on the sheet; the rest show as rules text under Racial traits.
- **Languages and proficiency:** each race speaks its own languages and can learn one more for each point of Intelligence bonus (from its list, or any for races like humans) and each rank of Linguistics (any language); druids know Druidic, and clerics, druids and wizards add their class's bonus languages to the list. The Skills step picks them and the sheet lists them. Alternate racial traits that change languages (Xenophobic, Tongue of the Sea, Elven Arrogance) change them here too. Each class's weapon and armor proficiencies come from its rules (`shared/pf1e/proficiencies.js`, written by a script), along with races' weapon familiarity (a dwarf's battleaxe, dwarven weapons as martial) and the proficiency feats; Martial and Exotic Weapon Proficiency ask which weapon. A weapon the character isn't proficient with takes −4 to hit, and armor or a shield they aren't proficient with puts its armor check penalty on attack rolls. The sheet says what they're proficient with.
- **Every weapon and armor:** all 170 weapons and 44 armors and shields from Ultimate Equipment, with prices and fighter weapon groups, sorted by simple, martial and exotic. Weapon Focus and similar feats can pick any of them, and a one-handed weapon like a katana can be held in two hands for 1½× Strength damage.
- **Magic items:** 68 Core Rulebook worn items: cloaks of resistance, rings of protection, amulets of natural armor, bracers of armor, every stat belt and headband, a luckstone, boots of striding and springing and a dusty rose ioun stone. Add them in the creator (pick from the list, or type the exact name like "Cloak of resistance +1"), give them as loot, or stock them in shops at Core Rulebook prices. Their bonuses stack by type like spells do, and the creator's preview counts them.
- **Magic weapons and armor:** core weapons, armor and shields can be +1 to +5 when added (with Core Rulebook prices), and an Edit button on any weapon, armor or shield already on the sheet upgrades its enhancement or material. Names read like "+1 adamantine katana".
- **Special materials:** weapons, armor and shields can be masterwork, adamantine, mithral, cold iron, alchemical silver, darkwood or dragonhide, in the creator, the homebrew item form and when giving or stocking core gear. The sheet applies what it can: masterwork +1 to hit, alchemical silver −1 damage, better check penalties, mithral's +2 max Dex and lighter weight, and adamantine armor's DR 1/— to 3/—. What it gets past, like DR/cold iron, shows under the attack.
- **Leveling up:** a Level up button in the corner of the sheet. The player picks which class gains the level (or a new class, to multiclass), sees everything the level gives (class features from the class table, HP, attack, saves, skill ranks, feats, spells and mythic powers) and makes only that level's choices, including the +1 ability score every 4th level. Mythic characters tick whether they gained a tier (and get just that tier's picks), and anyone can become mythic at a level-up. Gestalt characters pick a class for each set.
- **The GM's leveling rules:** each campaign uses milestones or experience points (the Core Rulebook's slow, medium or fast table). The GM decides whether players level up on their own; if not, **Level up the party** hands every character their next level to take. In an XP game the GM awards XP to the party (split or to each) or to one character, and players see it on their sheet within seconds. When a fight ends, **Award the XP** gives each character who was in it their share of the monsters' XP, and the encounter header shows that share all along. A character with a level waiting is marked on the player's list of characters and on the party page, with a link straight to Level up.
- **Mythic:** tick Mythic in the Classes step and pick the character's tier (up to 10). Tiers come from mythic trials, not levels, so each starts at the character's current level and can be moved earlier, and several can be gained at the same level. A Mythic step appears for the path (Archmage, Champion, Guardian, Hierophant, Marshal or Trickster), its 1st-tier feature, a path ability per tier and +2 to an ability at even tiers. The sheet adds path HP, Amazing Initiative and mythic feat slots, and shows mythic power with a Spend button, the surge die, Hard to Kill's death point and every tier ability.
- **Daily uses:** every ability used so many times a day gets a row of boxes on the sheet, one per use: rage and bardic performance rounds (Con from rage or a spell doesn't add rounds), channel energy, smite evil, lay on hands, wild shape, stunning fist and ki, a bloodline's, domain's or mystery's powers (each power on its own row), other classes' and archetypes' daily abilities, and a race's spell-like abilities like gnome magic. Click a filled box to spend it, or an empty one to get it back; pools bigger than 30 get Use 1 and Undo buttons instead. A wizard's bonded object and magic items that work so many times a day (boots of speed, an item usable 3/day) get boxes too. The player and the GM can both mark them, and Rest refills them all. Core Rulebook classes are counted in `shared/pf1e/dailyUses.js`; everything else is read from its rules text with the character's numbers worked in, and Extra Rage, Extra Ki and the other Extra feats add their uses. Pools count too: an alchemist's bombs, an investigator's inspiration, ninja and unchained monk ki, an occultist's mental focus, a psychic's phrenic pool, a mesmerist's tricks and an antipaladin's smite good and touch of corruption. A kineticist's burn has a box per point (up to 3 + Con), and each point spent shows as nonlethal damage equal to their level until a night's rest.
- **Actions:** the sheet's Actions panel starts what a character switches on in play, and each one goes straight into the numbers: rage (Core and Unchained), bloodrage, inspired rage, inspire courage, smite evil and smite good, challenge, studied target and studied combat, favored enemy, judgment (pick the kind), bane, mutagen, the magus's arcane pool weapon, sneak attack dice, and anyone's charge, fighting defensively, total defense, flanking, Power Attack, Deadly Aim, Combat Expertise and Arcane Strike. Starting one spends its daily use; in a running fight, rage and performances spend another round at the start of each of the character's turns and stop when the rounds run out, and a charge or total defense ends at the start of the next turn. Ending rage leaves the barbarian fatigued for twice the rounds raged (1 minute for Unchained), and it can't start while fatigued. Inspire courage and inspired rage can be shared with party members and end for them when the performer stops. A monk's flurry of blows has its own attack line.
- **Situational bonuses:** bonuses that only count sometimes, from race, class features, feats and mythic abilities, are worked out with the character's numbers: a fighter's bravery shows "Will save against fear +7", a dwarf's "AC against giants 21", a ranger's favored terrain its initiative and skills there. Each roll is in Quick rolls, and immunities (a monk's diamond body, a druid's venom immunity, an alchemist's poison immunity) are listed under Defenses.
- **Shape changes:** a druid's or shifter's wild shape is an action: pick a form the druid has reached (Small to Huge animals, elementals of each element from 6th level, plants from 8th) and the sheet takes its size and bonuses, spending a use of wild shape. Size changes everything it should: the size modifier to AC and attacks, CMB and CMD, Stealth and Fly, carrying capacity, and weapon damage dice a size up or down. Enlarge person, reduce person and righteous might change size the same way. Pick the creature itself (a wolf, a grizzly bear, a shambling mound) from the bestiary and the form brings its natural attacks with the druid's own attack bonus, its base speed, and the climb, fly and swim speeds, senses and special attacks the spell allows; armor and weapons meld into the form.
- **Vigilante identities:** a vigilante's sheet has a switch between the social identity (the character's own name and alignment) and the vigilante identity, with its own name, alignment (at most one step from the social one on each axis) and a line on how each one looks, plus a third, mundane identity with Many Guises (neutral, +20 Disguise as an ordinary member of the race). The identity they're in is the name on the sheet, in the combat tracker and on the party page ("now as The Crow"), and the alignment abilities go by; a class's alignment rule checks both. Social Grace adds +4 to its skills (one, and another at 5th level and every 4 after) only in the social identity, Renown adds +4, +6 or +8 Intimidate near its community in the vigilante identity, and seamless guise's +20 Disguise is a roll. Social talents are marked off outside the social identity, and vigilante talents carry a warning in it. Each identity keeps its own worn gear, which comes off and goes back on with the change. Changing takes 1 minute (a full-round action with Quick Change, a move action with Immediate Change); in a running fight the minute counts down at the end of their turns and the change happens when it runs out, and An hour passes or Rest finishes one underway. A stalker gets hidden strike as an action, and an avenger's base attack bonus equals the vigilante level.
- **Rage powers and bloodlines:** picked rage powers work while raging: claws and bites go on the attack list, senses, speeds, resistances and DR go on the sheet, and save bonuses are worked into rolls. Powers used once per rage, for some rounds, or as a stance (Unchained) are their own buttons that only start while raging, once per rage where the power says so, one stance at a time, and they end with the rage. A bloodrager's bloodline powers work in a bloodrage the same way.
- **More abilities you switch on:** a hunter's animal focus (two aspects from 8th level, a minute at a time, and the companion's aspect picked on its page), a warpriest's blessings, a shifter's minor forms, swashbuckler panache and gunslinger grit deeds (deeds that need 1 point left go into the numbers by themselves, others spend points, and a button gives a point back after a critical hit or killing blow), and a kineticist's kinetic blasts on the attack list, with elemental overflow's bonuses from her current burn and infusions that add their burn when used, less what gathering power took off. From 6th level her internal buffer is a row of boxes kept through Rest: a button accepts 1 burn to store a point, and a blast can spend one in place of 1 burn.
- **Ki and inspiration:** a monk's or ninja's ki is spent from the Actions panel: an extra attack goes onto the flurry (or any full attack for a ninja), speed and dodge bonuses go into the numbers for a round, wholeness of body heals, and ki powers and ninja tricks that spend ki are buttons too. Ki strike shows on unarmed attacks while a point is left. An investigator's inspiration rolls its die for the check, attack or save picked and spends the right number of uses (none on a trained Knowledge check), with talents like amazing, combat and tenacious inspiration worked in. Haste adds its extra attack to full attack lines.
- **Homebrew creatures:** the bestiary's **Make a creature** builds a monster with the Bestiary's monster creation rules (`shared/pf1e/monsterCreation.js`). Pick its CR, type and size and **Start from the tables** fills in its Hit Dice and base scores. While you change anything, the builder works out hit points, AC, saves, attacks, CMB and CMD, feats and skill ranks the Bestiary's way, and shows each beside the CR's target from Table: Monster Statistics by CR, with what to change when it's off. It's saved as a stat block in the GM's own bestiary, which only they see, and goes into encounters and the fight tracker like any monster. It can be changed later, or deleted once it's in no fight.
- **Magic item prices by the rules:** the homebrew item form's **Price it by the rules** prices the item with the Core Rulebook's Table: Estimating Magic Item Gold Piece Values (`shared/pf1e/itemPricing.js`): bonuses by type, spells as potions, scrolls, wands, command-word or continuous items with uses per day, spell resistance, slotless and odd-slot items, and the 1.5× for a second ability. It also says what making the item takes: the feat, caster level, cost in materials, days and Spellcraft DC.
- **NPCs by the rules:** the NPC creator offers the Core Rulebook's basic and heroic ability scores for melee, ranged, divine, arcane and skill NPCs, and an NPC's sheet shows its CR (level − 1 for a heroic NPC, level − 2 for NPC classes), the XP it's worth and its gear budget from Table: NPC Gear (`shared/pf1e/npc.js`).
- **Magic weapons, armor, firearms and ammunition:** a weapon, armor or shield's Edit panel adds the Core Rulebook's special abilities (flaming, keen, holy, fortification, shadow, energy and spell resistance and the rest), checked against its enhancement bonus and the +10 limit. Flaming adds its 1d6 to damage, keen widens the threat range, shadow adds to Stealth, invulnerability gives DR 5/magic, and the rest are noted on the attack or AC. All 21 firearms from Ultimate Combat are in the weapon list with their range, misfire and capacity, and gunslingers are proficient with them. A bow, crossbow, sling or firearm counts the arrows, bolts or bullets in the inventory, and Shoot uses one up. Homebrew items can give a bonus to one skill, like a cloak of elvenkind's Stealth.
- **Load and wear:** every item has a weight (from its rules entry, or a homebrew item's own), and the sheet works out the load against the Core Rulebook's carrying capacity for the character's Strength and size. A medium or heavy load caps Dex to AC, adds its check penalty and slows the character like armor (dwarves aren't slowed); more than a heavy load is a warning. Ability damage (−1 per 2 points), ability drain (lowers the score), negative levels (−1 on attacks, saves, skills, checks, CMD and caster level, −5 hit points each) and nonlethal damage are tracked on the sheet, set by the player or the GM, and Rest clears nonlethal damage and heals 1 point of each ability damage. Nonlethal damage equal to current HP makes the character staggered and more makes them unconscious, both as conditions in the numbers; once it reaches max HP, more of it is lethal; any healing takes as much off it (a kineticist's burn stays until the burn goes); and An hour passes heals 1 per level and runs out anything lasting an hour or less. That includes rage, bardic songs and bane: kept up for an hour, they spend the rounds left for the day and end, and rage's fatigue comes and goes. The GM's combat tracker deals nonlethal damage to monsters and characters the same way. Classes with an alignment rule (paladin, monk, barbarian, druid and about 60 more) warn when the character doesn't fit it.
- **Character sheets:** every number is worked out from the rules data: ability modifiers, HP, AC (touch and flat-footed), BAB, saves, initiative, CMB and CMD, attacks, skills and spells per day. Damage comes off temporary HP first. Ability scores are locked until the owner unlocks the sheet, and the server enforces that too.
- **Encounters:** the GM adds monsters from the bestiary or the party, initiative is rolled, and HP and conditions are tracked. Players see the fight refresh every 3 seconds and can end their own turn. Hidden monster HP shows as words like "Bloodied".
- **Dungeon maps:** the GM draws on a blank parchment grid: stamp ready-made rooms and corridors (Q and E change shape, R turns it), paint or erase squares, and put in doors, secret doors, stairs, pillars, statues, chests, altars, traps, numbered notes and fight markers linked to the campaign's encounters. Fog of war hides everything from players until the GM reveals it, a room at a time (up to its doors) or square by square. Players see the shown map update within seconds, and the server only ever sends them the squares and things they're allowed to see.
- **World book:** the GM makes their own tabs (or starts with Places, People, Shops and Lore) and fills them with pages: towns, people, shops or anything else. Each page is made of sections the GM shows or hides one at a time, and pages start hidden until the party learns about them. Pages can be related to each other ("Venn owns The Barnacle Outfitters"), and both pages show it. Players only ever receive the pages, sections and relations they're allowed to see.
- **NPCs:** the GM builds NPCs with the same character creator, so each has a full stat sheet. NPC sheets are only for the GM, and NPCs never join the party, fights or level-ups.
- **Shops:** a shop page has shelves the GM stocks from their library, the core potions, wands, weapons and armor, or a new item made on the spot, with a price and how many are left. A player taps Buy: the money comes off their character, the item goes on their sheet and the stock goes down, all at once. The GM sees who bought what.
- **Deals:** the GM can change prices on the fly (down to free), put one item or the whole shop on sale (5% to 80% off), and give a character a discount at that shop, for their next purchase or always. With haggling on, a player taps Haggle to roll d20 plus a skill (Diplomacy by default) against the GM's DC; a success takes a set amount off their next purchase of that item. One try per item until the GM lets everyone try again. Item and shop sales don't stack (the bigger counts), personal discounts and haggling add on, and nothing goes past 80% off.
- **Fixing skills:** an Edit ranks button on the sheet's Skills table lets the player or the GM fix a mistake: a box per skill, a live count of ranks spent, and new Craft, Perform or Profession skills. It checks the same rules as the creator and changes nothing else.
- **Gear and inventory:** the Gear section is a figure with a box for every slot: head, headband, eyes, neck, shoulders, chest, body, armor, belt, wrists, hands, two rings, feet, both hands and slotless. Pick a box to see what's there and put on anything from the pack that fits; whatever was there comes off, and a two-handed weapon fills both hands. Beside it, the list of what's worn and ready. The Inventory section holds money and everything carried, with an Equip button that picks the slot. Both the player and the GM can add items: search every item in the rules (about 4,000, with slots and prices), the core weapons, armor, magic items and potions, or make your own with its own slot and bonuses. The GM can also give homebrew items from their library and unidentified items. Sheets update by themselves within seconds when anything on them changes, like a purchase, loot or damage.
- **Homebrew items:** the GM's item library holds weapons, armor, shields, worn items and usable items. They work like core items everywhere: weapons in Attacks, armor in AC, worn bonuses stacking by type like spells do (two deflection rings don't stack), and usable items with a button that casts a spell, throws, or adds a lasting effect.
- **Loot and identifying:** the GM gives items from any character sheet. An item handed out unidentified shows players only its mystery name and does nothing until the GM identifies it. Using a mystery potion identifies it on the spot.
- **Right-click View:** right-click (or press and hold on a phone) anything on a sheet or in a fight that has rules, like a class feature, feat, spell, skill, condition, weapon, race, class or monster, and choose View to read it in a new tab. Class features open their class's rules scrolled to that feature. Sheets also list each class's features so far.
- **Deity and Fey Magic:** the creator takes a deity or ideal as a typed name (no setting gods) and a favored weapon; clerics and warpriests are proficient with it, and the sheet shows both. Fey Magic picks the ranger favored terrain its spells work in, and its daily boxes appear only with Charisma 11 or more, as the trait says.
- **Spell effects:** casting a buff on the sheet applies it for its duration: cures and heal, bull's strength and the other ability spells and their mass versions, bless, prayer, heroism and greater heroism, haste, rage, mage armor, shield, shield of faith, barkskin, enlarge and reduce person, righteous might, magic weapon, greater magic weapon and magic fang, fly and spider climb (their skill bonuses), and more. Spells that only count sometimes (protection from evil, resist energy, blur, invisibility, mirror image) are noted with the effect. Every caster with a spells-per-day table gets slots, including the arcanist, the occult classes and the unchained summoner.
- **Companions:** animal companions, familiars and eidolons each get their own sheet, linked from a Companions section on the master's sheet. Their Hit Dice, attacks, saves, natural armor, skills, feats, tricks and specials follow the Core Rulebook's and Advanced Player's Guide's tables for the master's druid, ranger (3 levels behind), wizard, witch, summoner or similar levels, with Extra levels for feats like Boon Companion. About 95 animals grow at their 4th- or 7th-level advancement; the 11 Core Rulebook familiars give their master their bonus (a cat's +3 Stealth, a toad's +3 hit points) and Alertness; eidolons pick a base form and spend their evolution pool on evolutions that change the numbers (bite, claws, ability increase, Large and Huge, flight, resistances, breath weapon DCs and more). Each evolution's cost, summoner level, base form, prerequisites and repeat limits are checked against its rules text. An unchained summoner's eidolon follows Pathfinder Unchained's own table (its smaller evolution pool) and picks one of the 12 subtypes, which grants its resistances, immunities, DR, flight and extra points at 1st, 4th, 8th, 12th, 16th and 20th level and limits its base forms, evolutions and alignment. Each subtype's base form comes with its own starting evolutions (an angel has a slam, a daemon serpentine a sting with 10-ft. reach), Large and Huge give Unchained's smaller bonuses, any base form can be made Small, and the Damage Reduction evolution adds 5 to the subtype's DR. Each evolution can be taken only once unless its text says otherwise. Limbs cap the attacks that need them: claws for each pair of arms and one pair of legs, pincers and slams for each pair of arms, stings and tail slaps for each tail. A breath weapon, a web and an agathion's lay on hands get daily use boxes on the companion's sheet, and the master's rest refills them. Feats (Weapon Finesse, Skill Focus, Weapon Focus, Improved Natural Attack, the save feats and others), conditions, armor or barding, size modifiers to Stealth and Fly all change the numbers. Damage and healing are tracked with dying, death and an eidolon's banishment at negative Constitution; a night's rest heals animal companions and familiars 1 hit point per Hit Die, while an eidolon doesn't heal naturally.
- **Mythic path abilities:** the always-on ones change the sheet: Enduring Armor, Armored Might, Armor Master (taken up to three times), Impossible Speed, Climbing and Swimming Master, Impervious Body's DR, Enhanced Ability (the creator asks which score), Pierce the Darkness and the immunities like Fearless and Pure Body. Bonuses that only count sometimes (Adamantine Mind, Immovable, Ever Ready) are noted, and Beyond Morality turns off class alignment rules. Abilities that spend mythic power stay as their rules text, next to the Spend button.
- **Concentration checks:** every spellcaster in a fight, characters and monsters, gets a Concentration button by their name. Pick what's happening (casting defensively, hurt while casting, grappled, entangled, violent motion, weather and so on) and the spell level; it works out the DC and the bonus (Combat Casting included), shows the roll needed, and rolls on the server. Monster bonuses come from their stat blocks. The GM rolls for anyone, players for their own characters, and players never learn which monsters cast.
- **Conditions:** a character's conditions belong to the character, so they last between fights (fatigued after a forced march, sickened from poison). Add and end them on the sheet or in the tracker, for a number of rounds or until removed, including ones of the GM's own. The 27 Core Rulebook conditions change the numbers: attacks, damage, saves, skills, ability checks and initiative, AC and Dex to AC, Str and Dex, and half speed. Each shows a reminder of what it does. Fear and fatigue get worse when piled on: shaken twice is frightened, fear on top of fear is panicked, and fatigued twice is exhausted. In the tracker each creature shows what its conditions add up to, and the GM sees a monster's AC with them.
- **Rules library:** search names and rule text, filter by kind, book, spell list and spell level, follow links between entries, and bookmark favorites. **Anyone can use it without an account.**
- **Notes:** private notes in each campaign, plus personal notes in your own book. Even the GM can't read a player's notes. Once there are more than 5, a search box narrows them by title or words inside.
- **Dice roller:** d4 to d100, plus one-tap rolls for a character's attacks, saves, skills and initiative.
- **Works offline:** see [Offline use](#offline-use).
- **Never a blank screen:** if a page breaks while drawing, it shows Reload and Back to the start, and the error is sent to the server log. A page left open during an update reloads itself when it needs files that changed, and a login that runs out says so on the log in page.
- **Install on a phone:** Grimoire can be added to the home screen and opens full screen like an app.

## Run it locally

You need Node 22.9 or newer and PostgreSQL 14 or newer.

```bash
npm install                 # installs the server, the client and the lint tools
cp .env.example .env        # then set JWT_SECRET (and DATABASE_URL if yours is different)
createdb grimoire
npm run db:migrate          # creates the tables
npm run db:seed             # loads the rules library (about a minute), then the extra archetypes
```

Then run the API and the client in two terminals:

```bash
npm run dev:server          # http://localhost:3000
npm run dev:client          # http://localhost:5173 (sends /api requests on to :3000)
```

Then open http://localhost:5173 and sign up as a player or a GM. There are no demo accounts.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev:server` / `npm run dev:client` | Runs the API / the React app in development |
| `npm run build` | Builds the React app into `client/dist` |
| `npm start` | Runs the API, which also serves the built app |
| `npm test` | Runs the character math, build, dice and monster tests (Node's built-in test runner) |
| `npm run lint` | Checks the whole project with ESLint |
| `npm run db:migrate` | Runs any database migrations that haven't run yet |
| `npm run db:seed` | Loads the rules library if it's missing, then adds or updates the extra archetypes |
| `npm run db:reset` | Deletes every table and builds the database again (refuses when `NODE_ENV=production`) |

### Environment variables

| Name | Needed | What it's for |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Signs login tokens. Use a long random string |
| `PORT` | No | Defaults to 3000 |
| `DATABASE_SSL` | No | `true` for hosted databases that require SSL from outside |
| `SETUP_ON_START` | No | `true` makes the server create its tables and load its data on start (used on Render) |
| `CLIENT_ORIGIN` | No | Only if the React app is hosted at a different address than the API; allows it through CORS |
| `VITE_API` | No | Build-time setting for the React app: the API's address when it's hosted somewhere else (no `/` at the end) |
| `RESEND_API_KEY` | For emails | Key from [resend.com](https://resend.com), which sends password reset emails. Without it, the emails are printed in the server log instead |
| `EMAIL_FROM` | For emails | Who the emails come from, like `Grimoire <help@yourdomain.com>`. The domain has to be verified in Resend |
| `APP_URL` | No | The app's address, used in reset links and Stripe's return links. Render fills in its own `.onrender.com` address, so this is only needed for a custom domain. Once it's set, pages opened at the `.onrender.com` address move to it |
| `STRIPE_SECRET_KEY` | For GM plans | Stripe secret key (`sk_live_…`, or `sk_test_…` while trying it out) |
| `STRIPE_PRICE_ID` | For GM plans | The id (`price_…`) of the $4.99-a-month price in Stripe |
| `STRIPE_WEBHOOK_SECRET` | For GM plans | The signing secret (`whsec_…`) of the webhook pointing at `/api/billing/webhook`. GM plans stay off until all three Stripe settings are set |
| `SUPPORT_EMAIL` | Before launch | The address shown on the privacy policy and terms for questions and data requests |
| `OPERATOR_NAME` | Before launch | Who runs Grimoire, as the privacy policy and terms name it: your legal name, or your business's, like `Example Games LLC` |
| `LEGAL_REGION` | Before launch | Whose laws the terms follow, like `the State of Ohio, USA` |
| `STRIPE_AUTOMATIC_TAX` | No | `true` has Stripe Tax add sales tax or VAT at checkout where it's owed. Turn on Stripe Tax in the dashboard first (see below) |
| `TRUST_PROXY` | No | How many proxies sit in front of the server. Render's own is counted already; set `2` if the domain also goes through Cloudflare's proxy (orange cloud), so the sign-in limits see each visitor's real address |
| `CF_ANALYTICS_TOKEN` | No | Token from Cloudflare Web Analytics (free, no cookies). Adds visit counts to every page |
| `GM_PRICE_LABEL` | No | How the price reads in the app. Defaults to `$4.99 a month` |
| `ADSENSE_CLIENT` | For ads | Google AdSense publisher id, like `ca-pub-1234567890123456`. Also fills in `/ads.txt` |
| `ADSENSE_SLOT` | For ads | The id of the AdSense display ad unit shown along the bottom for player accounts. No ads until both are set |

## Deploy to Render

The repo has a `render.yaml` blueprint that creates a free PostgreSQL database and one free web service. That one service runs the API and serves the built React app, so the same address is both the frontend and the backend.

1. Push the repo to GitHub.
2. On [render.com](https://render.com), sign in with GitHub, choose **New → Blueprint**, pick this repo and click **Apply**.
3. Wait for the first deploy (a few minutes). Because `SETUP_ON_START=true`:
   - the server creates its tables before it starts listening, then
   - loads the rules library in the background (watch the **Logs** for `[setup] Rules library has 28451 entries`).
   Restarts and redeploys never touch real accounts.
4. Open the `https://….onrender.com` address and sign up.

Render redeploys every time you push to `main`.

### Turning on password reset emails

Until this is set up, reset emails are only printed in Render's **Logs**.

1. Make a free account at [resend.com](https://resend.com) and add your domain (**Domains → Add domain**). Resend shows a few DNS records to add where you bought the domain. Without your own domain, Resend only delivers to your own email address.
2. In Resend, make an API key (**API Keys → Create**).
3. In Render, open the **grimoire** service, go to **Environment**, and add `RESEND_API_KEY` (the key) and `EMAIL_FROM` (for example `Grimoire <help@yourdomain.com>`). Render restarts the service by itself.

Good to know about the free plan:

- The service goes to sleep after 15 minutes without visitors, and the next visit takes up to a minute to wake it. Pages you've opened before show their saved copy while it wakes (see below).
- The free database expires after a set time unless you upgrade it. Render shows the date on the database's page.

## GM plans and ads

GM accounts pay a monthly subscription through Stripe, with a 7-day free trial the first time. Player accounts are free and show one ad along the bottom of the screen. Both stay switched off until their settings above are filled in, so the app works the same without them.

- A GM without a running plan can still open their campaigns, encounters, notes, rules and dice, but can't change campaigns, encounters or characters until they subscribe. The button for that is under their book's title.
- GM accounts made before subscriptions existed are marked free (`users.free_gm`). To give an account away free, set that column to `true`.
- Stripe's checkout and billing pages handle the card details, so they never touch this server.

### Turning on GM plans (Stripe)

1. In the [Stripe dashboard](https://dashboard.stripe.com), add a product, "Grimoire GM plan", with a recurring price of $4.99 a month. Copy the price id (`price_…`).
2. **Developers → Webhooks → Add endpoint**: `https://your-address/api/billing/webhook`, with the events `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`. Copy its signing secret (`whsec_…`).
3. **Settings → Billing → Customer portal**: turn it on, and allow cancelling and updating the payment method. The app's "Manage plan" link opens it.
4. In Render, add `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` and `STRIPE_WEBHOOK_SECRET` to the **grimoire** service's **Environment**.

Use Stripe's test mode keys first and pay with the card `4242 4242 4242 4242`; switch to the live keys when it all works. Live mode has its own webhook, price and keys: make all three again there.

Sales tax: digital subscriptions are taxed in many US states and most countries. To have Stripe work it out, turn on **Stripe Tax** (**More → Tax**), add your business address and where you're registered to collect, set the price's tax behavior to exclusive, then add `STRIPE_AUTOMATIC_TAX=true` in Render. Checkout then asks for the GM's address and adds the tax.

### Turning on ads (Google AdSense)

1. Apply at [adsense.google.com](https://adsense.google.com) with the site's own domain (AdSense doesn't approve `.onrender.com` addresses), and set `APP_URL` to it.
2. Once approved, make a display ad unit and copy the publisher id (`ca-pub-…`) and the unit's slot id.
3. Add `ADSENSE_CLIENT` and `ADSENSE_SLOT` in Render. The server then serves `/ads.txt` for you.
4. In AdSense, **Privacy & messaging → European regulations**, make and publish Google's consent message. Google requires it to show ads to visitors in Europe and the UK, and it runs from AdSense itself, so nothing changes here.

## Safety

- **Sign-in limits:** each address gets 10 tries at logging in to one account every 15 minutes, 20 new accounts an hour, 5 reset emails an hour and 20 password resets every 15 minutes. Past that, the server says to wait.
- **Browser settings:** every answer tells the browser not to guess file types, not to show the site inside another site's frame and not to use the camera or microphone, and HTTPS visits are told to stay on HTTPS.
- **Deploys:** Render's health check (`/api/health`) also checks the database, and on a redeploy the old server finishes the requests it already has before it stops.

## Offline use

A bad connection at the table shouldn't stop anyone from looking up a rule or their own character.

- **The app itself** is kept on the device by a service worker (`client/public/sw.js`), so it opens with no connection. Pages wait at most 3 seconds for the network before opening the saved app.
- **Data** is saved on the device as you use it (`client/src/offline/`): rules you open or search for, your bookmarks, your campaigns and notes, your character list, and character sheets.
- **Saved ahead of time:** opening a campaign saves your characters' sheets, and opening a sheet or your bookmarks saves the full rules for your race, classes, feats, gear and bookmarked rules. So your class features are there even if you never opened them.
- **Slow connections:** if the server hasn't answered in 4 seconds, the saved copy is shown instead, and the next pages use their saved copies straight away until the server answers again.
- **Searching offline** looks through every rule saved on the device.
- A banner says when you're offline or looking at a saved copy, and when it was saved. Changes (damage, notes, bookmarks) need a connection.
- Live combat is never saved, because an old copy of a fight would be wrong.
- Logging out deletes the saved account data on that device. Saved rules are public, so they stay.

## Project layout

```
shared/world.js         world book page kinds, starter sections, and what players may see of a page
shared/money.js         gold, silver and copper
shared/dungeon.js       dungeon map rules: cleaning a saved map, finding a room, and what players may see
shared/pf1e/            Pathfinder math shared by the server and the client: races, classes, feats,
                        conditions, equipment, point buy, dice, monsters, mythic tiers, XP and leveling up,
                        and the character sheet itself
server/
  data/                 the rules library, its extra files and archetypes (gzipped NDJSON), the removed ids, and the OGL Section 15 notices
  src/
    index.js            starts the server (and sets up the database when SETUP_ON_START=true)
    app.js              Express app: routers, the built client, the error handler
    db/                 connection pool, migrations, rules loader, start-up setup, SQL files
    lib/                character build checks, sheet loader, invite codes, email, HTTP helpers
    middleware/auth.js  requireUser, optionalUser, requireAccount, requireMember, requireGM
    routes/             auth, campaigns, characters, encounters, maps, world, items, notes, rules, bookmarks
  test/                 node:test suites
client/
  public/               icons, app manifest, service worker
  src/
    api.js              talks to the API: login token, errors, saved copies
    auth/               login state and the protected-route wrapper
    books/              the player's, GM's and visitors' books and their ribbons
    components/Book.jsx the open book, its two-page spread and the cover
    campaign/           the campaign book: ribbon tabs and the combat strip
    combat/             the initiative and HP tracker
    map/                the dungeon map board, its room shapes and the GM's editor
    world/              the world book's pages, shops and item library
    items/              the homebrew item form and the item picker for loot and shops
    sheet/              the character sheet's spellbook, inventory and active effects
    creator/            the character creator's steps
    offline/            saved copies and the offline banner's state
    pages/              one file per screen
    styles.css          the book theme
```

## API

Every route starts with `/api`. Requests and responses are JSON.

- **🔒** means the route needs a login: send `Authorization: Bearer <token>` with the token from register or login.
- **GM account** and **Player account** mean the route only works for that kind of account (403 otherwise).
- **Member** means you must be in the campaign. **GM** means you must be its GM. **Owner/GM** means the character's player or the campaign's GM. A character that isn't in a campaign is only ever seen by its player.
- Errors come back as `{ "error": "message" }` with a 4xx or 5xx status.
- If you aren't in a campaign, its campaign, characters, encounters and notes answer **404**, not 403, so nobody can find out which ids exist.

### Accounts

| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/auth/register` | `{ username, email, password, accountType }` | `201 { token, user }`. `accountType` is `gm` or `player` and can't be changed. Username: 3–30 letters, numbers or underscores. Password: 8–72 characters |
| POST | `/auth/login` | `{ login, password }` (login is a username or email) | `{ token, user }`, or 401 |
| POST | `/auth/forgot-password` | `{ email }` | `202 { message }`, whether or not the email has an account. If it does, emails a reset link (at most one a minute) |
| POST | `/auth/reset-password` | `{ token, password }` (token is the part of the link after `#`) | `{ token, user }`: logged in with the new password. 400 if the link expired (after an hour) or was already used. Logs out every older login |
| GET | `/auth/me` 🔒 | | `{ user }`. Every `user` has `id`, `username`, `email` and `accountType`. GM accounts also have `plan: { free, status, endsAt, cancels, locked, trialDays }` |
| DELETE | `/auth/me` 🔒 | `{ password }` | `204`. Deletes the account and everything it made, and cancels a running GM plan. 403 if the password is wrong |
| GET | `/billing/config` | | `{ plan, ads, contact }`: the GM price and trial length, the AdSense ids and the support email. Each is `null` while not set |
| POST | `/billing/checkout` 🔒 GM | | `{ url }` of Stripe's checkout for the GM plan. 409 if a plan is already running |
| POST | `/billing/portal` 🔒 GM | | `{ url }` of Stripe's page for changing the card or cancelling |
| POST | `/billing/sync` 🔒 GM | | `204`. Reads the GM's subscription from Stripe straight away, used when they come back from checkout |
| POST | `/billing/webhook` | Stripe's signed event | `{ received: true }`. 400 if the signature doesn't match |
| GET | `/health` | | `{ ok: true }` |
| POST | `/client-errors` | `{ message, stack, page }` | `204`. The built app sends browser crashes here; they're printed in the server log (at most 30 a minute) |

### Campaigns

| Method | Path | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/campaigns` | 🔒 | | `{ campaigns }`: mine, with my role, the GM's name and the member count |
| POST | `/campaigns` | GM account | `{ name }` | `201 { campaign }`; I become its GM |
| POST | `/campaigns/join` | Player account | `{ inviteCode, characterId? }` | `{ campaign }`; `characterId` brings one of my characters that isn't in a campaign. Joining twice is fine |
| GET | `/campaigns/:id` | Member | | `{ campaign, members }`; only the GM gets `invite_code` |
| PATCH | `/campaigns/:id` | GM | `{ name }` | `{ campaign }` |
| POST | `/campaigns/:id/invite-code` | GM | | `{ inviteCode }`; the old code stops working |
| PATCH | `/campaigns/:id/leveling` | GM | `{ advancement?, xpSpeed?, playersLevelUp? }`: `milestone` or `xp`; `slow`, `medium` or `fast` | `{ leveling }` |
| POST | `/campaigns/:id/xp` | GM | `{ amount, characterId?, split? }` | `{ each, characters }`; one character, or the whole party (each gets `amount`, or with `split` it's divided). Negative takes XP away |
| POST | `/campaigns/:id/level-up` | GM | | `{ leveled, characters }`; gives each character a level to take. In an XP game, only those with enough XP. Skips anyone who already has one waiting |
| DELETE | `/campaigns/:id` | GM | | `204`; deletes its encounters and notes. Characters go back to their players |
| DELETE | `/campaigns/:id/members/:userId` | Member | | `204`; the GM removes a player, or a player leaves. Their characters go back to them and leave any fights |

### Characters

| Method | Path | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/characters` | 🔒 | | `{ characters }`: all of mine, each with `campaignId` and `campaignName` (null if not in a campaign) |
| POST | `/characters` | Player account | a build (see below) | `201 { character }` that isn't in a campaign yet |
| PATCH | `/characters/:id/campaign` | Owner | `{ campaignId }`, or `null` to take it out | `{ character }`; only into a campaign I play in. Leaving takes it out of any fight |
| GET | `/campaigns/:id/characters` | Member | | `{ characters }`: the party with race, classes, level, HP, AC and conditions |
| POST | `/campaigns/:id/characters` | Member | a build: `{ name, alignment, raceId, racialBonus, abilities, gestalt, classes, skills, feats, items }` | `201 { character }` at full HP |
| GET | `/characters/:id` | Member | | `{ character }` with its full computed `sheet` |
| PATCH | `/characters/:id` | Owner/GM | any of `{ name, alignment, str, dex, con, int, wis, cha }` | `{ character }`; ability scores give 409 while locked |
| PATCH | `/characters/:id/mythic-power` | Owner/GM | `{ used }`: uses of mythic power spent today, 0 for a new day | `{ mythic: { powerUsed, powerMax } }` |
| PATCH | `/characters/:id/hp` | Owner/GM | `{ damage }`, `{ heal }`, `{ hpCurrent }` or `{ hpTemp }` | `{ hp: { max, current, temp } }`; a fight's tracker updates too |
| PATCH | `/characters/:id/skills` | Owner/GM | `{ skills: { name: ranks } }` | `{ character }`. Fixes skill ranks without touching the rest of the build, locked or not. Checked like a build: no more ranks than the level in a skill, no more in all than the character has |
| PATCH | `/characters/:id/lock` | Owner/GM | `{ locked: true \| false }` | `{ statsLocked }` |
| PUT | `/characters/:id` | Owner/GM | a whole build, as for POST | `{ character }`; for retraining. 409 while locked. In a campaign a player can't raise the level this way (403) |
| GET | `/characters/:id/progress` | Member | | `{ progress, version }`: `level`, `xp`, `nextXp`, `levelsReady`, `canLevelUp` and the `reason` if not. Sheets check it every 5 seconds |
| POST | `/characters/:id/level-up` | Owner/GM | a whole build, one level higher | `{ character }`. No unlocking needed. 403 if the GM's rules don't allow it yet; 400 unless it's exactly one more level (+1 to an ability at every 4th level, nothing taken away). Damage taken carries over |
| DELETE | `/characters/:id` | Owner/GM | | `204` |

The build rules are in `server/src/lib/characterBuild.js` and `shared/pf1e/build.js`. A build's `choices.archetypes` is `{ classId: [archetype ids] }` (see `shared/pf1e/archetypes.js` and `server/src/lib/archetypes.js`), `choices.altTraits` lists alternate racial trait slugs, `choices.heritage` is a heritage key, and `choices.racialBonus2` is the second +2 from Dual Talent (see `shared/pf1e/racialTraits.js`). Its `choices.mythic` is `null`, or `{ path, tierLevels, feature, abilities, boosts }`, where `tierLevels` is the level each tier was gained at, like `[5, 5]` (see `shared/pf1e/mythic.js`).

### Encounters

| Method | Path | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/campaigns/:id/encounters/active?since=<version>` | Member | | `{ encounter, version }` for the running fight (or `encounter: null`); **304** if nothing changed since `version`. Players see hidden HP as a word and no monster AC |
| GET | `/encounters` | GM account | | `{ encounters }`: every fight I've made, prepared ones (`campaignId: null`) first, each with `campaignName` |
| POST | `/encounters` | GM account | `{ name }` | `201 { encounter }` prepared ahead of time, in no campaign. Monsters can be added; characters and starting need a campaign |
| GET | `/campaigns/:id/encounters` | GM | | `{ encounters }`: running first, then drafts, then ended |
| POST | `/campaigns/:id/encounters` | GM | `{ name }` | `201 { encounter }` as a draft |
| GET | `/encounters/:id` | GM | | `{ encounter }` with combatants in turn order. A prepared one is only for the GM who made it |
| PATCH | `/encounters/:id` | GM | `{ name?, status?, campaignId? }`: `active` starts, `ended` ends, `draft` resets; `campaignId` moves a fight that isn't running into one of my campaigns, or back with `null` | `{ encounter }`; 409 if another fight is already running, 400 to start one with no campaign |
| DELETE | `/encounters/:id` | GM | | `204` |
| POST | `/encounters/:id/combatants` | GM | `{ monsterId, count? }`, `{ characterId }` or `{ party: true }`; optional `{ initiative }` | `201 { encounter }`; initiative is rolled unless given |
| POST | `/encounters/:id/next-turn` | GM, or the player whose turn it is | `{ expectCurrent? }` | `{ encounter }`; conditions tick down. 409 if the turn already moved on (stops double taps) |
| PATCH | `/combatants/:id` | GM | any of `{ initiative, name, armorClass, hpHidden, hpCurrent, hpMax, damage, heal }` | `{ encounter }`; a character's HP is saved to their sheet |
| DELETE | `/combatants/:id` | GM | | `{ encounter }`; the turn passes on if it was theirs |
| POST | `/characters/:id/conditions` | Owner or GM | `{ name, rounds? }` | `{ message, character }`. `message` says when fear or fatigue got worse |
| DELETE | `/characters/:id/conditions/:conditionId` | Owner or GM | | `{ character }` |
| GET | `/combatants/:id/concentration` | GM, or the character's player | | `{ casting: [{ label, cl, bonus, combatCasting }] }` |
| POST | `/combatants/:id/concentration` | GM, or the character's player | `{ casting?, situation, spellLevel, number? }` | `{ roll, bonus, dc, total, success, message }`. `number` is the damage, grappler's CMB or DC for situations that need one |
| POST | `/combatants/:id/conditions` | GM, or the character's owner | `{ name, rounds? }` (no rounds = until removed) | `201 { encounter }` |
| DELETE | `/conditions/:id` | GM, or the character's owner | | `{ encounter }` |

### Notes

Each person only ever sees their own notes. The same four routes work at `/notes` for personal notes that aren't in any campaign (any logged-in account).

| Method | Path | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/campaigns/:id/notes` | Member | | `{ notes }`, most recently edited first |
| POST | `/campaigns/:id/notes` | Member | `{ title, body? }` | `201 { note }` |
| PATCH | `/campaigns/:id/notes/:noteId` | Member | `{ title?, body? }` | `{ note }` |
| DELETE | `/campaigns/:id/notes/:noteId` | Member | | `204` |

### Money, loot and identifying

Items in requests are `{ homebrewId }` (the campaign's library), `{ useId }` (a core potion, wand or alchemical item), `{ equipmentKey, material }` (core armor or a weapon, with an optional material from `shared/pf1e/materials.js`), `{ magicKey }` (a core worn magic item from `shared/pf1e/magicItems.js`), `{ entryId }` (any item in the rules library; search them with `GET /rules/item-catalog?q=&group=`), or `{ item }` (a whole item, checked by `shared/pf1e/homebrew.js`).

| Method | Path | Who | Body | Returns |
|---|---|---|---|---|
| PATCH | `/characters/:id/purse` | Owner or GM | `{ purseCp }` | `{ purseCp }`, in copper pieces |
| POST | `/characters/:id/loot` | Owner or GM | an item, `quantity?`, `identified?` | `{ message, character }`. It goes on if its slot is free. Only the GM can give `homebrewId` items or `identified: false` mystery items |
| POST | `/characters/:id/items/:itemId/identify` | GM | | `{ message, character }` |
| POST | `/characters/:id/items/:itemId/equip` | Owner or GM | `{ equipped, at? }` | `{ character }`. `at` is a slot from `shared/pf1e/slots.js`, like `ring2` or `main-hand`; left out, the first free one. Whatever was there comes off (a weapon stays ready, out of hand) |
| PATCH | `/characters/:id/items/:itemId` | Owner or GM | `{ quantity }` for gear, or `{ enhancement?, material? }` for a weapon, armor or shield | `{ character }` |
| GET | `/characters/:id/progress` | Member | | `{ progress, version, sheetVersion }`; `sheetVersion` changes whenever anything on the sheet does |
| GET | `/campaigns/:id/items` | GM | | `{ items }`: the homebrew library |
| POST | `/campaigns/:id/items` | GM | `{ item }` | `201 { item }` |
| PUT | `/campaigns/:id/items/:itemId` | GM | `{ item }` | `{ item }`. Copies already handed out or on shelves stay as they were |
| DELETE | `/campaigns/:id/items/:itemId` | GM | | `204` |

Players see an unidentified item as `{ id, name, category, quantity, usable }`, where `name` is its mystery name.

### World book

Every route is under `/campaigns/:id/world`. Players get only shown pages, shown sections with text in them, and relations to pages they can see; anything else answers **404**.

| Method | Path | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/` | Member | | `{ tabs: [{ id, name, pages }] }` |
| GET | `/pages/:pageId` | Member | | `{ page }` with `blocks`, `links`, an NPC's `character` (GM) and a shop's `shop: { items, sales }` (sales for the GM) |
| GET | `/pages/:pageId/deals?characterId=` | Member | | `{ customer, deals: [{ stockId, priceCp, pct, off, haggle }] }`: what everything costs that character |
| POST | `/stock/:stockId/buy` | Member | `{ characterId, quantity? }` | `{ page, message, purseCp, deals }` at that character's price. **409** if it's sold out or too dear |
| POST | `/stock/:stockId/haggle` | Member | `{ characterId }` | `{ message, deals }`. **409** if the shop doesn't haggle or they already tried |
| POST | `/tabs` | GM | `{ name }` or `{ starter: true }` | `201 { tabs }` |
| PATCH | `/tabs/:tabId` | GM | `{ name?, move? }` | `204` |
| DELETE | `/tabs/:tabId` | GM | | `204`; its pages go too |
| POST | `/pages` | GM | `{ tabId, title, kind }` | `201 { page }`, hidden, with the starting sections for its kind |
| POST | `/npcs` | GM | a character build, `tabId` or `pageId` | `201 { page, characterId }` |
| PATCH | `/pages/:pageId` | GM | `{ title?, kind?, visible?, tabId?, move? }` | `{ page }` |
| DELETE | `/pages/:pageId` | GM | | `204`; an NPC's sheet goes too |
| POST | `/pages/:pageId/blocks` | GM | `{ heading?, body?, visible? }` | `201 { page }` |
| PATCH / DELETE | `/blocks/:blockId` | GM | `{ heading?, body?, visible?, move? }` | `{ page }` |
| POST | `/pages/:pageId/links` | GM | `{ toPageId, label? }` | `201 { page }` |
| DELETE | `/links/:linkId?page=<pageId>` | GM | | `{ page }` |
| POST | `/pages/:pageId/stock` | GM | an item, `priceCp?`, `stock?` | `201 { page }`. `stock: null` means plenty |
| PATCH / DELETE | `/stock/:stockId` | GM | `{ priceCp?, stock?, discount? }` | `{ page }` |
| PATCH | `/pages/:pageId/shop` | GM | `{ discount?, haggle? }` | `{ page }`. `haggle` is `{ skill, dc, pct }`, or `null` for no haggling |
| PUT / DELETE | `/pages/:pageId/customers/:characterId` | GM | `{ discount, permanent? }` | `{ page }` |
| POST | `/pages/:pageId/haggles/reset` | GM | | `{ page }`: everyone can haggle again |

### Dungeon maps

A map's squares are names like `"3,4"` on a 48 by 32 grid. `data` is `{ floor, features, revealed }`: floor squares, things (`{ x, y, kind, label?, encounterId? }`) and the squares players can see.

| Method | Path | Who | Body | Returns |
|---|---|---|---|---|
| GET | `/campaigns/:id/maps/shown?since=<version>` | Member | | `{ map, version }` for the map the GM is showing (or `map: null`); **304** if nothing changed. Players get only revealed squares, the things they may see, and `openings` (hidden floor next to revealed floor) |
| GET | `/campaigns/:id/maps` | GM | | `{ maps }` without their squares, newest first |
| POST | `/campaigns/:id/maps` | GM | `{ name }` | `201 { map }`, blank |
| GET | `/campaigns/:id/maps/:mapId` | GM | | `{ map }` |
| PATCH | `/campaigns/:id/maps/:mapId` | GM | `{ name?, data?, shown? }` | `{ map }`. `shown: true` stops showing any other map. Fight markers keep only fights in this campaign |
| DELETE | `/campaigns/:id/maps/:mapId` | GM | | `204` |

### Rules library

No login needed. Rule ids contain slashes and colons (like `pf1e:crb:spells/fireball`), and everything after `/entries/` or `/bookmarks/` is the id.

| Method | Path | Who | Returns |
|---|---|---|---|
| GET | `/rules/search?q=&kind=&book=&tag=&limit=&offset=` | Anyone | `{ results, total, limit, offset }`. With no `q`, lists everything that fits the filters A to Z. Feats include their `prerequisites`. Exact name matches first, then names that start with the search, then the best text matches. `tag` can repeat, like `tag=list:wizard&tag=level:1`. `limit` 1–100, default 25 |
| GET | `/rules/filters` | Anyone | `{ kinds, books, spellLists }`, each with counts |
| GET | `/rules/find?kind=&name=&classId=` | Anyone | `{ id, anchor? }` for something named on a sheet. `kind` is `skill`, `condition`, `spell`, `class-feature` or `any`. A class feature gives its class and the `anchor` of its heading when it has no entry of its own. **404** if nothing matches |
| GET | `/rules/entries/:id` | Anyone | `{ entry }` with its text, stats, parent, children, attribution, and `bookmarked` (false for visitors) |
| GET | `/rules/character-options` | Anyone | the races (each with its `alternates` and their rules text, and its `heritages`), classes, equipment and mythic paths (with their features and path abilities) the character creator offers |
| GET | `/bookmarks` | 🔒 | `{ bookmarks }`, newest first |
| PUT | `/bookmarks/:entryId` | 🔒 | `{ bookmarked: true }`; doing it twice is fine |
| DELETE | `/bookmarks/:entryId` | 🔒 | `204` |

## Rules content and license

The library holds Pathfinder Roleplaying Game rules from the core-line rulebooks, released as Open Game Content under the [Open Game License 1.0a](https://paizo.com/pathfinder/compatibility/ogl). It doesn't include setting material or Paizo Product Identity.

`server/data/pf1e-class-options.ndjson.gz` adds every class option the main file lacks, about 1,580 in all: the 24 bloodrager bloodlines and 47 warpriest blessings, and from Paizo's other books 30 sorcerer bloodlines, 19 oracle mysteries and 35 curses, 72 domains and subdomains, 19 inquisitions, 22 cavalier orders, 25 witch patrons and 9 unique patrons, 56 hexes, 123 rage powers, 200 rogue talents, 116 discoveries, 135 wild talents, magus arcana, exploits, ninja and mesmerist tricks, ki powers, mercies, combat styles, disciplines, spirits, schools and more. Rules that no pick uses yet are there too, to read: bard masterpieces, ranger traps, advanced armor and weapon training, hunter animal focuses, monk vows, variant channeling and others. Each is under a list named for what it holds (Witch Hexes, with major and grand hexes in lists of their own), with its book and page, and every book has its Section 15 notice. They were gathered from the Archives of Nethys like the archetypes below, with the setting taken out the same way: lists of gods are left out, gods and places in the text get plain words, and options named for them were renamed (the Godclaw blessing and mystery are the Five Laws, the Harrow bloodline is Fortune-Card, the elemental lords' rage powers are the Earth, Air, Water and Fire Lord's, and each god's Faithful combat style is named for what the god stands for). The server adds or updates them on every start.

The `server/data/pf1e-extra-*.ndjson.gz` files add the rest of Paizo's rules the main file lacks, gathered from the Archives of Nethys the same way: about 2,000 feats (with their types and prerequisites, so the creator's feat list offers them), 1,000 spells (with their class lists and levels, so spellbooks offer them), 1,700 traits, 92 prestige classes (with their level tables, so the creator and Level up offer them), 3,700 magic items and pieces of equipment (with prices, slots and weapon and armor stats, so the shop catalog sells them), 1,440 monsters and NPCs (with the numbers the bestiary and encounters use), 370 afflictions, haunts, traps, monster templates and races, 1,300 rules sections (Pathfinder Unchained's variant rules, Ultimate Intrigue, Horror Adventures, Occult Adventures, Ultimate Wilderness, Planar Adventures and the rest of the GameMastery Guide, each under its section), companions, evolutions, familiars, mythic monsters and 81 occult rituals. Adventure characters with their own names (AoN's "unique" monsters) are left out, since they're the setting's people rather than rules. Setting names are said plainly: a regional trait needs "your homeland", a religion trait "your deity", a faction trait "your faction", and the people and places of Paizo's adventures become words like "your hometown" or "a local ranger". Every name from Paizo's setting was then looked up and taken out of all of these files and the archetypes: gods become "a deity", places "a distant land", its people and groups "a legendary figure" or "an organization", and its months and holidays plain words. Entries named for them were renamed (the Golden Legionnaire prestige class is the Imperial Legionnaire, Baba Yaga's Besom is the Hero's Besom). Ids stayed the same, so saved characters keep their picks. The setting's named gods, demon lords and characters with stat blocks, and its named artifacts, 57 in all, were taken out; their ids are in `pf1e-removed.json`, and the server deletes them on start unless an encounter or a character still uses one. The few main-file entries that named the setting (the background generator's gods, some religion traits) have plain copies in `pf1e-extra-fixes.ndjson.gz`, which load over them. The same file puts back the numbers in about 200 main-file entries whose formulas had been replaced with "X" ("X times per day", "DC X"), using the books' own text from the Archives of Nethys. Names from public-domain stories and myth that Paizo borrowed (Cthulhu, Yog-Sothoth, Mammon) stay. The server keeps a note of which version of each file it loaded (the `seed_versions` table) and only reads a file again when it changes, so restarts stay quick.

`server/data/pf1e-archetypes.ndjson.gz` adds the archetypes from Paizo's smaller books (Player Companion, Campaign Setting, Adventure Path and others), and fills in the features of archetypes the main file only has an introduction for. They were gathered from the Archives of Nethys. The server adds or updates them on every start, so changing that file reaches a database that's already loaded. Paizo's setting has been taken out of every archetype: descriptions that named its places, gods, peoples or groups were cut or reworded, archetypes named after them were renamed (Aldori Defender is Dueling Defender), and the rules were kept whole. The source line under each archetype still names its book, as the license requires.

- Every entry stores its own attribution, and the rules page shows it under the entry.
- The full Section 15 copyright notices are in `server/data/pf1e-section15.json`.

Grimoire is an unofficial fan project, not published, endorsed or approved by Paizo Inc. "Pathfinder" is a trademark of Paizo Inc.
