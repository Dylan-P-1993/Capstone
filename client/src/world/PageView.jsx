import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorNote } from '../components/Loading.jsx';
import ShopPanel from './ShopPanel.jsx';
import { PAGE_KINDS } from '../../../shared/world.js';

/**
 * One page of the world book. The GM edits it: its sections (each shown or hidden), how it relates to other pages,
 * an NPC's stat sheet and a shop's stock. Players read the parts they're shown and can buy from shops.
 */
export default function PageView({ page, gm, base, tabs, campaignId, onChange }) {
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const path = `/campaigns/${campaignId}/world`;
  // Every change sends back the whole page, which replaces the one on screen.
  const run = async (url, method, body) => {
    setError(null);
    try {
      const res = await api(`${path}${url}`, { method, body });
      if (res?.page) onChange(res.page);
      return res;
    } catch (err) {
      setError(err);
      return null;
    }
  };

  if (!gm) return <PlayerPage page={page} base={base} campaignId={campaignId} onChange={onChange} />;

  const remove = async () => {
    const extra = page.character ? ' Its NPC’s stat sheet goes too.' : '';
    if (!window.confirm(`Delete ${page.title}? This can’t be undone.${extra}`)) return;
    try {
      await api(`${path}/pages/${page.id}`, { method: 'DELETE' });
      onChange(null);
      navigate(base);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <article className="world-page">
      <PageHead page={page} tabs={tabs} run={run} onDelete={remove} />
      <ErrorNote error={error} />
      {page.kind === 'npc' && <NpcPanel page={page} base={base} campaignId={campaignId} />}
      {page.blocks.map((b, i) => (
        <BlockEditor key={`${b.id}:${b.heading}:${b.body}:${b.visible}`} block={b} first={i === 0} last={i === page.blocks.length - 1} run={run} />
      ))}
      <button type="button" className="button small ghost" onClick={() => run(`/pages/${page.id}/blocks`, 'POST', { heading: '' })}>Add a section</button>
      {page.kind === 'shop' && <ShopPanel page={page} gm campaignId={campaignId} run={run} />}
      <Related page={page} gm tabs={tabs} base={base} run={run} />
    </article>
  );
}

/** The GM's page heading: title, kind, which tab it's in, and whether players can see it. */
function PageHead({ page, tabs, run, onDelete }) {
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(page.title);
  return (
    <header className="world-page-head">
      <p className="eyebrow">{PAGE_KINDS[page.kind]}</p>
      {renaming ? (
        <form className="add-row" onSubmit={async (e) => { e.preventDefault(); if (await run(`/pages/${page.id}`, 'PATCH', { title })) setRenaming(false); }}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} aria-label="Page title" autoFocus />
          <button type="submit" className="button small" disabled={!title.trim()}>Save</button>
          <button type="button" className="link-button" onClick={() => setRenaming(false)}>Cancel</button>
        </form>
      ) : (
        <h1 className="title small">{page.title}</h1>
      )}
      <div className="page-tools">
        <button type="button" className={`visibility ${page.visible ? 'shown' : ''}`} aria-pressed={page.visible}
          onClick={() => run(`/pages/${page.id}`, 'PATCH', { visible: !page.visible })}>
          {page.visible ? 'Players can see this page' : 'Hidden from players'}
        </button>
        <label>Kind
          <select value={page.kind} onChange={(e) => run(`/pages/${page.id}`, 'PATCH', { kind: e.target.value })}>
            {Object.entries(PAGE_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Tab
          <select value={page.tabId} onChange={(e) => run(`/pages/${page.id}`, 'PATCH', { tabId: Number(e.target.value) })}>
            {tabs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        {!renaming && <button type="button" className="link-button" onClick={() => { setTitle(page.title); setRenaming(true); }}>Rename</button>}
        <button type="button" className="link-button" onClick={() => run(`/pages/${page.id}`, 'PATCH', { move: -1 })}>Move up</button>
        <button type="button" className="link-button" onClick={() => run(`/pages/${page.id}`, 'PATCH', { move: 1 })}>Move down</button>
        <button type="button" className="link-button danger" onClick={onDelete}>Delete page</button>
      </div>
    </header>
  );
}

/** An NPC's numbers from their stat sheet, or a way to build one with the character creator. */
function NpcPanel({ page, base, campaignId }) {
  const c = page.character;
  if (!c) {
    return (
      <div className="npc-panel">
        <p className="muted">No stats yet.</p>
        <Link to={`${base}/npc/new?page=${page.id}`} className="button small">Build stats with the character creator</Link>
      </div>
    );
  }
  return (
    <div className="npc-panel">
      <p>
        <strong>{c.name}</strong> · {c.race} {c.classes} · HP {c.hp} · AC {c.ac}
      </p>
      <p className="small">
        <Link to={`/campaigns/${campaignId}/characters/${c.id}`}>Open the stat sheet</Link>
        <span className="muted"> · only you can see it. Give loot and change gear there.</span>
      </p>
    </div>
  );
}

/** One section of a page: its heading and text, saved when you click away, and whether players see it. */
function BlockEditor({ block, first, last, run }) {
  const [heading, setHeading] = useState(block.heading);
  const [body, setBody] = useState(block.body);
  const save = () => {
    if (heading !== block.heading || body !== block.body) run(`/blocks/${block.id}`, 'PATCH', { heading, body });
  };
  return (
    <section className={`world-block ${block.visible ? '' : 'secret'}`}>
      <div className="block-head">
        <input className="block-heading" value={heading} onChange={(e) => setHeading(e.target.value)} onBlur={save}
          maxLength={120} placeholder="Section heading (optional)" aria-label="Section heading" />
        <button type="button" className={`visibility small ${block.visible ? 'shown' : ''}`} aria-pressed={block.visible}
          onClick={() => run(`/blocks/${block.id}`, 'PATCH', { visible: !block.visible })}>
          {block.visible ? 'Shown' : 'Hidden'}
        </button>
        <button type="button" className="step" aria-label="Move this section up" disabled={first} onClick={() => run(`/blocks/${block.id}`, 'PATCH', { move: -1 })}>↑</button>
        <button type="button" className="step" aria-label="Move this section down" disabled={last} onClick={() => run(`/blocks/${block.id}`, 'PATCH', { move: 1 })}>↓</button>
        <button type="button" className="chip-x" aria-label="Delete this section"
          onClick={() => (!block.body || window.confirm('Delete this section?')) && run(`/blocks/${block.id}`, 'DELETE')}>×</button>
      </div>
      <textarea value={body} onChange={(e) => setBody(e.target.value)} onBlur={save} rows={Math.min(14, Math.max(3, body.split('\n').length + 1))}
        maxLength={20000} placeholder={block.visible ? 'What the players can read here' : 'Only you can read this'} aria-label={`${heading || 'Section'} text`} />
    </section>
  );
}

/** A relation in words, read from this page's side: "owns The Barnacle Outfitters", or "Venn owns this". */
function Relation({ link, base }) {
  const other = <Link to={`${base}/${link.page.id}`}>{link.page.title}</Link>;
  if (!link.label) return <>Related to {other}</>;
  return link.outgoing ? <>{link.label[0].toUpperCase() + link.label.slice(1)} {other}</> : <>{other} {link.label} this</>;
}

/** The pages this one is related to. The GM can add and remove relations; players see the ones to pages they can see. */
function Related({ page, gm, tabs, base, run }) {
  const [to, setTo] = useState('');
  const [label, setLabel] = useState('');
  const linked = new Set(page.links.map((l) => l.page.id));
  const add = async (e) => {
    e.preventDefault();
    if (await run(`/pages/${page.id}/links`, 'POST', { toPageId: Number(to), label })) {
      setTo('');
      setLabel('');
    }
  };
  if (!gm && !page.links.length) return null;
  return (
    <section className="related">
      <h2>Related</h2>
      {page.links.length ? (
        <ul className="plain-list">
          {page.links.map((l) => (
            <li key={l.id}>
              <span className="kind-badge">{PAGE_KINDS[l.page.kind]}</span> <Relation link={l} base={base} />
              {gm && !l.page.visible && <span className="hidden-badge">hidden</span>}
              {gm && <button type="button" className="chip-x" aria-label={`Remove the relation to ${l.page.title}`} onClick={() => run(`/links/${l.id}?page=${page.id}`, 'DELETE')}>×</button>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">Not related to anything yet. Players see relations only to pages they can see.</p>
      )}
      {gm && (
        <form className="add-row" onSubmit={add}>
          <span className="muted small">{page.title}</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="Like lives in, owns" aria-label="How they’re related" className="relation-label" />
          <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="Related page">
            <option value="">Pick a page…</option>
            {tabs.map((t) => (
              <optgroup key={t.id} label={t.name}>
                {t.pages.filter((p) => p.id !== page.id && !linked.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </optgroup>
            ))}
          </select>
          <button type="submit" className="button small" disabled={!to}>Relate</button>
        </form>
      )}
    </section>
  );
}

/** What players read: the shown sections as plain text, related pages, and the shop if it is one. */
function PlayerPage({ page, base, campaignId, onChange }) {
  return (
    <article className="world-page">
      <p className="eyebrow">{PAGE_KINDS[page.kind]}</p>
      <h1 className="title small">{page.title}</h1>
      {page.blocks.map((b) => (
        <section key={b.id} className="world-read">
          {b.heading && <h2>{b.heading}</h2>}
          {b.body.split(/\n{2,}/).filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}
        </section>
      ))}
      {!page.blocks.length && <p className="muted">Your GM hasn’t shared anything more about this yet.</p>}
      {page.kind === 'shop' && <ShopPanel page={page} gm={false} campaignId={campaignId} onBought={onChange} />}
      <Related page={page} gm={false} tabs={[]} base={base} />
    </article>
  );
}
