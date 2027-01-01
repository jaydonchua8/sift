// The three grey examples in the "what do you want to get done?" box. New ones every time it opens: one for school or work, one for home, one for a bigger goal.
// Each list is gone through in a shuffled order before anything in it comes back. sift has real steps for every one of these, and tests/examples.test.mjs checks that.
export const EXAMPLES = [
  ['math hw due friday', 'study for my bio midterm', 'write my history essay', 'finish my lab report', 'make slides for monday', 'catch up on lectures', 'read chapter 4', 'finish the group project', 'write a cover letter', 'study for my chem quiz', 'pick classes for next semester', 'finish the quarterly report'],
  ['cook something besides ramen', 'do my laundry', 'clean my room', 'book a dentist appointment', 'buy groceries', 'plan a birthday dinner', 'find a gift for my mom', 'fix my bike', 'renew my passport', 'clean out my inbox', 'meal prep for the week'],
  ['apply to 3 jobs', 'plan a weekend trip', 'run a 5k', 'learn guitar', 'update my resume', 'build my portfolio site', 'find an apartment', 'read a book this month', 'learn to drive', 'start a youtube channel', 'practice spanish', 'get my sleep back on track', 'make a budget', 'practice for an interview'],
];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function examples() {
  let bags; try { bags = JSON.parse(localStorage.examples); } catch {} if (!Array.isArray(bags)) bags = [];
  const now = EXAMPLES.map((all, i) => { let bag = (Array.isArray(bags[i]) ? bags[i] : []).filter(x => all.includes(x)); const last = bags[i + 3]; if (!bag.length) { bag = shuffle([...all]); if (bag.at(-1) === last) bag.reverse(); } const x = bag.pop(); bags[i] = bag; bags[i + 3] = x; return x; });
  try { localStorage.examples = JSON.stringify(bags); } catch {}
  return now.join('\n');
}
