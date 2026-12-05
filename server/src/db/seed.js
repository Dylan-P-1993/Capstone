import bcrypt from 'bcrypt';

/** Every demo account uses this password. */
export const DEMO_PASSWORD = 'grimoire123';

const ATTRIBUTION =
  'Pathfinder Roleplaying Game Core Rulebook. © 2009, Paizo Publishing, LLC; Author: Jason Bulmahn. Used under the Open Game License v1.0a.';
const BESTIARY_ATTRIBUTION =
  'Pathfinder Roleplaying Game Bestiary. © 2009, Paizo Publishing, LLC; Author: Jason Bulmahn. Used under the Open Game License v1.0a.';

/** Basic rules entries the demo characters need. The full rules library will replace them later. */
const STARTER_RULES = [
  ['races/human', 'race', 'Human', 'Humans get +2 to one ability score of their choice, a bonus feat, and an extra skill rank each level.'],
  ['races/elf', 'race', 'Elf', 'Elves get +2 Dexterity, +2 Intelligence and –2 Constitution, low-light vision, and keen senses.'],
  ['classes/fighter', 'class', 'Fighter', 'A master of arms and armor with bonus combat feats.', { hitDie: 10, skillRanks: 2, bab: 'full', goodSaves: ['fort'], bonusFeatLevels: [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20] }],
  ['classes/wizard', 'class', 'Wizard', 'A scholar of arcane magic who prepares spells from a spellbook.', { hitDie: 6, skillRanks: 2, bab: 'half', goodSaves: ['will'], bonusFeatLevels: [5, 10, 15, 20] }],
  ['feats/power-attack', 'feat', 'Power Attack', 'Trade melee attack bonus for damage.'],
  ['feats/cleave', 'feat', 'Cleave', 'Make an additional attack if the first one hits.'],
  ['feats/improved-initiative', 'feat', 'Improved Initiative', '+4 bonus on initiative checks.'],
  ['feats/iron-will', 'feat', 'Iron Will', '+2 bonus on Will saves.'],
  ['feats/toughness', 'feat', 'Toughness', '+3 hit points, plus 1 per Hit Die beyond 3.'],
  ['feats/combat-casting', 'feat', 'Combat Casting', '+4 bonus on concentration checks to cast defensively.'],
  ['equipment/longsword', 'item', 'Longsword', 'One-handed martial melee weapon. 1d8, 19–20/×2, slashing.'],
  ['equipment/quarterstaff', 'item', 'Quarterstaff', 'Two-handed simple melee weapon. 1d6/1d6, ×2, bludgeoning.'],
  ['equipment/breastplate', 'item', 'Breastplate', 'Medium armor. +6 armor bonus, max Dex +3, armor check penalty –4.'],
  ['equipment/heavy-steel-shield', 'item', 'Heavy steel shield', '+2 shield bonus, armor check penalty –2.'],
  ['conditions/shaken', 'condition', 'Shaken', '–2 penalty on attack rolls, saving throws, skill checks and ability checks.'],
].map(([path, kind, name, summary, data = {}]) => ({
  id: `pf1e:crb:${path}`, kind, name, summary, data, source: 'Core Rulebook', attribution: ATTRIBUTION,
}));

STARTER_RULES.push({
  id: 'pf1e:b1:creatures/goblin', kind: 'creature', name: 'Goblin', source: 'Bestiary', attribution: BESTIARY_ATTRIBUTION,
  summary: 'CR 1/3. Small humanoid (goblinoid). A cruel, cowardly raider that loves fire.',
  data: { cr: '1/3', hp: 6, ac: 16, initiative: 6 },
});

const id = (path) => `pf1e:crb:${path}`;

/** Inserts one row and returns it. */
async function insert(client, table, row) {
  const cols = Object.keys(row);
  const { rows } = await client.query(
    `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    Object.values(row),
  );
  return rows[0];
}

/** Fills the database with demo users, a campaign, characters, notes and an encounter. Clears the old demo data first, so it's safe to run again. */
export async function seed(client, log = console.log) {
  await client.query('BEGIN');
  try {
    await client.query('TRUNCATE users, campaigns RESTART IDENTITY CASCADE');

    for (const r of STARTER_RULES) {
      await client.query(
        `INSERT INTO rule_entries (id, game_system, kind, name, source_book, license_id, attribution, summary, body_html, data)
         VALUES ($1, 'pf1e', $2, $3, $4, 'OGL-1.0a', $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [r.id, r.kind, r.name, r.source, r.attribution, r.summary, `<p>${r.summary}</p>`, r.data],
      );
    }

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const users = {};
    for (const [username, email] of [
      ['gm_demo', 'gm@example.com'],
      ['aria', 'aria@example.com'],
      ['corwin', 'corwin@example.com'],
    ]) {
      users[username] = await insert(client, 'users', { username, email, password_hash: passwordHash });
    }

    const campaign = await insert(client, 'campaigns', {
      name: 'The Sunken Crown', invite_code: 'RAVEN-7Q2K', gm_id: users.gm_demo.id,
    });
    await insert(client, 'campaign_members', { campaign_id: campaign.id, user_id: users.gm_demo.id, role: 'gm' });
    await insert(client, 'campaign_members', { campaign_id: campaign.id, user_id: users.aria.id, role: 'player' });
    await insert(client, 'campaign_members', { campaign_id: campaign.id, user_id: users.corwin.id, role: 'player' });

    // Level 3 human fighter. HP: 22 from levels, +6 from Con, +3 from Toughness = 31.
    const brannoc = await insert(client, 'characters', {
      campaign_id: campaign.id, user_id: users.aria.id, name: 'Brannoc Ashvale',
      race_id: id('races/human'), racial_bonus: 'str', alignment: 'NG',
      str: 16, dex: 13, con: 14, int: 10, wis: 12, cha: 8, hp_current: 31,
    });
    await insert(client, 'character_classes', { character_id: brannoc.id, class_id: id('classes/fighter'), levels: 3 });
    for (const [skill_name, ranks] of [['Climb', 3], ['Intimidate', 3], ['Survival', 3]]) {
      await insert(client, 'character_skills', { character_id: brannoc.id, skill_name, ranks });
    }
    for (const feat of ['power-attack', 'cleave', 'improved-initiative', 'iron-will', 'toughness']) {
      await insert(client, 'character_feats', { character_id: brannoc.id, feat_id: id(`feats/${feat}`) });
    }
    await insert(client, 'character_items', {
      character_id: brannoc.id, entry_id: id('equipment/longsword'), name: 'Longsword', category: 'weapon',
      damage_dice: '1d8', crit: '19–20/×2', attack_ability: 'str',
    });
    await insert(client, 'character_items', {
      character_id: brannoc.id, entry_id: id('equipment/breastplate'), name: 'Breastplate', category: 'armor',
      armor_bonus: 6, max_dex: 3, armor_check: -4,
    });
    await insert(client, 'character_items', {
      character_id: brannoc.id, entry_id: id('equipment/heavy-steel-shield'), name: 'Heavy steel shield', category: 'shield',
      armor_bonus: 2, armor_check: -2,
    });

    // Level 3 elf wizard. HP: 14 from levels, no Con bonus.
    const ysolde = await insert(client, 'characters', {
      campaign_id: campaign.id, user_id: users.corwin.id, name: 'Ysolde Fenwick',
      race_id: id('races/elf'), alignment: 'CG',
      str: 8, dex: 14, con: 12, int: 17, wis: 12, cha: 10, hp_current: 14,
    });
    await insert(client, 'character_classes', { character_id: ysolde.id, class_id: id('classes/wizard'), levels: 3 });
    for (const [skill_name, ranks] of [
      ['Knowledge (arcana)', 3], ['Knowledge (planes)', 3], ['Knowledge (history)', 3],
      ['Spellcraft', 3], ['Linguistics', 3], ['Perception', 3],
    ]) {
      await insert(client, 'character_skills', { character_id: ysolde.id, skill_name, ranks });
    }
    for (const feat of ['combat-casting', 'improved-initiative']) {
      await insert(client, 'character_feats', { character_id: ysolde.id, feat_id: id(`feats/${feat}`) });
    }
    await insert(client, 'character_items', {
      character_id: ysolde.id, entry_id: id('equipment/quarterstaff'), name: 'Quarterstaff', category: 'weapon',
      damage_dice: '1d6', crit: '×2', attack_ability: 'str', two_handed: true,
    });

    await insert(client, 'notes', {
      campaign_id: campaign.id, user_id: users.gm_demo.id, title: 'Session 1 prep',
      body: 'Goblins ambush the party on the coast road. The chieftain carries half of the crown map.',
    });
    await insert(client, 'notes', {
      campaign_id: campaign.id, user_id: users.aria.id, title: 'Leads',
      body: 'Ask the harbormaster about the ship that sank with the crown.',
    });

    // A fight the GM has set up but not started.
    const encounter = await insert(client, 'encounters', { campaign_id: campaign.id, name: 'Coast road ambush' });
    for (const [name, initiative] of [['Goblin 1', 17], ['Goblin 2', 9]]) {
      await insert(client, 'combatants', {
        encounter_id: encounter.id, monster_id: 'pf1e:b1:creatures/goblin', name, initiative,
        hp_current: 6, hp_max: 6, armor_class: 16,
      });
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
  log(`Seeded 3 demo users (password "${DEMO_PASSWORD}"), 1 campaign, 2 characters, 2 notes and 1 encounter`);
}
