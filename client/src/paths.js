// Addresses that several pages need to agree on.

/** Where an account's own book is: GMs and players each have one. */
export const homeFor = (user) => (user?.accountType === 'gm' ? '/gm' : '/play');

/** A character's sheet: inside its campaign's book, or in the player's own book if it isn't in a campaign. */
export const characterPath = (ch) =>
  ch.campaignId ? `/campaigns/${ch.campaignId}/characters/${ch.id}` : `/play/characters/${ch.id}`;
