import { useState } from 'react';
import { BONUS_STATS, BONUS_TYPES, ITEM_SPELLS, USE_KINDS, USE_VERBS, cleanItem } from '../../../shared/pf1e/homebrew.js';
import { copperToGold, goldToCopper } from '../../../shared/money.js';
import MaterialSelect from './MaterialSelect.jsx';
import PriceByRules from './PriceByRules.jsx';
import { SLOT_KINDS } from '../../../shared/pf1e/slots.js';

const KINDS = [['weapon', 'Weapon'], ['armor', 'Armor'], ['shield', 'Shield'], ['gear', 'Gear or magic item']];

/** The form's own copy of an item, with numbers as text so half-typed values don't jump around. */
function toForm(item) {
  const u = item?.customUse;
  return {
    name: item?.name ?? '', category: item?.category ?? 'gear', description: item?.description ?? '', unknownName: item?.unknownName ?? '',
    price: item?.priceCp != null ? copperToGold(item.priceCp) : '0', enhancement: String(item?.enhancement ?? 0),
    damageDice: item?.damageDice ?? '1d8', crit: item?.crit ?? '×2', ranged: Boolean(item?.ranged), twoHanded: Boolean(item?.twoHanded),
    attackAbility: item?.attackAbility ?? '', armorBonus: String(item?.armorBonus ?? 1), armorCheck: String(item?.armorCheck ?? 0),
    maxDex: item?.maxDex == null ? '' : String(item.maxDex), material: item?.material ?? '', slot: item?.slot ?? '', bonuses: (item?.bonuses ?? []).map((b) => ({ ...b, value: String(b.value) })),
    useKind: !u ? '' : u.spell ? 'spell' : u.thrown ? 'thrown' : u.lasting ? 'lasting' : 'note',
    verb: u?.verb ?? 'Drink', spell: u?.spell ?? 'cure-light-wounds', cl: String(u?.cl ?? 1),
    dice: u?.thrown?.dice ?? '1d6', damageKind: u?.thrown?.kind ?? 'fire', note: u?.note ?? u?.lasting?.note ?? '',
    duration: u?.lasting?.duration ?? '1 hour', charges: item?.charges == null ? '' : String(item.charges),
    pounds: item?.pounds == null ? '' : String(item.pounds),
  };
}

/** The item the server wants, from the form. */
function fromForm(f) {
  const use = {
    spell: { verb: f.verb, spell: f.spell, cl: Number(f.cl) },
    thrown: { thrown: { dice: f.dice || null, kind: f.damageKind }, note: f.note },
    lasting: { verb: f.verb, lasting: { note: f.note, duration: f.duration } },
    note: { verb: f.verb, note: f.note },
  }[f.useKind] ?? null;
  return {
    name: f.name, category: f.category, description: f.description, unknownName: f.unknownName,
    priceCp: goldToCopper(f.price) ?? -1, enhancement: Number(f.enhancement || 0),
    damageDice: f.damageDice, crit: f.crit, ranged: f.ranged, twoHanded: f.twoHanded, attackAbility: f.attackAbility || undefined,
    armorBonus: f.armorBonus, armorCheck: f.armorCheck, maxDex: f.maxDex, material: f.category === 'gear' ? undefined : f.material || undefined,
    slot: f.category === 'gear' ? f.slot || undefined : undefined,
    bonuses: f.bonuses.map((b) => ({ ...b, value: Number(b.value) })),
    customUse: use, charges: f.charges, pounds: f.pounds === '' ? undefined : f.pounds,
  };
}

/**
 * Makes or changes a homebrew item: what kind it is, its numbers, bonuses while worn, how it's used,
 * its price and the name players see before it's identified. onSave gets the checked item.
 */
export default function ItemForm({ item, onSave, onCancel, busy, saveLabel = 'Save item' }) {
  const [f, setF] = useState(() => toForm(item));
  const [problem, setProblem] = useState(null);
  const set = (changes) => setF((x) => ({ ...x, ...changes }));
  const field = (key) => ({ value: f[key], onChange: (e) => set({ [key]: e.target.value }) });
  const setBonus = (i, changes) => set({ bonuses: f.bonuses.map((b, n) => (n === i ? { ...b, ...changes } : b)) });

  const submit = (e) => {
    e.preventDefault();
    const { item: checked, problem: wrong } = cleanItem(fromForm(f));
    if (wrong) {
      setProblem(f.price && goldToCopper(f.price) === null ? 'Type the price in gold pieces, like 12 or 0.5.' : wrong);
      return;
    }
    setProblem(null);
    onSave(checked);
  };

  return (
    <form className="item-form" onSubmit={submit}>
      <div className="item-form-row">
        <label>Name<input {...field('name')} maxLength={100} placeholder="Like Frostbite Axe" required autoFocus /></label>
        <label>Kind
          <select {...field('category')}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        <label className="short">Price (gp)<input {...field('price')} inputMode="decimal" /></label>
        <label className="short">Weight (lb.)<input {...field('pounds')} inputMode="decimal" placeholder="0" /></label>
      </div>

      {f.category === 'weapon' && (
        <div className="item-form-row">
          <label className="short">Damage<input {...field('damageDice')} placeholder="1d8" /></label>
          <label className="short">Critical<input {...field('crit')} placeholder="19–20/×2" /></label>
          <label className="short">Enhancement<input type="number" min="-5" max="10" {...field('enhancement')} /></label>
          <label>Attacks with
            <select {...field('attackAbility')}>
              <option value="">{f.ranged ? 'Dexterity (ranged)' : 'Strength'}</option>
              <option value="str">Strength</option>
              <option value="dex">Dexterity</option>
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={f.ranged} onChange={(e) => set({ ranged: e.target.checked })} /> Ranged</label>
          {!f.ranged && <label className="check"><input type="checkbox" checked={f.twoHanded} onChange={(e) => set({ twoHanded: e.target.checked })} /> Two-handed</label>}
          <MaterialSelect category="weapon" value={f.material} onChange={(material) => set({ material: material || '' })} />
        </div>
      )}
      {(f.category === 'armor' || f.category === 'shield') && (
        <div className="item-form-row">
          <label className="short">{f.category === 'armor' ? 'Armor' : 'Shield'} bonus<input type="number" min="0" max="20" {...field('armorBonus')} /></label>
          <label className="short">Enhancement<input type="number" min="-5" max="10" {...field('enhancement')} /></label>
          <label className="short">Max Dex<input type="number" min="0" max="20" {...field('maxDex')} placeholder="None" /></label>
          <label className="short">Check penalty<input type="number" min="-20" max="0" {...field('armorCheck')} /></label>
          <MaterialSelect category={f.category} value={f.material} onChange={(material) => set({ material: material || '' })} />
        </div>
      )}

      {f.category === 'gear' && (
        <div className="item-form-row">
          <label>Worn on
            <select {...field('slot')}>
              <option value="">Not worn, or anywhere</option>
              {Object.entries(SLOT_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
      )}
      <fieldset className="item-bonuses">
        <legend>Bonuses while worn or wielded</legend>
        {f.bonuses.map((b, i) => (
          <div className="item-form-row" key={i}>
            <select aria-label="Bonus to" value={b.stat} onChange={(e) => setBonus(i, { stat: e.target.value })}>
              {Object.entries(BONUS_STATS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select aria-label="Bonus type" value={b.type} onChange={(e) => setBonus(i, { type: e.target.value })}>
              {BONUS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <input aria-label="Amount" type="number" className="count" value={b.value} onChange={(e) => setBonus(i, { value: e.target.value })} />
            <button type="button" className="chip-x" aria-label="Remove this bonus" onClick={() => set({ bonuses: f.bonuses.filter((_, n) => n !== i) })}>×</button>
          </div>
        ))}
        {f.bonuses.length < 8 && (
          <button type="button" className="link-button" onClick={() => set({ bonuses: [...f.bonuses, { stat: 'ac', type: 'deflection', value: '1' }] })}>
            Add a bonus
          </button>
        )}
        <p className="muted small">Bonuses of the same type don’t stack, just like core items and spells.</p>
      </fieldset>

      {f.category === 'gear' && (
        <fieldset className="item-use">
          <legend>Using it</legend>
          <div className="item-form-row">
            <label>What happens
              <select {...field('useKind')}>
                <option value="">Nothing, it’s just carried or worn</option>
                {Object.entries(USE_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            {f.useKind && f.useKind !== 'thrown' && (
              <label className="short">Button says<select {...field('verb')}>{USE_VERBS.filter((v) => v !== 'Throw').map((v) => <option key={v}>{v}</option>)}</select></label>
            )}
            {f.useKind && <label className="short">Charges<input type="number" min="1" max="50" {...field('charges')} placeholder="One use" /></label>}
          </div>
          {f.useKind === 'spell' && (
            <div className="item-form-row">
              <label>Spell<select {...field('spell')}>{ITEM_SPELLS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label className="short">Caster level<input type="number" min="1" max="20" {...field('cl')} /></label>
            </div>
          )}
          {f.useKind === 'thrown' && (
            <div className="item-form-row">
              <label className="short">Damage<input {...field('dice')} placeholder="1d6" /></label>
              <label className="short">Damage type<input {...field('damageKind')} maxLength={20} /></label>
            </div>
          )}
          {f.useKind && f.useKind !== 'spell' && (
            <div className="item-form-row">
              <label className="grow">{f.useKind === 'lasting' ? 'What it does' : 'Note when used'}<input {...field('note')} maxLength={200} /></label>
              {f.useKind === 'lasting' && <label className="short">Lasts<input {...field('duration')} maxLength={60} /></label>}
            </div>
          )}
        </fieldset>
      )}

      <PriceByRules item={fromForm(f)} onUse={(gp) => set({ price: String(gp) })} />
      <label>Description<textarea {...field('description')} rows={3} maxLength={2000} placeholder="What it looks like, its history, anything else" /></label>
      <label>Name before it’s identified<input {...field('unknownName')} maxLength={100} placeholder="Like Murky green potion" /></label>
      {problem && <p className="error-note" role="alert">{problem}</p>}
      <div className="item-form-row">
        <button type="submit" className="button small" disabled={busy}>{saveLabel}</button>
        {onCancel && <button type="button" className="link-button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
