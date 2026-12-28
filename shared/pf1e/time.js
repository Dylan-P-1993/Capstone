// What a stretch of time outside a fight does to effects that are running.

// What ends in this many rounds (600 is an hour). Rage, songs and bane spend their rounds left and run out.
// Returns what ends, the rounds spent from each daily use, and how long each paid-for effect kept going.
export function runOut(effects, daily, rounds) {
  const spent = {};
  const ending = [];
  const ran = {};
  for (const e of effects) {
    const a = e.ability || {};
    const timed = e.roundsLeft != null && e.roundsLeft <= rounds;
    const paid = a.perRound && a.daily;
    if (!timed && !paid && !a.untilTurn && !(a.group && a.owner === false)) continue;
    if (paid) {
      const d = daily.find((x) => x.key === a.daily);
      const n = Math.max(0, Math.min(rounds, (d ? d.max - d.used : 0) - (spent[a.daily] || 0)));
      spent[a.daily] = (spent[a.daily] || 0) + n;
      ran[e.id] = n;
      ending.push({ ...e, ability: { ...a, rounds: (a.rounds || 1) + n } });
    } else ending.push(e);
  }
  return { ending, spent, ran };
}
