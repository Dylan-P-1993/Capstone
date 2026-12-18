import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { CoverLayout } from '../components/Book.jsx';
import { homeFor } from '../paths.js';
import { useSiteConfig } from '../siteConfig.js';

/** The front page: the book's cover, and a choice between the player's side and the GM's side. */
export default function Landing() {
  const { user, loading } = useAuth();
  const notice = useLocation().state?.notice;
  const plan = useSiteConfig()?.plan;
  if (!loading && user) return <Navigate to={homeFor(user)} replace />;

  return (
    <CoverLayout
      cover={
        <>
          <h1 className="cover-title">Grimoire</h1>
          <p className="cover-tagline">
            Characters, encounters and rules,
            <br />
            bound in one book for the whole table.
          </p>
        </>
      }
    >
      {notice && <p className="cover-notice" role="status">{notice}</p>}
      <h2 className="side-heading">Who’s opening the book?</h2>
      <div className="doors">
        <section className="door" aria-labelledby="door-player">
          <h3 id="door-player">I’m a Player</h3>
          <p>
            Build characters whose sheets do the math, join your GM’s campaign with an invite code, and look up any rule
            mid-session. Free.
          </p>
          <div className="button-row">
            <Link to="/register?as=player" className="button">Sign up as a Player</Link>
            <Link to="/login?as=player" className="button ghost">Log in</Link>
          </div>
        </section>
        <section className="door door-gm" aria-labelledby="door-gm">
          <h3 id="door-gm">I’m a Game Master</h3>
          <p>
            Run campaigns, prepare encounters ahead of time, and track every combatant’s health and conditions while your
            players follow along.{plan && ` ${plan.trialDays}-day free trial, then ${plan.price}.`}
          </p>
          <div className="button-row">
            <Link to="/register?as=gm" className="button">Sign up as a GM</Link>
            <Link to="/login?as=gm" className="button ghost">Log in</Link>
          </div>
        </section>
      </div>
      <p className="side-note">
        Just need a rule? <Link to="/rules">Browse the rules library</Link>, or use the free{' '}
        <Link to="/tools/encounter">encounter</Link> and <Link to="/tools/point-buy">point-buy</Link> calculators. No account needed.
      </p>
    </CoverLayout>
  );
}
