import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { Spread } from '../components/Book.jsx';
import { EncounterDetail, EncounterList, STATUS_WORDS, useBuilder } from './EncountersPage.jsx';
import MonsterShelf from '../combat/MonsterShelf.jsx';

/**
 * The GM's Encounters ribbon: fights prepared ahead of time, before they belong to any campaign,
 * plus links to the fights already in their campaigns.
 */
export default function PreparedEncounters() {
  const { user } = useAuth();
  const list = useApi('/encounters');
  const [selectedId, setSelectedId] = useState(null);
  const all = list.data?.encounters || [];
  const prepared = all.filter((e) => e.campaignId === null);
  const inCampaigns = all.filter((e) => e.campaignId !== null);
  const firstId = prepared[0]?.id ?? null;
  const builder = useBuilder(prepared, selectedId);

  // Open the newest prepared fight first.
  useEffect(() => {
    if (selectedId === null && list.data) setSelectedId(firstId);
  }, [list.data, selectedId, firstId]);

  return (
    <Spread
      left={
        <>
          <p className="eyebrow">
            <Link to="/gm/bestiary">Bestiary</Link>
          </p>
          <h1 className="title small">Prepared fights</h1>
          {/* On a phone the fight comes after the monster list, so this jumps straight to it. */}
          {selectedId && <a href="#the-fight" className="jump-link small">Jump to the fight ↓</a>}
          <EncounterList
            list={list}
            encounters={prepared}
            selectedId={selectedId}
            onSelect={setSelectedId}
            createPath="/encounters"
            empty="Build fights here before session night. When you’re ready, move one into a campaign to run it."
          />
          {inCampaigns.length > 0 && (
            <section className="space-above" aria-labelledby="in-campaigns">
              <h2 id="in-campaigns">In your campaigns</h2>
              <ul className="rule-list compact">
                {inCampaigns.map((e) => (
                  <li key={e.id}>
                    <Link to={`/campaigns/${e.campaignId}/combat`}>{e.name}</Link>{' '}
                    <span className={`status status-${e.status}`}>{STATUS_WORDS[e.status]}</span>
                    <span className="muted small"> · {e.campaignName}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <MonsterShelf {...builder.shelf} bestiaryPath="/gm/bestiary" />
        </>
      }
      right={
        selectedId && prepared.some((e) => e.id === selectedId) ? (
          <div id="the-fight">
          <EncounterDetail
            key={selectedId}
            id={selectedId}
            me={user}
            live={null}
            {...builder.detail}
            onListChange={list.reload}
            onDeleted={() => {
              setSelectedId(null);
              list.reload();
            }}
          />
          </div>
        ) : (
          list.data && <p className="muted">Create a prepared fight to begin.</p>
        )
      }
    />
  );
}
