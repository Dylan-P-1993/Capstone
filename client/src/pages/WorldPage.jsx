import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApi } from '../hooks/useApi.js';
import Loading, { ErrorNote } from '../components/Loading.jsx';
import { Spread } from '../components/Book.jsx';
import { useCampaign } from '../campaign/CampaignBook.jsx';
import PageView from '../world/PageView.jsx';
import ItemLibrary from '../world/ItemLibrary.jsx';
import { PAGE_KINDS, STARTER_TABS } from '../../../shared/world.js';

/**
 * The campaign's world book: the GM's own tabs of pages on the left, the open page on the right.
 * Players see only the pages, and the parts of pages, the GM has shown them. library opens the GM's item library.
 */
export default function WorldPage({ library = false }) {
  const { campaign } = useCampaign();
  const { pageId } = useParams();
  const gm = campaign.role === 'gm';
  const base = `/campaigns/${campaign.id}/world`;
  const index = useApi(`/campaigns/${campaign.id}/world`);
  const page = useApi(pageId ? `/campaigns/${campaign.id}/world/pages/${pageId}` : null);
  const [chosenTab, setChosenTab] = useState(null);
  const tabs = index.data?.tabs || [];
  const openPage = page.data?.page;
  const tabId = library ? 'items' : chosenTab ?? openPage?.tabId ?? tabs[0]?.id ?? null;
  const tab = tabs.find((t) => t.id === tabId);

  // The browser tab names the open page, like "Saltmarsh Landing · The Sunken Crown".
  const openTitle = openPage?.title;
  useEffect(() => {
    if (openTitle) document.title = `${openTitle} · ${campaign.name} · Grimoire`;
  }, [openTitle, campaign.name]);

  // On a phone the page opens below the long list, so it's scrolled into view.
  const openId = openPage?.id;
  useEffect(() => {
    if (openId && window.matchMedia('(max-width: 800px)').matches) {
      document.querySelector('.world .leaf-right')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [openId]);

  // A change to a page can change the list too: its name, whether players see it, or which tab it's in.
  const pageChanged = (next) => {
    if (next) page.setData(() => ({ page: next }));
    index.reload();
  };

  let right;
  if (library) right = <ItemLibrary campaignId={campaign.id} />;
  else if (pageId && page.error) right = <ErrorNote error={page.error} onRetry={page.reload} />;
  else if (pageId && !openPage) right = <Loading />;
  else if (openPage) right = <PageView key={openPage.id} page={openPage} gm={gm} base={base} tabs={tabs} campaignId={campaign.id} onChange={pageChanged} />;
  else right = <WorldWelcome gm={gm} empty={!tabs.length} />;

  return (
    <Spread
      className="world"
      left={
        <div className="world-index">
          <p className="eyebrow">World book</p>
          {index.loading && <Loading />}
          <ErrorNote error={index.error} onRetry={index.reload} />
          {index.data && (
            <>
              <TabStrip tabs={tabs} tabId={tabId} gm={gm} base={base} onPick={setChosenTab} />
              {gm && !tabs.length && <StarterTabs campaignId={campaign.id} onDone={index.reload} />}
              {!gm && !tabs.length && <p className="muted">Your GM hasn’t shared anything about the world yet. Pages they show you appear here.</p>}
              {tab && (
                <TabPages tab={tab} tabs={tabs} gm={gm} base={base} openId={openPage?.id} campaignId={campaign.id}
                  onChange={() => { index.reload(); setChosenTab(null); }} />
              )}
              {gm && library && <p className="muted small">Homebrew items you make here can be handed out as loot from any character sheet, or stocked in shops.</p>}
            </>
          )}
        </div>
      }
      right={right}
    />
  );
}

/** The row of tabs across the top of the left page. The GM also gets the item library and a way to add a tab. */
function TabStrip({ tabs, tabId, gm, base, onPick }) {
  const navigate = useNavigate();
  const pick = (id) => {
    onPick(id);
    navigate(base);
  };
  return (
    <div className="world-tabs" role="tablist" aria-label="World book tabs">
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={t.id === tabId} className={`world-tab ${t.id === tabId ? 'on' : ''}`} onClick={() => pick(t.id)}>
          {t.name}
        </button>
      ))}
      {gm && (
        <Link to={`${base}/items`} role="tab" aria-selected={tabId === 'items'} className={`world-tab library-tab ${tabId === 'items' ? 'on' : ''}`}>
          Item library
        </Link>
      )}
      {gm && <NewTab tabs={tabs} onPick={pick} />}
    </div>
  );
}

/** A small form for a new tab. */
function NewTab({ onPick }) {
  const { campaign } = useCampaign();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    try {
      const { tabs } = await api(`/campaigns/${campaign.id}/world/tabs`, { method: 'POST', body: { name } });
      setName('');
      setOpen(false);
      onPick(tabs[0].id);
    } catch (err) {
      setError(err);
    }
  };
  if (!open) return <button type="button" className="world-tab add-tab" onClick={() => setOpen(true)} aria-label="Add a tab">+ Tab</button>;
  return (
    <form className="add-row new-tab" onSubmit={submit}>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Like Factions or Gods" aria-label="New tab name" autoFocus />
      <button type="submit" className="button small" disabled={!name.trim()}>Add tab</button>
      <button type="button" className="link-button" onClick={() => setOpen(false)}>Cancel</button>
      <ErrorNote error={error} />
    </form>
  );
}

/** For a GM with an empty world book: start with the usual tabs, or make their own with + Tab. */
function StarterTabs({ campaignId, onDone }) {
  const [error, setError] = useState(null);
  const start = async () => {
    try {
      await api(`/campaigns/${campaignId}/world/tabs`, { method: 'POST', body: { starter: true } });
      onDone();
    } catch (err) {
      setError(err);
    }
  };
  return (
    <div className="world-start">
      <p>Your world book is empty. Make tabs for whatever your world needs, or start with the usual ones.</p>
      <button type="button" className="button" onClick={start}>Start with {STARTER_TABS.join(', ')}</button>
      <ErrorNote error={error} />
    </div>
  );
}

/** The open tab: its pages, and for the GM, ways to rename, move or delete it and to add pages. */
function TabPages({ tab, tabs, gm, base, openId, campaignId, onChange }) {
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(tab.name);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('page');
  const [error, setError] = useState(null);
  const path = `/campaigns/${campaignId}/world`;
  const run = async (work) => {
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err);
    }
  };
  const at = tabs.findIndex((t) => t.id === tab.id);

  const addPage = (e) => {
    e.preventDefault();
    run(async () => {
      const { page } = await api(`${path}/pages`, { method: 'POST', body: { tabId: tab.id, title, kind } });
      setTitle('');
      onChange();
      navigate(`${base}/${page.id}`);
    });
  };

  return (
    <div className="tab-pages">
      {gm && (
        <div className="tab-tools">
          {renaming ? (
            <form className="add-row" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`${path}/tabs/${tab.id}`, { method: 'PATCH', body: { name } }); setRenaming(false); onChange(); }); }}>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Tab name" autoFocus />
              <button type="submit" className="button small" disabled={!name.trim()}>Save</button>
              <button type="button" className="link-button" onClick={() => setRenaming(false)}>Cancel</button>
            </form>
          ) : (
            <>
              <button type="button" className="link-button" onClick={() => { setName(tab.name); setRenaming(true); }}>Rename tab</button>
              <button type="button" className="link-button" disabled={at <= 0} onClick={() => run(async () => { await api(`${path}/tabs/${tab.id}`, { method: 'PATCH', body: { move: -1 } }); onChange(); })}>Move left</button>
              <button type="button" className="link-button" disabled={at >= tabs.length - 1} onClick={() => run(async () => { await api(`${path}/tabs/${tab.id}`, { method: 'PATCH', body: { move: 1 } }); onChange(); })}>Move right</button>
              <button type="button" className="link-button danger" onClick={() => window.confirm(`Delete the ${tab.name} tab and all ${tab.pages.length} of its pages? This can’t be undone.`)
                && run(async () => { await api(`${path}/tabs/${tab.id}`, { method: 'DELETE' }); onChange(); navigate(base); })}>Delete tab</button>
            </>
          )}
        </div>
      )}
      <ErrorNote error={error} />
      {tab.pages.length ? (
        <ul className="world-pages">
          {tab.pages.map((p) => (
            <li key={p.id} className={p.id === openId ? 'open' : ''}>
              <Link to={`${base}/${p.id}`} aria-current={p.id === openId ? 'page' : undefined}>{p.title}</Link>
              <span className="kind-badge">{PAGE_KINDS[p.kind]}</span>
              {gm && !p.visible && <span className="hidden-badge" title="Players can’t see this page">hidden</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{gm ? 'No pages in this tab yet.' : 'Nothing here yet.'}</p>
      )}
      {gm && (
        <>
          <form className="add-row new-page" onSubmit={addPage}>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="New page, like Sandpoint" aria-label="New page title" />
            <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind of page">
              {Object.entries(PAGE_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <button type="submit" className="button small" disabled={!title.trim()}>Add page</button>
          </form>
          <p className="small">
            <Link to={`${base}/npc/new?tab=${tab.id}`}>Make an NPC with the character creator</Link>
            <span className="muted"> · gives them a full stat sheet and a page here</span>
          </p>
        </>
      )}
    </div>
  );
}

/** The right page before anything is opened. */
function WorldWelcome({ gm, empty }) {
  return (
    <div className="empty-state">
      <h1 className="title small">{gm ? 'Your world' : 'The world'}</h1>
      {gm ? (
        <p className="muted">
          {empty ? 'Make some tabs on the left, then add towns, people, shops and lore.' : 'Pick a page on the left, or add one.'}{' '}
          New pages start hidden. Show a page when the party learns about it, and keep its secret sections hidden.
          Relate pages to each other, like who lives where or who owns which shop.
        </p>
      ) : (
        <p className="muted">{empty ? 'Nothing to read yet. When your GM shows the party a town, a person or some lore, it opens here.' : 'Pick a page on the left to read what your party knows about it.'}</p>
      )}
    </div>
  );
}
