import { useLocation } from 'react-router-dom';

/** Where the rules pages live: inside whichever book is open (a campaign, a player's or a GM's), otherwise /rules. */
export function useRulesBase() {
  const { pathname } = useLocation();
  const book = pathname.match(/^\/(campaigns\/\d+|play|gm)(\/|$)/);
  return book ? `/${book[1]}/rules` : '/rules';
}
