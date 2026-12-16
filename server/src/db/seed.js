import bcrypt from 'bcrypt';

/** Every demo account uses this password. */
export const DEMO_PASSWORD = 'grimoire123';

// The rules library entries the demo characters and encounter use.
const RULES = {
  'races/human': 'pf1e:crb:races/humans',
  'races/elf': 'pf1e:crb:races/elves',
  'classes/fighter': 'pf1e:crb:classes/fighter',
  'classes/wizard': 'pf1e:crb:classes/wizard',
  'feats/power-attack': 'pf1e:crb:feats/power-attack',
  'feats/cleave': 'pf1e:crb:feats/cleave',
  'feats/improved-initiative': 'pf1e:crb:feats/improved-initiative',
  'feats/iron-will': 'pf1e:crb:feats/iron-will',
  'feats/toughness': 'pf1e:crb:feats/toughness',
  'feats/combat-casting': 'pf1e:crb:feats/combat-casting',
  'equipment/longsword': 'pf1e:crb:rules/equipment/weapons/weapon-descriptions/longsword',
  'equipment/quarterstaff': 'pf1e:crb:rules/equipment/weapons/weapon-descriptions/quarterstaff',
  'equipment/breastplate': 'pf1e:crb:rules/equipment/armor/armor-descriptions/breastplate',
  'equipment/heavy-steel-shield': 'pf1e:crb:rules/equipment/armor/armor-descriptions/shield/heavy-steel',
  'monsters/goblin': 'pf1e:b1:monsters/goblin',
};
const id = (key) => RULES[key];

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
  const { rows: found } = await client.query('SELECT id FROM rule_entries WHERE id = ANY($1)', [Object.values(RULES)]);
  const missing = Object.values(RULES).filter((ruleId) => !found.some((r) => r.id === ruleId));
  if (missing.length) {
    throw new Error(`The rules library needs to be loaded first. Missing: ${missing.join(', ')}`);
  }

  await client.query('BEGIN');
  try {
    await client.query('TRUNCATE users, campaigns RESTART IDENTITY CASCADE');

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const users = {};
    for (const [username, email, account_type] of [
      ['gm_demo', 'gm@example.com', 'gm'],
      ['aria', 'aria@example.com', 'player'],
      ['corwin', 'corwin@example.com', 'player'],
    ]) {
      users[username] = await insert(client, 'users', { username, email, account_type, password_hash: passwordHash });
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
    // A personal note that isn't part of any campaign.
    await insert(client, 'notes', {
      user_id: users.aria.id, title: 'Character ideas',
      body: 'A half-orc cleric who used to be a smuggler.',
    });

    // A fight the GM has set up but not started.
    const encounter = await insert(client, 'encounters', {
      campaign_id: campaign.id, gm_id: users.gm_demo.id, name: 'Coast road ambush',
    });
    for (const [name, initiative] of [['Goblin 1', 17], ['Goblin 2', 9]]) {
      await insert(client, 'combatants', {
        encounter_id: encounter.id, monster_id: id('monsters/goblin'), name, initiative,
        hp_current: 6, hp_max: 6, armor_class: 16,
      });
    }

    // A fight the GM is preparing ahead of time, not yet in any campaign.
    const prepared = await insert(client, 'encounters', { gm_id: users.gm_demo.id, name: 'Goblin warband (prepared)' });
    for (const [name, initiative] of [['Goblin 1', 14], ['Goblin 2', 11], ['Goblin 3', 6]]) {
      await insert(client, 'combatants', {
        encounter_id: prepared.id, monster_id: id('monsters/goblin'), name, initiative,
        hp_current: 6, hp_max: 6, armor_class: 16,
      });
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
  log(`Seeded 3 demo users (password "${DEMO_PASSWORD}"), 1 campaign, 2 characters, 3 notes and 2 encounters`);
}
