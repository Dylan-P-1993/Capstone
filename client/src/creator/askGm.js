import { useAuth } from '../auth/AuthContext.jsx';

// Players are told to check rarer picks with their GM; a GM making an NPC isn't.
export function useAskGm() {
  const { user } = useAuth();
  return user?.accountType === 'gm' ? '' : ' Check with your GM first.';
}
