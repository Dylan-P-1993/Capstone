import { useState } from 'react';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import ItemForm from '../items/ItemForm.jsx';
import { describeItem } from '../../../shared/pf1e/homebrew.js';
import { formatCoins } from '../../../shared/money.js';

const KIND_NAMES = { weapon: 'Weapons', armor: 'Armor', shield: 'Shields', gear: 'Gear and usable items' };

/** The GM's homebrew items for this campaign: make, change and delete them. They work like core items on every sheet. */
export default function ItemLibrary({ campaignId }) {
  const list = useApi(`/campaigns/${campaignId}/items`);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const path = `/campaigns/${campaignId}/items`;

  const save = async (item) => {
    setBusy(true);
    setError(null);
    try {
      if (editing === 'new') await api(path, { method: 'POST', body: { item } });
      else await api(`${path}/${editing}`, { method: 'PUT', body: { item } });
      setEditing(null);
      list.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (item) => {
    if (!window.confirm(`Delete ${item.name} from the library? Copies already handed out or on shop shelves stay.`)) return;
    try {
      await api(`${path}/${item.id}`, { method: 'DELETE' });
      list.reload();
    } catch (err) {
      setError(err);
    }
  };

  const items = list.data?.items || [];
  return (
    <div className="item-library">
      <h1 className="title small">Item library</h1>
      <p className="muted">
        Your own weapons, armor, worn items and potions. Their bonuses count on the sheet like core items, and usable ones get a button.
        Give them as loot from any character sheet, or stock them in a shop. Only you see this page.
      </p>
      <ErrorNote error={error} />
      {editing === 'new' ? (
        <ItemForm onSave={save} onCancel={() => setEditing(null)} busy={busy} saveLabel="Add to the library" />
      ) : (
        <button type="button" className="button small" onClick={() => setEditing('new')}>Make a new item</button>
      )}
      {list.loading && <Loading />}
      <ErrorNote error={list.error} onRetry={list.reload} />
      {Object.entries(KIND_NAMES).map(([kind, heading]) => {
        const group = items.filter((i) => i.category === kind);
        if (!group.length) return null;
        return (
          <section key={kind}>
            <h2>{heading}</h2>
            <ul className="item-list">
              {group.map((i) => (
                <li key={i.id} className="item-line">
                  {editing === i.id ? (
                    <ItemForm item={i} onSave={save} onCancel={() => setEditing(null)} busy={busy} />
                  ) : (
                    <>
                      <div className="item-main">
                        <span className="item-name">{i.name}</span> <span className="muted small">{formatCoins(i.priceCp)}</span>
                        {describeItem(i) && <div className="muted small">{describeItem(i)}</div>}
                        {i.unknownName && <div className="muted small">Unidentified, it looks like: {i.unknownName}</div>}
                      </div>
                      <div className="item-actions">
                        <button type="button" className="link-button" onClick={() => setEditing(i.id)}>Change</button>
                        <button type="button" className="chip-x" aria-label={`Delete ${i.name}`} onClick={() => remove(i)}>×</button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {list.data && !items.length && editing !== 'new' && <p className="muted">No homebrew items yet.</p>}
    </div>
  );
}
