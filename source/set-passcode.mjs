// Sets the passcode for a title: owner, admin or tester. Only its fingerprint is saved, in staff.js. Use letters and numbers,
// 12 at most, and make it hard to guess: anyone can read the fingerprint, and a short one could be found by trying them all.
//   node source/set-passcode.mjs admin      then type the new passcode and press Enter
import { readFileSync, writeFileSync } from 'node:fs'; import { createInterface } from 'node:readline/promises';
const { stretch, print, cleanPass, makeSeal, TITLES } = await import(new URL('../staff.js', import.meta.url)), at = new URL('../staff.js', import.meta.url), rank = process.argv[2];
if (!TITLES[rank]) throw new Error('Say which title: ' + Object.keys(TITLES).join(', ')); const ask = createInterface({ input: process.stdin, output: process.stdout });
const pass = cleanPass(await ask.question(`New passcode for ${rank}: `)); ask.close(); if (pass.length < 5) throw new Error('Use at least 5 letters and numbers.'); if (pass.length < 8) console.log('This one is short, so it is easier to crack. 8 or more is better.');
const key = await stretch(pass), mark = await print(key); let text = readFileSync(at, 'utf8').replace(new RegExp(`(PRINTS = .*${rank}: ')[^']*'`), (_, a) => a + mark + "'");
if (rank === 'owner') { const seal = await makeSeal(key); text = text.replace(/SEAL = \{.*?\};/, () => `SEAL = { sign: '${seal.sign}', box: '${seal.box}' };`); } // new keys too, so bans signed with the old passcode stop counting
writeFileSync(at, text); console.log('Saved. Raise the version number in index.html and publish.');
