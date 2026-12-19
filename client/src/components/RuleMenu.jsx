import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RULE_TARGETS, ruleUrl } from '../rules/ruleRef.js';

const LONG_PRESS_MS = 550;

/** The rules page inside the book being read, so a campaign's rule opens under its own Rules tab. */
const inThisBook = (url) => {
  const book = window.location.pathname.match(/^\/(campaigns\/\d+|play|gm)(\/|$)/);
  return book ? `/${book[1]}${url}` : url;
};

/**
 * Right-click anything that's a rule (a feat, spell, class feature, skill, condition, item or monster) and choose View
 * to read it in a new tab. On a phone, press and hold. Anything else gets the browser's own menu.
 */
export default function RuleMenu() {
  const [menu, setMenu] = useState(null);
  const navigate = useNavigate();
  const first = useRef(null);
  const press = useRef(null);

  useEffect(() => {
    const open = (target, x, y) => {
      const url = ruleUrl(target);
      if (!url) return false;
      const label = target.dataset.ruleName || target.textContent.trim().slice(0, 60);
      setMenu({ url: inThisBook(url), label, x: Math.min(x, window.innerWidth - 200), y: Math.min(y, window.innerHeight - 110) });
      return true;
    };
    const onContext = (e) => {
      const target = e.target.closest?.(RULE_TARGETS);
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
      const target = e.target.closest?.(RULE_TARGETS);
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

  // Closes on Escape, a click elsewhere, scrolling or resizing, and puts keyboard focus on View when it opens.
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

  if (!menu) return null;
  const view = () => {
    window.open(menu.url, '_blank', 'noopener');
    setMenu(null);
  };
  const here = () => {
    navigate(menu.url);
    setMenu(null);
  };
  return (
    <div className="rule-menu" role="menu" aria-label={`Rules for ${menu.label}`} style={{ left: menu.x, top: menu.y }}>
      <p className="rule-menu-label">{menu.label}</p>
      <button type="button" role="menuitem" ref={first} onClick={view}>View <span className="muted small">in a new tab</span></button>
      <button type="button" role="menuitem" onClick={here}>Open here</button>
    </div>
  );
}
