import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RULE_TARGETS, ruleUrl } from '../rules/ruleRef.js';

const LONG_PRESS_MS = 550;
// Numbers on the sheet that know their math (see sheet/math.js), and anything that's a rule.
const TARGETS = `[data-math], ${RULE_TARGETS}`;

/** "+3", "−2" or "0", with a real minus sign. */
const withSign = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
/** A number's math as one line, like "10 + 4 + 2 − 1 = 15". */
const equation = ({ parts, total, bonus }) => {
  const shown = bonus ? withSign(total) : String(total).replace('-', '−');
  if (!parts.length) return shown;
  const terms = parts.map(([, v], i) => (i === 0 ? String(v).replace('-', '−') : v < 0 ? `− ${Math.abs(v)}` : `+ ${v}`));
  return `${terms.join(' ')} = ${shown}`;
};

/** The rules page inside the book being read, so a campaign's rule opens under its own Rules tab. */
const inThisBook = (url) => {
  const book = window.location.pathname.match(/^\/(campaigns\/\d+|play|gm)(\/|$)/);
  return book ? `/${book[1]}${url}` : url;
};

/**
 * Right-click anything that's a rule (a feat, spell, class feature, skill, condition, item or monster) and choose View
 * to read it in a new tab, or a number on the sheet and choose Show math to see what adds up to it. On a phone, press
 * and hold. Anything else, and any box being typed in, gets the browser's own menu.
 */
export default function RuleMenu() {
  const [menu, setMenu] = useState(null);
  const navigate = useNavigate();
  const first = useRef(null);
  const press = useRef(null);
  const box = useRef(null);

  useEffect(() => {
    // A number can sit inside a rule (a feature's text) or be one, so the menu offers whatever applies.
    const open = (target, x, y) => {
      const numberEl = target.closest('[data-math]');
      const ruleEl = target.closest(RULE_TARGETS);
      const math = numberEl ? JSON.parse(numberEl.dataset.math) : null;
      const url = ruleEl ? ruleUrl(ruleEl) : null;
      if (!math && !url) return false;
      const label = math?.title || ruleEl.dataset.ruleName || ruleEl.textContent.trim().slice(0, 60);
      setMenu({ math, url: url && inThisBook(url), label, x, y });
      return true;
    };
    const onContext = (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      const target = e.target.closest?.(TARGETS);
      if (!target) return;
      // The keyboard's menu key has no pointer position, so the menu opens by the thing itself.
      const box = target.getBoundingClientRect();
      const x = e.clientX || box.left;
      const y = e.clientY || box.bottom;
      if (open(target, x, y)) e.preventDefault();
    };
    // Phones without a right-click: press and hold.
    const onDown = (e) => {
      if (e.pointerType !== 'touch') return;
      // In the monster shelf, press and hold picks a monster up to drag it instead.
      if (e.target.closest?.('[data-draggable]')) return;
      if (e.target.closest?.('input, textarea, select')) return;
      const target = e.target.closest?.(TARGETS);
      if (!target) return;
      const { clientX, clientY } = e;
      press.current = { timer: setTimeout(() => { press.current.fired = open(target, clientX, clientY); }, LONG_PRESS_MS), x: clientX, y: clientY };
    };
    const cancel = (e) => {
      const p = press.current;
      if (!p) return;
      if (e.type === 'pointermove' && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10) return;
      clearTimeout(p.timer);
      if (e.type !== 'pointerup' || !p.fired) press.current = null;
    };
    // A long press shouldn't also follow the link under the finger.
    const onClick = (e) => {
      if (press.current?.fired) {
        e.preventDefault();
        e.stopPropagation();
        press.current = null;
      }
    };
    document.addEventListener('contextmenu', onContext);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('pointermove', cancel);
    document.addEventListener('pointerup', cancel);
    document.addEventListener('pointercancel', cancel);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('contextmenu', onContext);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointermove', cancel);
      document.removeEventListener('pointerup', cancel);
      document.removeEventListener('pointercancel', cancel);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  // Closes on Escape, a click elsewhere, scrolling or resizing, and puts keyboard focus on its first button when it opens.
  useEffect(() => {
    if (!menu) return undefined;
    first.current?.focus();
    const close = () => setMenu(null);
    // A scroll still on its way when the menu opened shouldn't close it straight away.
    const opened = Date.now();
    const onScroll = () => Date.now() - opened > 300 && close();
    const onKey = (e) => e.key === 'Escape' && close();
    const onDown = (e) => !e.target.closest?.('.rule-menu') && close();
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [menu]);

  // Moves the menu up or left when it would run off the window.
  useLayoutEffect(() => {
    const r = menu && box.current?.getBoundingClientRect();
    if (!r) return;
    const x = Math.max(8, Math.min(menu.x, window.innerWidth - r.width - 8));
    const y = Math.max(8, Math.min(menu.y, window.innerHeight - r.height - 8));
    if (x !== menu.x || y !== menu.y) setMenu({ ...menu, x, y });
  }, [menu]);

  if (!menu) return null;
  if (menu.showing) {
    const { title, parts, total, bonus, note } = menu.math;
    return (
      <div ref={box} className="rule-menu math-menu" role="dialog" aria-label={`How ${title} is worked out`} style={{ left: menu.x, top: menu.y }}>
        <p className="rule-menu-label">{title}</p>
        <p className="math-equation">{equation(menu.math)}</p>
        <table className="math-lines">
          <tbody>
            {parts.map(([label, v], i) => (
              <tr key={`${label}|${i}`}>
                <td className="math-value">{i === 0 && !bonus ? String(v).replace('-', '−') : withSign(v)}</td>
                <td>{label}</td>
              </tr>
            ))}
            <tr className="math-total">
              <td className="math-value">{bonus ? withSign(total) : String(total).replace('-', '−')}</td>
              <td>Total</td>
            </tr>
          </tbody>
        </table>
        {note && <p className="math-note small">{note}</p>}
        <button type="button" ref={first} className="link-button small" onClick={() => setMenu(null)}>Close</button>
      </div>
    );
  }
  const showMath = () => setMenu({ ...menu, showing: true });
  const view = () => {
    window.open(menu.url, '_blank', 'noopener');
    setMenu(null);
  };
  const here = () => {
    navigate(menu.url);
    setMenu(null);
  };
  return (
    <div ref={box} className="rule-menu" role="menu" aria-label={menu.url ? `Rules for ${menu.label}` : menu.label} style={{ left: menu.x, top: menu.y }}>
      <p className="rule-menu-label">{menu.label}</p>
      {menu.math && <button type="button" role="menuitem" ref={first} onClick={showMath}>Show math <span className="muted small">how it’s worked out</span></button>}
      {menu.url && (
        <>
          <button type="button" role="menuitem" ref={menu.math ? undefined : first} onClick={view}>View <span className="muted small">in a new tab</span></button>
          <button type="button" role="menuitem" onClick={here}>Open here</button>
        </>
      )}
    </div>
  );
}
