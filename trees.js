// The made-up trees in the home page's forest: a school year of finished things, oldest first.
const tree = (name, kind, when, ...branches) => {
  const nodes = [], at = Date.parse(when); branches.forEach(([label, color, n], b) => { const id = `${name}-${b}`; nodes.push({ id, in: null, name: label, color, done: 0 }); for (let i = 0; i < n; i++) nodes.push({ id: `${id}-${i}`, in: id, name: `leaf ${i + 1}`, done: at - (n - i) * 36e5 }); });
  return { id: name, name, line: '', kind, nodes, at };
};
export const TREES = [
  tree('move into the dorm', 'daisy', '2026-08-20', ['dorm', 'blue', 4], ['groceries', 'orange', 3]), tree('first week of classes', 'buttercup', '2026-08-28', ['classes', 'blue', 5], ['books', 'green', 2]), tree('join a club', 'cherry', '2026-09-08', ['clubs', 'orange', 4]),
  tree('math homework 1', 'forget-me-not', '2026-09-12', ['math', 'blue', 3], ['notes', 'green', 2]), tree('apply to 5 internships', 'camellia', '2026-09-26', ['resume', 'green', 3], ['applications', 'blue', 6]), tree('essay on hamlet', 'lily', '2026-10-03', ['essay', 'red', 5]),
  tree('plan fall break', 'cherry', '2026-10-09', ['bus', 'orange', 2], ['stay', 'cyan', 3], ['food', 'green', 3]), tree('cs project', 'daisy', '2026-10-21', ['code', 'blue', 6], ['report', 'red', 3]), tree('halloween costume', 'camellia', '2026-10-29', ['costume', 'orange', 3]),
  tree('midterms', 'forget-me-not', '2026-11-06', ['math', 'blue', 4], ['physics', 'green', 4], ['cs', 'red', 3]), tree('learn a song', 'buttercup', '2026-11-15', ['guitar', 'orange', 4]), tree('thanksgiving pie', 'lily', '2026-11-24', ['pie', 'orange', 4]),
  tree('finals', 'cherry', '2026-12-16', ['math', 'blue', 5], ['physics', 'green', 4], ['cs', 'red', 4]), tree('gifts', 'camellia', '2026-12-22', ['mom', 'red', 2], ['dad', 'blue', 2], ['sister', 'green', 2]), tree('homework, dinner, job', 'cherry', '2027-01-01', ['math homework', 'blue', 4], ['make dinner', 'orange', 4], ['summer job', 'green', 4]),
];
