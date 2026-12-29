import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';

// Each section keeps its ribbon color in every book, so Rules is always brown and Notes always purple.
const SECTION_COLORS = {
  Characters: '#8e2b1e', Character: '#8e2b1e',
  Campaigns: '#2f4a6b', Party: '#2f4a6b',
  Encounters: '#3d5a3a', Initiative: '#3d5a3a',
  Bestiary: '#28504d', Map: '#5a4d22', World: '#6b2f45', Rules: '#6b4a1f', Notes: '#4a2f5a', Dice: '#3f4a52',
};
// For any tab without its own color, in tab order.
const RIBBON_COLORS = ['#8e2b1e', '#2f4a6b', '#3d5a3a', '#6b4a1f', '#4a2f5a', '#3f4a52'];

/** A ribbon's name, with a shorter one for phones where seven ribbons share the width (Character becomes Sheet). */
function RibbonLabel({ tab }) {
  if (!tab.short) return tab.label;
  return (
    <>
      <span className="ribbon-full">{tab.label}</span>
      <span className="ribbon-short">{tab.short}</span>
    </>
  );
}

/**
 * An open book: its title above, the pages inside a leather binding, and colored ribbon tabs down the right edge.
 * tabs is a list of { to, label, active?, end? }. A new turnKey plays the page-turn animation. banner sits under the title.
 */
export default function Book({ title, subtitle, back, tabs, turnKey, banner, children }) {
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  // Clears the note from this page's history, so it doesn't come back on refresh.
  const dismiss = () => navigate({ pathname, search }, { replace: true, state: null });
  return (
    <div className={`open-book ${tabs ? 'has-ribbons' : ''}`}>
      <header className="book-head">
        {back && <Link to={back.to} className="book-back">‹ {back.label}</Link>}
        <p className="book-title">{title}</p>
        {subtitle && <p className="book-subtitle">{subtitle}</p>}
        {banner}
        {state?.notice && (
          <p className="book-notice" role="status">
            {state.notice}
            <button type="button" className="notice-x" onClick={dismiss} aria-label="Dismiss this note">×</button>
          </p>
        )}
      </header>
      <div className="book-body">
        <div className="binding">
          {/* A new key replays the page turn when the tab changes. */}
          <div className="page-turn" key={turnKey ?? pathname}>
            {children}
          </div>
        </div>
        {tabs && (
          <nav className="ribbons" aria-label="Sections of this book">
            {tabs.map((tab, i) => {
              const style = { '--ribbon': SECTION_COLORS[tab.label] ?? RIBBON_COLORS[i % RIBBON_COLORS.length] };
              // A page can say which tab is open itself, for pages that sit under a tab without matching its address.
              if (tab.active !== undefined) {
                return (
                  <Link key={tab.to} to={tab.to} style={style} className={`ribbon ${tab.active ? 'active' : ''}`}
                    aria-current={tab.active ? 'page' : undefined} aria-label={tab.short ? tab.label : undefined}>
                    <RibbonLabel tab={tab} />
                  </Link>
                );
              }
              return (
                <NavLink key={tab.to} to={tab.to} end={tab.end} style={style}
                  className={({ isActive }) => `ribbon ${isActive ? 'active' : ''}`} aria-label={tab.short ? tab.label : undefined}>
                  <RibbonLabel tab={tab} />
                </NavLink>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}

/** Two facing pages. On a phone they stack into one page, left page first. */
export function Spread({ left, right, className = '' }) {
  return (
    <div className={`spread ${className}`}>
      <div className="leaf leaf-left">{left}</div>
      <div className="leaf leaf-right">{right}</div>
    </div>
  );
}

/** The closed book's leather cover, with the title stamped in gold. Something to read or fill in goes beside it. */
export function CoverLayout({ cover, children }) {
  return (
    <div className="cover-layout">
      <div className="cover">
        <div className="cover-frame">
          <Ornament />
          {cover}
          <Ornament />
        </div>
      </div>
      <div className="cover-side">{children}</div>
    </div>
  );
}

/** The little gold flourish above and below the cover's title. */
function Ornament() {
  return (
    <svg className="ornament" width="120" height="28" viewBox="0 0 120 28" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path d="M2 14h40M78 14h40" />
      <path d="M60 3l9 11-9 11-9-11z" />
      <circle cx="60" cy="14" r="2.5" />
    </svg>
  );
}

/** One wide page across the whole book, for things that need the room, like a map. */
export function WholePage({ children, className = '' }) {
  return (
    <div className={`spread whole ${className}`}>
      <div className="leaf leaf-whole">{children}</div>
    </div>
  );
}
