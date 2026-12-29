import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import Book, { Spread } from '../components/Book.jsx';
import { homeFor } from '../paths.js';
import { useSiteConfig } from '../siteConfig.js';
import { CR_CHOICES } from '../../../shared/pf1e/monster.js';
import { difficultyTable, encounterDifficulty, xpForCr } from '../../../shared/pf1e/encounter.js';
import { BUDGETS, POINT_COST, pointsSpent } from '../../../shared/pf1e/pointBuy.js';
import { RACES, applyRace } from '../../../shared/pf1e/races.js';
import { ABILITIES, mod } from '../../../shared/pf1e/character.js';

const TABS = [
  { to: '/tools', label: 'Tools', end: true },
  { to: '/tools/encounter', label: 'Encounter' },
  { to: '/tools/point-buy', label: 'Point buy' },
  { to: '/rules', label: 'Rules' },
];
const ABILITY_NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
const signed = (n) => (n >= 0 ? `+${n}` : String(n));
const number = (n) => n.toLocaleString();

/** Free calculators anyone can use without an account. */
export default function ToolsBook() {
  const { pathname } = useLocation();
  return (
    <Book title="Free tools" subtitle="For Pathfinder 1st Edition" tabs={TABS} turnKey={pathname}>
      <Outlet />
    </Book>
  );
}

/** What Grimoire does beyond the calculator, with a way in. */
function Pitch({ children }) {
  const { user } = useAuth();
  return (
    <aside className="tool-pitch">
      <p>{children}</p>
      {user ? (
        <Link to={homeFor(user)} className="button small">Open your book</Link>
      ) : (
        <div className="button-row">
          <Link to="/register?as=gm" className="button small">Try it as a GM</Link>
          <Link to="/register?as=player" className="button small ghost">Players join free</Link>
        </div>
      )}
    </aside>
  );
}

export function ToolsHome() {
  const plan = useSiteConfig()?.plan;
  return (
    <Spread
      left={
        <>
          <p className="eyebrow">No account needed</p>
          <h1 className="title small">Free tools</h1>
          <ul className="tool-list">
            <li>
              <Link to="/tools/encounter" className="campaign-card">
                <span className="campaign-name">Encounter calculator</span>
                <span className="muted campaign-meta">Total XP, CR and difficulty for your party, and how much XP each character earns.</span>
              </Link>
            </li>
            <li>
              <Link to="/tools/point-buy" className="campaign-card">
                <span className="campaign-name">Point-buy calculator</span>
                <span className="muted campaign-meta">Spend 10, 15, 20 or 25 points on ability scores, with racial adjustments and modifiers.</span>
              </Link>
            </li>
            <li>
              <Link to="/rules" className="campaign-card">
                <span className="campaign-name">Rules library</span>
                <span className="muted campaign-meta">Search over 28,000 spells, feats, classes, races, items and monsters.</span>
              </Link>
            </li>
          </ul>
        </>
      }
      right={
        <>
          <h2>Want it done for you at the table?</h2>
          <p>
            Grimoire is a table companion for Pathfinder 1st Edition. Character sheets work out AC, saves, attacks, skills
            and spell slots as you build. The GM drags monsters into a fight, rolls initiative for everyone, and the players
            follow along on their own phones.
          </p>
          <Pitch>Player accounts are free.{plan && ` GMs get a ${plan.trialDays}-day free trial, then ${plan.price}.`}</Pitch>
        </>
      }
    />
  );
}

/** Keeps a whole number between low and high. */
const clamp = (value, low, high) => Math.min(high, Math.max(low, Number.parseInt(value, 10) || low));

export function EncounterCalculator() {
  const [party, setParty] = useState({ size: 4, level: 3 });
  const [rows, setRows] = useState([{ key: 1, cr: '1', count: 2 }, { key: 2, cr: '3', count: 1 }]);
  const levels = Array(party.size).fill(party.level);
  const xps = rows.flatMap((r) => Array(r.count).fill(xpForCr(r.cr)));
  const result = encounterDifficulty(xps, levels);
  const table = result.apl ? difficultyTable(result.apl) : [];
  const change = (key, field) => (e) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: field === 'count' ? clamp(e.target.value, 1, 50) : e.target.value } : r)));
  const addRow = () => setRows((rs) => [...rs, { key: Math.max(0, ...rs.map((r) => r.key)) + 1, cr: '1', count: 1 }]);
  const removeRow = (key) => setRows((rs) => rs.filter((r) => r.key !== key));

  return (
    <Spread
      left={
        <>
          <p className="eyebrow">Free tool</p>
          <h1 className="title small">Encounter calculator</h1>
          <fieldset className="tool-fieldset">
            <legend>Party</legend>
            <div className="tool-row">
              <label>
                Characters
                <input type="number" min="1" max="12" value={party.size}
                  onChange={(e) => setParty((p) => ({ ...p, size: clamp(e.target.value, 1, 12) }))} />
              </label>
              <label>
                Average level
                <input type="number" min="1" max="20" value={party.level}
                  onChange={(e) => setParty((p) => ({ ...p, level: clamp(e.target.value, 1, 20) }))} />
              </label>
            </div>
          </fieldset>
          <fieldset className="tool-fieldset">
            <legend>Monsters</legend>
            {rows.map((r, i) => (
              <div className="tool-row monster-row" key={r.key}>
                <label>
                  <span className={i ? 'sr-only' : undefined}>How many</span>
                  <input type="number" min="1" max="50" value={r.count} onChange={change(r.key, 'count')} />
                </label>
                <label>
                  <span className={i ? 'sr-only' : undefined}>CR</span>
                  <select value={r.cr} onChange={change(r.key, 'cr')}>
                    {CR_CHOICES.map((cr) => <option key={cr} value={cr}>{cr}</option>)}
                  </select>
                </label>
                <span className="tool-xp muted small">{number(xpForCr(r.cr) * r.count)} XP</span>
                {rows.length > 1 && (
                  <button type="button" className="remove-combatant" aria-label={`Remove monster row ${i + 1}`} onClick={() => removeRow(r.key)}>×</button>
                )}
              </div>
            ))}
            <button type="button" className="button small ghost" onClick={addRow}>Add more monsters</button>
          </fieldset>
        </>
      }
      right={
        <>
          <h2>This fight</h2>
          <dl className="tool-result" aria-live="polite">
            <div><dt>Total XP</dt><dd>{number(result.xp)}</dd></div>
            <div><dt>Encounter CR</dt><dd>{result.cr ?? '—'}</dd></div>
            <div><dt>Party level (APL)</dt><dd>{result.apl}</dd></div>
            <div><dt>Difficulty</dt><dd className="tool-big">{result.difficulty ?? '—'}</dd></div>
            <div><dt>XP for each character</dt><dd>{number(Math.floor(result.xp / party.size))}</dd></div>
          </dl>
          <h2>Fights for this party</h2>
          <table className="tool-table">
            <thead><tr><th>Difficulty</th><th>CR</th><th>XP budget</th></tr></thead>
            <tbody>
              {table.map((t) => (
                <tr key={t.difficulty} className={t.difficulty === result.difficulty ? 'chosen' : ''}>
                  <td>{t.difficulty}</td><td>{t.cr}</td><td>{number(t.xp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">
            From the Core Rulebook’s encounter rules. A party of 3 or fewer counts one level lower; 6 or more, one level higher.
          </p>
          <Pitch>In Grimoire, drag monsters from the bestiary into a fight and this is worked out for your real party.</Pitch>
        </>
      }
    />
  );
}

const START = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
// Races grouped as the Advanced Race Guide does, with the Core Rulebook's first.
const RACE_LIST = Object.entries(RACES).sort(([, a], [, b]) => (a.group === b.group ? a.name.localeCompare(b.name) : a.group === 'core' ? -1 : 1));

export function PointBuyCalculator() {
  const [budget, setBudget] = useState(15);
  const [base, setBase] = useState(START);
  const [raceId, setRaceId] = useState('pf1e:crb:races/humans');
  const [bonus, setBonus] = useState('str');
  const race = RACES[raceId];
  const final = applyRace(race, base, bonus);
  const spent = pointsSpent(base);
  const left = budget - spent;
  const step = (ab, by) => setBase((b) => ({ ...b, [ab]: Math.min(18, Math.max(7, b[ab] + by)) }));

  return (
    <Spread
      left={
        <>
          <p className="eyebrow">Free tool</p>
          <h1 className="title small">Point-buy calculator</h1>
          <div className="tool-row">
            <label>
              Points
              <select value={budget} onChange={(e) => setBudget(Number(e.target.value))}>
                {BUDGETS.map((b) => <option key={b.points} value={b.points}>{b.points} ({b.label})</option>)}
              </select>
            </label>
            <label>
              Race
              <select value={raceId} onChange={(e) => setRaceId(e.target.value)}>
                {RACE_LIST.map(([id, r]) => <option key={id} value={id}>{r.name}</option>)}
              </select>
            </label>
            {race?.chooseBonus && (
              <label>
                Racial +2 to
                <select value={bonus} onChange={(e) => setBonus(e.target.value)}>
                  {ABILITIES.map((ab) => <option key={ab} value={ab}>{ABILITY_NAMES[ab]}</option>)}
                </select>
              </label>
            )}
          </div>
          <p className={`tool-points ${left < 0 ? 'over' : ''}`} aria-live="polite">
            {left >= 0 ? `${left} of ${budget} points left` : `${-left} point${left === -1 ? '' : 's'} over budget`}
          </p>
          <button type="button" className="link-button" onClick={() => setBase(START)}>Start again</button>
          {/* The Core Rulebook's cost for each score, so it's there while you plan. */}
          <h2 className="tool-h">What each score costs</h2>
          <table className="tool-table cost-table">
            <tbody>
              <tr><th scope="row">Score</th>{Object.keys(POINT_COST).map((s) => <td key={s}>{s}</td>)}</tr>
              <tr><th scope="row">Cost</th>{Object.values(POINT_COST).map((c, i) => <td key={i}>{c < 0 ? `−${-c}` : c}</td>)}</tr>
            </tbody>
          </table>
        </>
      }
      right={
        <table className="tool-table point-buy">
          <thead>
            <tr><th>Ability</th><th>Base</th><th>Cost</th><th>Race</th><th>Score</th><th>Mod</th></tr>
          </thead>
          <tbody>
            {ABILITIES.map((ab) => (
              <tr key={ab}>
                <th scope="row">{ABILITY_NAMES[ab]}</th>
                <td className="stepper">
                  <button type="button" aria-label={`Lower ${ABILITY_NAMES[ab]}`} disabled={base[ab] <= 7} onClick={() => step(ab, -1)}>−</button>
                  <span>{base[ab]}</span>
                  <button type="button" aria-label={`Raise ${ABILITY_NAMES[ab]}`} disabled={base[ab] >= 18} onClick={() => step(ab, 1)}>+</button>
                </td>
                <td>{POINT_COST[base[ab]] < 0 ? `−${-POINT_COST[base[ab]]}` : POINT_COST[base[ab]]}</td>
                <td>{final[ab] - base[ab] ? signed(final[ab] - base[ab]) : '—'}</td>
                <td><strong>{final[ab]}</strong></td>
                <td>{signed(mod(final[ab]))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={6}>
                <Pitch>Grimoire’s character builder uses these scores to work out the whole sheet: HP, AC, saves, attacks, skills and spells.</Pitch>
              </td>
            </tr>
          </tfoot>
        </table>
      }
    />
  );
}
