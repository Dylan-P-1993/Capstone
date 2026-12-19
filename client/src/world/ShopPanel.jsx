import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { ErrorNote } from '../components/Loading.jsx';
import { useCampaign } from '../campaign/CampaignBook.jsx';
import ItemPicker from '../items/ItemPicker.jsx';
import { copperToGold, formatCoins, goldToCopper } from '../../../shared/money.js';

/** A shop's shelves. The GM stocks them and sets prices; players buy with their character's money. */
export default function ShopPanel({ page, gm, campaignId, run, onBought }) {
  return gm ? <ShopStock page={page} campaignId={campaignId} run={run} /> : <ShopFront page={page} campaignId={campaignId} onBought={onBought} />;
}

/** The GM's side: what's for sale, at what price and how many are left, and who bought what. */
function ShopStock({ page, campaignId, run }) {
  const library = useApi(`/campaigns/${campaignId}/items`);
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [problem, setProblem] = useState(null);
  const add = async (source) => {
    const priceCp = price.trim() ? goldToCopper(price) : null;
    if (price.trim() && priceCp === null) {
      setProblem('Price should be in gold, like 15 or 0.5.');
      return false;
    }
    setProblem(null);
    const done = await run(`/pages/${page.id}/stock`, 'POST', { ...source, priceCp, stock: stock.trim() === '' ? null : Number(stock) });
    if (done) {
      setPrice('');
      setStock('');
    }
    return Boolean(done);
  };
  const { items, sales } = page.shop;
  return (
    <section className="shop">
      <h2>For sale</h2>
      {items.length ? (
        <table className="table shop-table">
          <thead><tr><th>Item</th><th>Price (gp)</th><th>Left</th><th><span className="sr-only">Remove</span></th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={`${i.id}:${i.priceCp}:${i.stock}`}>
                <td>
                  <strong>{i.name}</strong>
                  {i.summary && <div className="muted small">{i.summary}</div>}
                </td>
                <td>
                  <input className="count wide" defaultValue={copperToGold(i.priceCp)} inputMode="decimal" aria-label={`${i.name} price in gold`}
                    onBlur={(e) => {
                      const cp = goldToCopper(e.target.value);
                      if (cp !== null && cp !== i.priceCp) run(`/stock/${i.id}`, 'PATCH', { priceCp: cp });
                    }} />
                </td>
                <td>
                  <input className="count" defaultValue={i.stock ?? ''} placeholder="plenty" inputMode="numeric" aria-label={`How many ${i.name} are left`}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      const next = v === '' ? null : Number(v);
                      if (next !== i.stock) run(`/stock/${i.id}`, 'PATCH', { stock: next });
                    }} />
                </td>
                <td><button type="button" className="chip-x" aria-label={`Stop selling ${i.name}`} onClick={() => run(`/stock/${i.id}`, 'DELETE')}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">Nothing for sale yet.</p>
      )}
      <h3 className="small-heading">Stock the shelves</h3>
      <ItemPicker campaignId={campaignId} library={library.data?.items || []} onLibraryChange={library.reload} onSubmit={add} submitLabel="Put up for sale">
        <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="price (gp)" inputMode="decimal" aria-label="Price in gold" className="count wide" />
        <input value={stock} onChange={(e) => setStock(e.target.value)} placeholder="how many" inputMode="numeric" aria-label="How many in stock (blank for plenty)" className="count wide" />
      </ItemPicker>
      <p className="muted small">Leave the price blank to use the item’s own price, and how many blank for plenty. Players can only buy once the page is shown.</p>
      {problem && <p className="error-note" role="alert">{problem}</p>}
      {sales.length > 0 && (
        <>
          <h3 className="small-heading">Sold</h3>
          <ul className="plain-list small">
            {sales.map((s) => (
              <li key={s.id}>
                {s.characterName} bought {s.quantity > 1 ? `${s.quantity} × ` : ''}{s.itemName} for {formatCoins(s.totalCp)}
                <span className="muted"> · {new Date(s.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** The players' side: what's for sale, and a Buy button that pays from the chosen character's money. */
function ShopFront({ page, campaignId, onBought }) {
  const { myCharacters } = useCampaign();
  const [characterId, setCharacterId] = useState(myCharacters[0]?.id ?? null);
  const buyer = useApi(characterId ? `/characters/${characterId}` : null);
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const purse = buyer.data?.character?.purseCp;

  const buy = async (item, quantity) => {
    setBusy(true);
    setNote(null);
    try {
      const res = await api(`/campaigns/${campaignId}/world/stock/${item.id}/buy`, { method: 'POST', body: { characterId, quantity } });
      setNote({ text: res.message });
      buyer.setData((d) => ({ character: { ...d.character, purseCp: res.purseCp } }));
      onBought(res.page);
    } catch (err) {
      setNote({ error: err });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="shop">
      <h2>For sale</h2>
      {myCharacters.length > 0 ? (
        <div className="shop-buyer">
          {myCharacters.length > 1 ? (
            <label>Buying for{' '}
              <select value={characterId} onChange={(e) => setCharacterId(Number(e.target.value))}>
                {myCharacters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          ) : (
            <span>Buying for <strong>{myCharacters[0].name}</strong></span>
          )}
          {purse != null && <span className="purse-total"> · {formatCoins(purse)}</span>}
          {purse === 0 && (
            <span className="muted small"> · Set your money on your <Link to={`/campaigns/${campaignId}/characters/${characterId}`}>sheet</Link>.</span>
          )}
        </div>
      ) : (
        <p className="muted">Make a character in this campaign to shop here.</p>
      )}
      {note?.text && <p className="action-note" role="status">{note.text}</p>}
      <ErrorNote error={note?.error} />
      {page.shop.items.length ? (
        <ul className="shop-list">
          {page.shop.items.map((i) => (
            <ShopItem key={i.id} item={i} canBuy={Boolean(characterId)} purse={purse} busy={busy} onBuy={buy} />
          ))}
        </ul>
      ) : (
        <p className="muted">The shelves are empty.</p>
      )}
    </section>
  );
}

function ShopItem({ item, canBuy, purse, busy, onBuy }) {
  const [quantity, setQuantity] = useState(1);
  const [open, setOpen] = useState(false);
  const soldOut = item.stock === 0;
  const tooDear = purse != null && purse < item.priceCp * quantity;
  return (
    <li className="shop-item">
      <div className="item-main">
        <strong>{item.name}</strong> <span className="shop-price">{formatCoins(item.priceCp)}</span>
        <span className="muted small"> · {item.stock === null ? 'plenty' : soldOut ? 'sold out' : `${item.stock} left`}</span>
        {item.summary && <div className="muted small">{item.summary}</div>}
        {item.description && (
          <button type="button" className="link-button small" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide description' : 'Description'}</button>
        )}
        {open && <p className="item-description">{item.description}</p>}
      </div>
      {canBuy && !soldOut && (
        <div className="item-actions">
          <input type="number" min="1" max={item.stock ?? 99} value={quantity} className="count" aria-label={`How many ${item.name}`}
            onChange={(e) => setQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))} />
          <button type="button" className="button small" disabled={busy || tooDear} title={tooDear ? 'Not enough money' : undefined} onClick={() => onBuy(item, quantity)}>
            Buy
          </button>
        </div>
      )}
    </li>
  );
}
