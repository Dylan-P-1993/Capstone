// Addresses that several pages need to agree on.

/** Where an account's own book is: GMs and players each have one. */
export const homeFor = (user) => (user?.accountType === 'gm' ? '/gm' : '/play');

/** A character's sheet: inside its campaign's book (an NPC's is in its world's campaign), or in the player's own book. */
export const characterPath = (ch) => {
  const campaign = ch.campaignId ?? ch.npcOf;
  return campaign ? `/campaigns/${campaign}/characters/${ch.id}` : `/play/characters/${ch.id}`;
};
