import { Link } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { Spread } from '../components/Book.jsx';
import { characterPath } from '../paths.js';
import { PlayerFirstSteps } from '../components/FirstSteps.jsx';

/** The first page of a player's book: every character they've made, in a campaign or not. */
export default function MyCharacters() {
  const { data, error, loading, reload } = useApi('/characters');
  const characters = data?.characters || [];

  return (
    <Spread
      left={
        <>
          <p className="eyebrow">Your roster</p>
          <h1 className="title small">Characters</h1>
          {data && <PlayerFirstSteps characters={characters} />}
          {loading ? (
            <Loading label="Gathering your characters…" />
          ) : error ? (
            <ErrorNote error={error} onRetry={reload} />
          ) : characters.length === 0 ? (
            <div className="empty-state">
              <p className="lede">No characters yet.</p>
              <p className="muted">Make one now. You can bring it into a campaign whenever you join one.</p>
              <Link to="/play/characters/new" className="button">Create a character</Link>
            </div>
          ) : (
            <ul className="campaign-list">
              {characters.map((c) => (
                <li key={c.id}>
                  <Link to={characterPath(c)} className="campaign-card">
                    <span className="campaign-name">{c.name}</span>
                    <span className="role-badge">Level {c.level}</span>
                    {c.levelsReady > 0 && <span className="ready-badge">level waiting</span>}
                    {c.toFinish?.length > 0 && (
                      <span className="finish-badge" title={c.toFinish.join('\n')}>{c.toFinish.length} to finish</span>
                    )}
                    <span className="muted campaign-meta">
                      {c.race} {c.classes.map((k) => `${k.name} ${k.levels}`).join(' / ')} · HP {c.hp.current}/{c.hp.max} · AC{' '}
                      {c.ac}
                      <br />
                      {c.campaignName ? `In ${c.campaignName}` : 'Not in a campaign yet'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      }
      right={
        <>
          <h2>Make a character</h2>
          <p>
            A few short steps: concept, abilities, classes, skills, feats and gear. The sheet works out AC, saves, attacks and
            skills for you as you go.
          </p>
          <Link to="/play/characters/new" className="button">
            Create a character
          </Link>
          <h2 className="space-above">Playing in a campaign</h2>
          <p className="muted">
            When you join a campaign with your GM’s invite code, you can bring one of these characters along. You can
            also move a character in from its sheet.
          </p>
          <Link to="/play/campaigns">Your campaigns</Link>
        </>
      }
    />
  );
}
