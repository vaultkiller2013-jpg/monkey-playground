// The public lobbies: open rooms that anybody can join from the computer without a code. Each one is an ordinary room with a fixed code.
// There is no server with a list of rooms. Instead the computer asks whoever runs each lobby how many are in it (look() in p2p.js). The question and the answer are notes on connections that are never made, so looking at the list shows nobody your internet address.
export const LOBBIES = [['LOBBY1', 'Banana'], ['LOBBY2', 'Coconut'], ['LOBBY3', 'Mango'], ['LOBBY4', 'Papaya'], ['LOBBY5', 'Kiwi'], ['LOBBY6', 'Lychee']]; // at most six fit on the computer's screen
export const isLobby = code => LOBBIES.some(([c]) => c === code), roomName = code => { const l = LOBBIES.find(([c]) => c === code); return l ? l[1] + ' lobby' : 'Room ' + code; };
export const SEATS = 12, order = counts => { const n = c => counts.get(c) ?? 0; return LOBBIES.map(([c]) => c).filter(c => n(c) < SEATS).sort((a, b) => n(b) - n(a)); }; // where Quick join tries first: the busiest one with room left

// Whoever joins a public lobby for the first time reads what that means. Remembered in this browser
const KEY = 'monkey-public'; let told = false; try { told = localStorage.getItem(KEY) === '1'; } catch { /* asked once per visit */ }
export const knows = () => told, agree = () => { told = true; try { localStorage.setItem(KEY, '1'); } catch { /* until the page closes */ } };
