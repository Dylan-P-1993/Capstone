import DiceTray from '../components/DiceTray.jsx';

/** Plain dice for anyone. Character sheets have their own tray with quick rolls. */
export default function DicePage() {
  return (
    <div className="book single">
      <div className="page">
        <h1 className="title small">Dice</h1>
        <p className="muted">For rolls with your bonuses added, use the quick rolls on your character sheet.</p>
        <DiceTray title="Roll dice" />
      </div>
    </div>
  );
}
