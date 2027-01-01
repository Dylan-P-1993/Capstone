import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Spread } from '../components/Book.jsx';
import { characterPath } from '../paths.js';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { useClassOptions } from '../hooks/useClassOptions.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { checkBuild } from '../../../shared/pf1e/build.js';
import { pointsSpent } from '../../../shared/pf1e/pointBuy.js';
import { ConceptStep, AbilitiesStep, ClassesStep, SkillsStep, FeatsStep, GearStep } from '../creator/steps.jsx';
import { MythicStep, buildLevel } from '../creator/mythic.jsx';
import { signed, stillNeeded } from '../creator/format.js';

const STEPS = [
  ['Concept', ConceptStep],
  ['Abilities', AbilitiesStep],
  ['Classes', ClassesStep],
  ['Mythic', MythicStep],
  ['Skills', SkillsStep],
  ['Feats', FeatsStep],
  ['Gear', GearStep],
];
// The Mythic step only shows for mythic characters.
const stepsFor = (build) => STEPS.filter(([name]) => name !== 'Mythic' || build.choices.mythic);

const EMPTY_BUILD = {
  name: '',
  alignment: '',
  raceId: '',
  racialBonus: '',
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  abilityMethod: 'pointBuy',
  budget: 15,
  gestalt: false,
  classes: [],
  skills: {},
  // Feats are { id, choice }; the choice is for feats like Skill Focus.
  feats: [],
  featNames: {},
  // mythic is null until the Mythic box is ticked (see creator/mythic.jsx).
  choices: { favored: [], raceSkills: [], raceSkillFocus: '', weaponTraining: [], mythic: null, altTraits: [], heritage: '', racialBonus2: '' },
  items: [],
};

/** Turns a saved character back into a build the creator can edit. */
export function buildFromCharacter(ch) {
  const outsidePointBuy = pointsSpent(ch.abilities) === null;
  return {
    ...EMPTY_BUILD,
    name: ch.name,
    alignment: ch.alignment || '',
    raceId: ch.raceId,
    racialBonus: ch.racialBonus || '',
    abilities: ch.abilities,
    // Scores raised past 18 by leveling up can't be shown as point buy.
    abilityMethod: outsidePointBuy ? 'rolled' : 'pointBuy',
    budget: Math.max(15, pointsSpent(ch.abilities) ?? 15),
    gestalt: ch.gestalt,
    classes: ch.classes.map(({ id, levels, track }) => ({ id, levels, track })),
    skills: ch.skills,
    feats: ch.feats.map((f) => ({ id: f.id, choice: f.choice || '' })),
    featNames: Object.fromEntries(ch.feats.map((f) => [f.id, f.name])),
    choices: { ...EMPTY_BUILD.choices, ...ch.choices, raceSkillFocus: ch.choices?.raceSkillFocus || '', mythic: ch.choices?.mythic || null,
      ...(ch.hpRule && { hpMethod: ch.hpRule }) },
    // The campaign's hit points rule, when its GM set one: the build can't change it.
    hpRule: ch.hpRule || null,
    items: ch.items.map(({ id, ...item }) => item),
    // Traits added on the sheet: not changed here, but their bonus feats and class skills count in the preview.
    customTraits: ch.customTraits || [],
  };
}

/** The mythic picks without tiers above the character's level, and with path abilities up to the first one not picked. */
function mythicForServer(b) {
  const m = b.choices.mythic;
  if (!m) return null;
  const firstGap = m.abilities.indexOf('');
  return {
    ...m,
    tierLevels: m.tierLevels.filter((l) => l <= buildLevel(b)),
    abilities: firstGap === -1 ? m.abilities : m.abilities.slice(0, firstGap),
  };
}

/** Only the parts of the build the server wants. */
export const toServer = ({ abilityMethod, budget, featNames, hpRule, ...b }) => ({
  ...b,
  choices: { ...b.choices, raceSkillFocus: b.choices.raceSkillFocus || null, mythic: mythicForServer(b) },
  racialBonus: b.racialBonus || null,
  alignment: b.alignment || null,
});

/** Unlocks a locked sheet from the Change build page, so there's no trip back to the sheet. */
function UnlockButton({ id, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const unlock = async () => {
    setBusy(true);
    try {
      await api(`/characters/${id}/lock`, { method: 'PATCH', body: { locked: false } });
      onDone();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };
  return (
    <>
      <ErrorNote error={error} />
      <button type="button" className="button" disabled={busy} onClick={unlock}>{busy ? 'Unlocking…' : 'Unlock and change the build'}</button>
    </>
  );
}

/** The character creator, for a new character or for changing an existing one's build. npc makes an NPC for the world book. */
export default function CharacterCreator({ npc = false }) {
  // In a campaign's book the campaign is :id; in a player's own book there is none.
  const { id: campaignId, characterId: id } = useParams();
  const options = useApi('/rules/character-options');
  const existing = useApi(id ? `/characters/${id}` : null);
  // The browser tab names whose build is changing.
  const name = existing.data?.character.name;
  useEffect(() => {
    if (name) document.title = `Change ${name}’s build · Grimoire`;
  }, [name]);

  if (options.loading || existing.loading) return <Loading />;
  const error = options.error || existing.error;
  if (error) {
    return (
      <Spread
        left={<ErrorNote error={error} onRetry={error.status === 404 ? undefined : () => { options.reload(); existing.reload(); }} />}
        right={null}
      />
    );
  }

  const character = existing.data?.character;
  if (character && (!character.canEdit || character.statsLocked)) {
    return (
      <Spread
        left={
          <>
            <h1 className="title small">Change {character.name}’s build</h1>
            <p className="lede">
              {character.canEdit
                ? 'The sheet is locked, so its build can’t be changed by accident.'
                : 'You can only change your own characters.'}
            </p>
            {character.canEdit && <UnlockButton id={character.id} onDone={existing.reload} />}
            <p><Link to={characterPath(character)}>Back to {character.name}</Link></p>
          </>
        }
        right={null}
      />
    );
  }

  return (
    <Creator
      options={options.data}
      character={character}
      campaignId={character ? character.campaignId : campaignId ? Number(campaignId) : null}
      npc={npc}
    />
  );
}

function Creator({ options, character, campaignId, npc }) {
  const navigate = useNavigate();
  // An NPC goes on a new page in a world book tab, or onto a page that already exists.
  const [params] = useSearchParams();
  const [build, setBuild] = useState(() => (character ? buildFromCharacter(character) : EMPTY_BUILD));
  const [step, setStep] = useState(0);
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);

  const baseClasses = useMemo(() => Object.fromEntries(options.classes.map((c) => [c.id, c])), [options.classes]);
  // The chosen classes' choices (bloodlines, rage powers) load once a class is added.
  const { classesById, loading: optionsLoading } = useClassOptions(baseClasses, build.classes.map((c) => c.id));
  const racesById = useMemo(() => Object.fromEntries(options.races.map((r) => [r.id, r])), [options.races]);
  const update = (changes) => setBuild((b) => ({ ...b, ...changes }));

  // The preview uses a stand-in name, so the numbers show up before the character is named.
  const preview = useMemo(() => {
    const result = checkBuild(toServer(build), classesById, racesById);
    const sheet = result.sheet || checkBuild({ ...toServer(build), name: build.name.trim() || 'Unnamed' }, classesById, racesById).sheet;
    // An NPC's checklist talks about the NPC.
    const problems = result.problems.map((p) => (npc ? p.replace('Give your character a name.', 'Give your NPC a name.') : p));
    if (build.abilityMethod === 'pointBuy') {
      const spent = pointsSpent(build.abilities);
      if (spent === null) problems.push('Point buy scores must be from 7 to 18.');
      else if (spent > build.budget) problems.push(`Point buy: ${spent} points spent, but the budget is ${build.budget}.`);
    }
    return { sheet, problems };
  }, [build, classesById, racesById, npc]);

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const body = toServer(build);
      if (npc) {
        const where = params.get('page') ? { pageId: Number(params.get('page')) } : { tabId: Number(params.get('tab')) };
        const { page } = await api(`/campaigns/${campaignId}/world/npcs`, { method: 'POST', body: { ...body, ...where } });
        navigate(`/campaigns/${campaignId}/world/${page.id}`);
        return;
      }
      const { character: saved } = character
        ? await api(`/characters/${character.id}`, { method: 'PUT', body })
        : await api(campaignId ? `/campaigns/${campaignId}/characters` : '/characters', { method: 'POST', body });
      navigate(characterPath(saved));
    } catch (err) {
      setSaveError(err);
      setSaving(false);
    }
  };

  // The step list changes when Mythic is ticked or unticked, so the step number stays inside it.
  const steps = stepsFor(build);
  const at = Math.min(step, steps.length - 1);
  const [label, StepView] = steps[at];
  const back = character
    ? <Link to={characterPath(character)}>Back to {character.name}</Link>
    : npc ? <Link to={`/campaigns/${campaignId}/world`}>Back to the world book</Link>
    : campaignId ? <Link to={`/campaigns/${campaignId}`}>Back to the campaign</Link> : <Link to="/play">Back to your characters</Link>;
  const left = (
    <div className="creator">
      <p className="eyebrow">{back}</p>
      <h1 className="title small">{character ? `Change ${character.name}’s build` : npc ? 'Make an NPC' : 'Create a character'}</h1>

      <nav aria-label="Creator steps">
        <ol className="creator-steps">
          {steps.map(([name], i) => (
            <li key={name}>
              <button
                type="button"
                className={i === at ? 'current' : ''}
                aria-current={i === at ? 'step' : undefined}
                onClick={() => setStep(i)}
              >
                <span className="step-number">{i + 1}</span> {name}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section className="creator-step" aria-labelledby="step-heading">
        <h2 id="step-heading">
          {at + 1}. {label}
        </h2>
        <StepView build={build} update={update} options={options} classesById={classesById} sheet={preview.sheet} optionsLoading={optionsLoading} npc={npc} />
        <div className="step-buttons">
          <button type="button" className="button ghost" disabled={at === 0} onClick={() => setStep(at - 1)}>
            Back
          </button>
          {at < steps.length - 1 && (
            <button type="button" className="button" onClick={() => setStep(at + 1)}>
              Next: {steps[at + 1][0]}
            </button>
          )}
        </div>
      </section>
    </div>
  );
  return (
    <Spread
      className="creator-spread"
      left={left}
      right={
        <Preview
          build={build}
          sheet={preview.sheet}
          problems={preview.problems}
          onSave={save}
          saving={saving}
          saveError={saveError}
          isNew={!character}
          npc={npc}
        />
      }
    />
  );
}

/** The live sheet beside every step, with what still needs doing and the save button. */
function Preview({ build, sheet, problems, onSave, saving, saveError, isNew, npc }) {
  return (
    <aside className="creator-preview" aria-labelledby="preview-heading">
      <h2 id="preview-heading">{build.name.trim() || (npc ? 'Your NPC' : 'Your character')}</h2>
      {sheet ? (
        <>
          <p className="muted">
            {sheet.race} · level {sheet.level}
            {sheet.mythic && ` · ${sheet.mythic.pathName} tier ${sheet.mythic.tier}`}
          </p>
          <dl className="preview-stats">
            <div>
              <dt>HP</dt>
              <dd>{sheet.hp.max}</dd>
            </div>
            <div>
              <dt>AC</dt>
              <dd>{sheet.ac.total}</dd>
            </div>
            <div>
              <dt>Init</dt>
              <dd>{signed(sheet.initiative)}</dd>
            </div>
            <div>
              <dt>BAB</dt>
              <dd>{signed(sheet.bab)}</dd>
            </div>
            <div>
              <dt>Fort</dt>
              <dd>{signed(sheet.saves.fortitude)}</dd>
            </div>
            <div>
              <dt>Ref</dt>
              <dd>{signed(sheet.saves.reflex)}</dd>
            </div>
            <div>
              <dt>Will</dt>
              <dd>{signed(sheet.saves.will)}</dd>
            </div>
            <div>
              <dt>CMB</dt>
              <dd>{signed(sheet.cmb)}</dd>
            </div>
          </dl>
          <p className="preview-abilities">
            {Object.entries(sheet.abilities).map(([ab, a]) => (
              <span key={ab}>
                {ab.toUpperCase()} {a.score} ({signed(a.mod)})
              </span>
            ))}
          </p>
          {sheet.attacks.map((a) => (
            <p key={a.name} className="small">
              {a.name} {signed(a.bonus)}
              {a.damage && `, ${a.damage}`}
            </p>
          ))}
        </>
      ) : (
        <p className="muted">Choose {stillNeeded(build)} to see your numbers.</p>
      )}

      {problems.length > 0 ? (
        <div className="preview-problems">
          <p className="small">Still to do:</p>
          <ul>
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="preview-ready">Ready to save.</p>
      )}
      <ErrorNote error={saveError} />
      <button type="button" className="button" onClick={onSave} disabled={saving || problems.length > 0}>
        {saving ? 'Saving…' : !isNew ? 'Save changes' : npc ? 'Create NPC' : 'Create character'}
      </button>
    </aside>
  );
}
