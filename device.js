// Which headset is this? The Quest 2 has less than half the graphics power of a Quest 3, so it gets a lighter game: fewer triangles, smaller pictures and less grass.
// ?lite=1 or ?lite=0 at the end of the address tries either one on any device.
export const OLDER = /\bQuest\b(?! ?[3-9])|\bPico (Neo|4)\b/i; // Quest 1, Quest 2, Quest Pro and the Pico headsets with the same chip. The Quest 3, 3S and anything newer keep the full game
export const HEADSET = /OculusBrowser|\bQuest\b|\bPico\b/i;
export const isLite = (agent, query = '') => { const q = new URLSearchParams(query).get('lite'); return q ? q === '1' : OLDER.test(agent); };
export const LITE = isLite(navigator.userAgent, location.search);
