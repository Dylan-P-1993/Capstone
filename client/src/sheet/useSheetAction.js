import { useState } from 'react';
import { api } from '../api.js';

/**
 * Sends one change to a character (cast a spell, drink a potion…) and shows the sheet the server sends back.
 * note is what happened, in words, or the error, shown next to the part of the sheet that made the change.
 */
export function useSheetAction(characterId, onCharacter) {
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const act = async (path, { method = 'POST', body } = {}) => {
    setBusy(true);
    try {
      const res = await api(`/characters/${characterId}${path}`, { method, body });
      onCharacter(res.character);
      setNote(res.message ? { text: res.message } : null);
      return true;
    } catch (err) {
      setNote({ error: err });
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { act, note, busy };
}
