// A basic name filter for public tables, leaderboards and leagues. Names that match get replaced.
// Short words only match a whole word; longer ones match anywhere (after undoing 1337-speak).
const WHOLE = ['ass', 'fag', 'fags', 'cum', 'jap', 'kike', 'spic', 'wop', 'gook', 'coon', 'homo', 'tit', 'tits', 'piss', 'cock', 'dick', 'twat', 'slut', 'whore', 'hoe', 'rape', 'nazi', 'kkk', 'hitler', 'anal', 'porn', 'sex', 'crap'];
const ANY = ['fuck', 'shit', 'bitch', 'cunt', 'nigg', 'nigga', 'faggot', 'retard', 'asshole', 'bastard', 'dildo', 'penis', 'vagina', 'pussy', 'wank', 'jizz', 'blowjob', 'rapist', 'molest', 'pedo', 'chink', 'tranny', 'motherf', 'cocksuck', 'heil'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i' };
export function nameOk(name) {
  const low = String(name || '').toLowerCase().replace(/[0-9@$!|]/g, (c) => LEET[c] || c);
  const squashed = low.replace(/[^a-z]/g, '');
  if (ANY.some((w) => squashed.includes(w))) return false;
  const words = low.split(/[^a-z]+/).filter(Boolean);
  return !words.some((w) => WHOLE.includes(w) || WHOLE.includes(w.replace(/(.)\1+/g, '$1')));
}
export const safeName = (n, fb = 'Player') => (nameOk(n) ? n : fb);
