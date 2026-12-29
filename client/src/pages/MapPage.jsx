import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { usePoll } from '../hooks/usePoll.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { WholePage } from '../components/Book.jsx';
import { useCampaign } from '../campaign/CampaignBook.jsx';
import MapBoard from '../map/MapBoard.jsx';
import MapEditor from '../map/MapEditor.jsx';

/** A campaign's dungeon maps. The GM draws them and lifts the fog; players see what's been revealed. */
export default function MapPage() {
  const { campaign } = useCampaign();
  return campaign.role === 'gm' ? <MapManager campaignId={campaign.id} /> : <PlayerMap campaignId={campaign.id} />;
}

/** What players see: the map the GM is showing, with only the explored parts drawn. Checked every 3 seconds. */
function PlayerMap({ campaignId }) {
  const live = usePoll(`/campaigns/${campaignId}/maps/shown`);
  const map = live.data?.map;
  if (!live.data) {
    return <WholePage>{live.error ? <ErrorNote error={live.error} onRetry={live.refresh} /> : <Loading />}</WholePage>;
  }
  if (!map) {
    return (
      <WholePage>
        <div className="empty-state">
          <h1 className="title small">No map yet</h1>
          <p className="muted">When your GM shows you a map, it appears here by itself. You’ll see each room as your party finds it.</p>
        </div>
      </WholePage>
    );
  }
  return (
    <WholePage>
      <p className="eyebrow">Map</p>
      <h1 className="title small">{map.name}</h1>
      <ErrorNote error={live.error} />
      <div className="map-frame">
        <MapBoard floor={new Set(map.floor)} features={map.features} openings={new Set(map.openings)} fit
          label={`Map of ${map.name}: ${map.floor.length} squares explored so far`} />
      </div>
      {!map.floor.length && <p className="muted">Nothing explored yet. Your GM reveals each room as you enter it.</p>}
      <p className="muted small">Your GM reveals more as you explore. This updates by itself every few seconds.</p>
    </WholePage>
  );
}

/** The GM's maps: pick one, make a new one, show it to players, and edit it below. */
function MapManager({ campaignId }) {
  const list = useApi(`/campaigns/${campaignId}/maps`);
  const fights = useApi(`/campaigns/${campaignId}/encounters`);
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const maps = list.data?.maps || [];
  const firstId = maps[0]?.id ?? null;
  const selected = maps.find((m) => m.id === selectedId) ?? null;
  const full = useApi(selected ? `/campaigns/${campaignId}/maps/${selected.id}` : null);

  // Open the newest map first, or the next one after a delete.
  const lost = Boolean(list.data) && !selected;
  useEffect(() => {
    if (lost) setSelectedId(firstId);
  }, [lost, firstId]);

  const run = async (work) => {
    setError(null);
    setBusy(true);
    try {
      await work();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const create = (name) => run(async () => {
    const { map } = await api(`/campaigns/${campaignId}/maps`, { method: 'POST', body: { name } });
    list.setData((d) => ({ maps: [{ id: map.id, name: map.name, shown: map.shown }, ...d.maps] }));
    setSelectedId(map.id);
  });

  const change = (body) => run(async () => {
    const { map } = await api(`/campaigns/${campaignId}/maps/${selected.id}`, { method: 'PATCH', body });
    list.setData((d) => ({
      maps: d.maps.map((m) => (m.id === map.id ? { ...m, name: map.name, shown: map.shown } : { ...m, shown: map.shown ? false : m.shown })),
    }));
    setRenaming(false);
  });

  const remove = () => {
    if (!window.confirm(`Delete the map “${selected.name}”? This can’t be undone.`)) return;
    run(async () => {
      await api(`/campaigns/${campaignId}/maps/${selected.id}`, { method: 'DELETE' });
      list.setData((d) => ({ maps: d.maps.filter((m) => m.id !== selected.id) }));
    });
  };

  if (list.loading) return <WholePage><Loading /></WholePage>;
  if (list.error) return <WholePage><ErrorNote error={list.error} onRetry={list.reload} /></WholePage>;

  if (!maps.length) {
    return (
      <WholePage>
        <div className="empty-state map-empty">
          <h1 className="title small">Draw your first dungeon</h1>
          <p className="muted">
            Start with a blank sheet of parchment. Stamp rooms and corridors, put doors, stairs, traps and fights in them,
            then reveal each room to your players as they explore.
          </p>
          <NewMapForm onCreate={create} busy={busy} />
          <ErrorNote error={error} />
        </div>
      </WholePage>
    );
  }

  return (
    <WholePage>
      <div className="map-head">
        <div className="map-title">
          <p className="eyebrow">Map</p>
          {renaming ? (
            <RenameForm name={selected?.name ?? ''} busy={busy} onSave={(name) => change({ name })} onCancel={() => setRenaming(false)} />
          ) : (
            <h1 className="title small">
              {selected?.name}
              {selected?.shown && <span className="ready-badge map-shown-badge">Players can see this</span>}
            </h1>
          )}
        </div>
        {selected && (
          <div className="map-actions">
            <button type="button" className={`button small ${selected.shown ? 'ghost' : ''}`} disabled={busy}
              onClick={() => change({ shown: !selected.shown })}>
              {selected.shown ? 'Stop showing players' : 'Show to players'}
            </button>
            {!renaming && <button type="button" className="link-button" onClick={() => setRenaming(true)}>Rename</button>}
            <button type="button" className="link-button" onClick={remove} disabled={busy}>Delete</button>
          </div>
        )}
      </div>
      <div className="map-switch">
        {maps.length > 1 && (
          <label>
            Open map{' '}
            <select value={selectedId ?? ''} onChange={(e) => { setSelectedId(Number(e.target.value)); setRenaming(false); }}>
              {maps.map((m) => <option key={m.id} value={m.id}>{m.name}{m.shown ? ' (shown)' : ''}</option>)}
            </select>
          </label>
        )}
        <NewMapForm onCreate={create} busy={busy} compact />
      </div>
      <ErrorNote error={error} />
      {full.error && <ErrorNote error={full.error} onRetry={full.reload} />}
      {full.data && full.data.map.id === selectedId ? (
        <MapEditor key={selectedId} campaignId={campaignId} initial={full.data.map} fights={fights.data?.encounters || []} />
      ) : (
        !full.error && <Loading label="Unrolling the map…" />
      )}
    </WholePage>
  );
}

/** A name box and a button that makes a new blank map. */
function NewMapForm({ onCreate, busy, compact = false }) {
  const [name, setName] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim());
    setName('');
  };
  return (
    <form className={`new-map ${compact ? 'compact' : ''}`} onSubmit={submit}>
      <input aria-label="New map name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)}
        placeholder={compact ? 'New map name' : 'Name it, like The Sunken Crypt'} />
      <button type="submit" className="button small" disabled={busy || !name.trim()}>New map</button>
    </form>
  );
}

/** Changes a map's name in place. */
function RenameForm({ name, busy, onSave, onCancel }) {
  const [value, setValue] = useState(name);
  return (
    <form className="new-map" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onSave(value.trim()); }}>
      <input aria-label="Map name" value={value} maxLength={100} onChange={(e) => setValue(e.target.value)} autoFocus />
      <button type="submit" className="button small" disabled={busy || !value.trim()}>Save</button>
      <button type="button" className="link-button" onClick={onCancel}>Cancel</button>
    </form>
  );
}
