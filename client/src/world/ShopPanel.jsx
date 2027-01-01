import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import { ErrorNote } from '../components/Loading.jsx';
import { useCampaign } from '../campaign/CampaignBook.jsx';
import ItemPicker from '../items/ItemPicker.jsx';
import { copperToGold, formatCoins, goldToCopper } from '../../../shared/money.js';
import { DISCOUNT_STEPS, HAGGLE_SKILLS } from '../../../shared/world.js';

/** A shop's shelves. The GM stocks them and sets prices and deals; players haggle and buy with their character's money. */
export default function ShopPanel({ page, gm, campaignId, run, onBought }) {
  return gm ? <ShopStock page={page} campaignId={campaignId} run={run} /> : <ShopFront page={page} campaignId={campaignId} onBought={onBought} />;
}

/** A drop-down of discounts: none, then 5% to 80%. */
function DiscountSelect({ value, onChange, none = 'No sale', label }) {
  return (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label}>
      {none && <option value={0}>{none}</option>}
      {DISCOUNT_STEPS.map((n) => <option key={n} value={n}>{n}% off</option>)}
    </select>
  );
}

/** The GM's side: what's for sale, prices and sales, who gets a discount, haggling, and who bought what. */
function ShopStock({ page, campaignId, run }) {
  const library = useApi(`/campaigns/${campaignId}/items`);
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [problem, setProblem] = useState(null);
  const add = async (source) => {
    const priceCp = price.trim() ? goldToCopper(price) : null;
    if (price.trim() && priceCp === null) {
      setProblem('Type the price in gold pieces, like 12 or 0.5.');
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
  const sale = page.shop.discount;
  return (
    <section className="shop">
      <h2>For sale</h2>
      <ShopDeals page={page} campaignId={campaignId} run={run} />
      {items.length ? (
        <table className="table shop-table">
          <thead><tr><th>Item</th><th>Price (gp)</th><th>Sale</th><th>Left</th><th><span className="sr-only">Remove</span></th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={`${i.id}:${i.priceCp}:${i.stock}:${i.discount}`}>
                <td>
                  <strong>{i.name}</strong>
                  {i.summary && <div className="muted small">{i.summary}</div>}
                  {(i.discount || sale) > 0 && i.priceCp > 0 && (
                    <div className="small sale-note">Sells for {formatCoins(Math.round((i.priceCp * (100 - Math.max(i.discount, sale))) / 100))}</div>
                  )}
                </td>
                <td>
                  <input className="count wide" defaultValue={copperToGold(i.priceCp)} inputMode="decimal" aria-label={`${i.name} price in gold`}
                    onBlur={(e) => {
                      const cp = goldToCopper(e.target.value);
                      if (cp !== null && cp !== i.priceCp) run(`/stock/${i.id}`, 'PATCH', { priceCp: cp });
                    }} />
                  {i.priceCp > 0 && <button type="button" className="link-button small" onClick={() => run(`/stock/${i.id}`, 'PATCH', { priceCp: 0 })}>Free</button>}
                  {i.priceCp === 0 && <div className="small sale-note">Free</div>}
                </td>
                <td><DiscountSelect value={i.discount} label={`Sale on ${i.name}`} onChange={(n) => run(`/stock/${i.id}`, 'PATCH', { discount: n })} /></td>
                <td>
                  <input className="count" defaultValue={i.stock ?? ''} placeholder="Plenty" inputMode="numeric" aria-label={`How many ${i.name} are left`}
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
        <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price (gp)" inputMode="decimal" aria-label="Price in gold" className="count wide" />
        <input value={stock} onChange={(e) => setStock(e.target.value)} placeholder="How many" inputMode="numeric" aria-label="How many in stock (blank for plenty)" className="count wide" />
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
                {s.discount > 0 && ` (${s.discount}% off)`}
                <span className="muted"> · {new Date(s.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** The GM's deals: a sale on the whole shop, haggling, and discounts for particular characters. */
function ShopDeals({ page, campaignId, run }) {
  const party = useApi(`/campaigns/${campaignId}/characters`);
  const haggle = page.shop.haggle;
  const [skill, setSkill] = useState(haggle?.skill ?? 'Diplomacy');
  const [dc, setDc] = useState(String(haggle?.dc ?? 15));
  const [pct, setPct] = useState(haggle?.pct ?? 10);
  const [who, setWho] = useState('');
  const [off, setOff] = useState(10);
  const [permanent, setPermanent] = useState(false);
  const setHaggle = (on, changes = {}) => {
    const next = { skill, dc: Number(dc) || 15, pct, ...changes };
    run(`/pages/${page.id}/shop`, 'PATCH', { haggle: on ? next : null });
  };
  const customers = page.shop.customers;
  const others = (party.data?.characters || []).filter((c) => !customers.some((x) => x.characterId === c.id));
  return (
    <div className="shop-deals">
      <div className="deal-row">
        <span className="deal-label">Whole shop</span>
        <DiscountSelect value={page.shop.discount} label="Sale on the whole shop" onChange={(n) => run(`/pages/${page.id}/shop`, 'PATCH', { discount: n })} />
        <span className="muted small">An item’s own sale counts instead if it’s bigger.</span>
      </div>
      <div className="deal-row">
        <label className="check deal-label"><input type="checkbox" checked={Boolean(haggle)} onChange={(e) => setHaggle(e.target.checked)} /> Haggling</label>
        {haggle ? (
          <>
            <select value={skill} aria-label="Haggling skill" onChange={(e) => { setSkill(e.target.value); setHaggle(true, { skill: e.target.value }); }}>
              {HAGGLE_SKILLS.map((s) => <option key={s}>{s}</option>)}
            </select>
            <label className="inline">DC <input className="count" type="number" min="1" max="60" value={dc} onChange={(e) => setDc(e.target.value)}
              onBlur={() => Number(dc) !== haggle.dc && setHaggle(true)} aria-label="Haggling DC" /></label>
            <span className="muted small">success takes</span>
            <DiscountSelect value={pct} none={null} label="Haggling discount" onChange={(n) => { setPct(n); setHaggle(true, { pct: n }); }} />
            <button type="button" className="link-button small" onClick={() => run(`/pages/${page.id}/haggles/reset`, 'POST')}>Let everyone try again</button>
          </>
        ) : (
          <span className="muted small">Let players roll a skill check for a better price, once per item.</span>
        )}
      </div>
      <div className="deal-row customers">
        <span className="deal-label">Customers</span>
        {customers.map((c) => (
          <span key={c.characterId} className="chip">
            {c.name}: {c.discount}% off{c.permanent ? ', always' : ', next purchase'}
            <button type="button" className="chip-x" aria-label={`End ${c.name}’s discount`} onClick={() => run(`/pages/${page.id}/customers/${c.characterId}`, 'DELETE')}>×</button>
          </span>
        ))}
        {others.length > 0 && (
          <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (who) run(`/pages/${page.id}/customers/${who}`, 'PUT', { discount: off, permanent }).then((r) => r && setWho('')); }}>
            <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Character to give a discount">
              <option value="">Give a discount to…</option>
              {others.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <DiscountSelect value={off} none={null} label="Their discount" onChange={setOff} />
            <label className="check small"><input type="checkbox" checked={permanent} onChange={(e) => setPermanent(e.target.checked)} /> Always at this shop</label>
            <button type="submit" className="button small" disabled={!who}>Give</button>
          </form>
        )}
      </div>
    </div>
  );
}

/** The players' side: prices for the chosen character, haggling, and a Buy button that pays from their money. */
function ShopFront({ page, campaignId, onBought }) {
  const { myCharacters } = useCampaign();
  const [characterId, setCharacterId] = useState(myCharacters[0]?.id ?? null);
  const buyer = useApi(characterId ? `/characters/${characterId}` : null);
  const deals = useApi(characterId ? `/campaigns/${campaignId}/world/pages/${page.id}/deals?characterId=${characterId}` : null);
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const purse = buyer.data?.character?.purseCp;
  const dealOf = (id) => deals.data?.deals.find((d) => d.stockId === id);

  const send = async (url, body) => {
    setBusy(true);
    setNote(null);
    try {
      const res = await api(`/campaigns/${campaignId}/world${url}`, { method: 'POST', body: { characterId, ...body } });
      setNote({ text: res.message });
      deals.setData(() => ({ deals: res.deals, customer: res.customer }));
      if (res.purseCp != null) buyer.setData((d) => ({ character: { ...d.character, purseCp: res.purseCp } }));
      if (res.page) onBought(res.page);
    } catch (err) {
      setNote({ error: err });
    } finally {
      setBusy(false);
    }
  };
  const customer = deals.data?.customer;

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
          {/* Under a character picker the money gets its own line; beside one name it follows a dot. */}
          {purse != null && (myCharacters.length > 1
            ? <div className="small">Money: <span className="purse-total">{formatCoins(purse)}</span></div>
            : <span className="purse-total"> · {formatCoins(purse)}</span>)}
          {purse === 0 && (
            <span className="muted small">{myCharacters.length > 1 ? '' : ' · '}Set your money on your <Link to={`/campaigns/${campaignId}/characters/${characterId}`}>sheet</Link>.</span>
          )}
          {customer && <div className="small sale-note">You get {customer.discount}% off here{customer.permanent ? '' : ' on your next purchase'}.</div>}
          {page.shop.discount > 0 && <div className="small sale-note">Everything is {page.shop.discount}% off.</div>}
        </div>
      ) : (
        <p className="muted">Make a character in this campaign to shop here.</p>
      )}
      {note?.text && <p className="action-note" role="status">{note.text}</p>}
      <ErrorNote error={note?.error} />
      {page.shop.items.length ? (
        <ul className="shop-list">
          {page.shop.items.map((i) => (
            <ShopItem key={i.id} item={i} deal={dealOf(i.id)} haggleSkill={page.shop.haggle?.skill} canBuy={Boolean(characterId)} purse={purse} busy={busy}
              onBuy={(quantity) => send(`/stock/${i.id}/buy`, { quantity })} onHaggle={() => send(`/stock/${i.id}/haggle`, {})} />
          ))}
        </ul>
      ) : (
        <p className="muted">The shelves are empty.</p>
      )}
    </section>
  );
}

function ShopItem({ item, deal, haggleSkill, canBuy, purse, busy, onBuy, onHaggle }) {
  const [quantity, setQuantity] = useState(1);
  const [open, setOpen] = useState(false);
  const soldOut = item.stock === 0;
  const price = deal?.priceCp ?? item.priceCp;
  const tooDear = purse != null && purse < price * quantity;
  const h = deal?.haggle;
  return (
    <li className="shop-item">
      <div className="item-main">
        <strong>{item.name}</strong>{' '}
        {deal?.pct > 0 && <s className="muted small">{formatCoins(item.priceCp)}</s>}{' '}
        <span className="shop-price">{price === 0 ? 'Free' : formatCoins(price)}</span>
        <span className="muted small"> · {item.stock === null ? 'plenty' : soldOut ? 'sold out' : `${item.stock} left`}</span>
        {deal?.off.length > 0 && <div className="small sale-note">{deal.off.map((o) => `${o.label} ${o.pct}%`).join(' + ')} off</div>}
        {h && (
          <div className="muted small">
            Haggled with {h.skill}: {h.total} vs DC {h.dc}, {h.success ? (h.used ? 'used on a purchase' : `${h.pct}% off your next one`) : 'no luck'}.
          </div>
        )}
        {item.summary && <div className="muted small">{item.summary}</div>}
        {item.description && (
          <button type="button" className="link-button small" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide description' : 'Description'}</button>
        )}
        {open && <p className="item-description">{item.description}</p>}
      </div>
      {canBuy && !soldOut && (
        <div className="item-actions">
          {haggleSkill && !h && price > 0 && (
            <button type="button" className="button small ghost" disabled={busy} title={`Roll ${haggleSkill} for a better price`} onClick={onHaggle}>Haggle</button>
          )}
          <input type="number" min="1" max={item.stock ?? 99} value={quantity} className="count" aria-label={`How many ${item.name}`}
            onChange={(e) => setQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))} />
          <button type="button" className="button small" disabled={busy || tooDear} title={tooDear ? `Not enough money: it costs ${formatCoins(price * quantity)}, and there’s ${formatCoins(purse)} in the purse` : undefined} onClick={() => onBuy(quantity)}>
            Buy
          </button>
        </div>
      )}
    </li>
  );
}
