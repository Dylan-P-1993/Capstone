import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import DiceTray from '../components/DiceTray.jsx';
import { Spread } from '../components/Book.jsx';

/** Plain dice for anyone. Character sheets have their own tray with quick rolls. */
export default function DicePage() {
  const { user } = useAuth();
  return (
    <Spread
      left={
        <>
          <p className="eyebrow">Any roll at the table</p>
          <h1 className="title small">Dice</h1>
          <DiceTray title="Roll dice" />
        </>
      }
      right={
        <>
          <h2>Rolls with your bonuses</h2>
          {user.accountType === 'gm' ? (
            <p>
              Initiative is rolled for you when you add monsters or the party to an encounter. Your players get quick
              rolls on their sheets.
            </p>
          ) : (
            <p>
              Every character sheet has quick rolls for attacks, saves, skills and initiative, with that character’s
              bonuses already added. <Link to="/play">Open a character</Link> to use them.
            </p>
          )}
          <p className="muted">
            For something like 2d6+3, set how many dice and the bonus on the left, then press the die.
          </p>
        </>
      }
    />
  );
}
