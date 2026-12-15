import { useParams } from 'react-router-dom';

/** Where the rules pages live: inside the campaign when opened from its Rules tab, otherwise /rules. */
export function useRulesBase() {
  const { id } = useParams();
  return id ? `/campaigns/${id}/rules` : '/rules';
}
