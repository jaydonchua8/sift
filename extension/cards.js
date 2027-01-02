// What opens next to the thing you press: a leaf, a branch, the pile for later, or the trash can.
import { card, fit } from './card.js';
import { el, button, siteIcon, openPanel } from './small.js';
import { main, plain, quiet } from './talk.js';
import { inkOn } from './yard.js';
import { HEX } from './grove.js';
import * as T from './tree.js';

// page: what there is (tree, state, trash), and how to change it. act(type, more) sends a message and draws everything again
export function makeCards(page) {
  const { act, say } = page;
  const undo = words => [words, () => act('undo')];

  // ---- pieces ----
  const row = (...inside) => el('div', 'more', ...inside);
  const hint = words => el('p', 'hint', words);
  const show = (by, name, inside, more) => card(by, name, inside.filter(Boolean), more);

  function tag(branch, press) {
    const b = button('tag', branch.name, press);
    const hex = HEX[branch.color] || HEX.grey;
    b.style.setProperty('--c', hex);
    b.style.color = inkOn(hex);
    return b;
  }
  // a button that turns into the branches, so you can pick one
  function pickBranch(words, branches, picked) {
    const ask = quiet(words, () => {
      const list = row(...branches.map(b => tag(b, () => picked(b))));
      (ask.closest('.more') || ask).replaceWith(list);
      list.firstChild.focus();
      fit();
    });
    return ask;
  }
  function tab(t, press, more) {
    const words = t.title || t.url;
    const b = button('tabline', '', press);
    b.append(siteIcon(t.url), el('span', '', words));
    b.title = words;
    return el('li', '', b, more);
  }

  // a name. click it, and it's a box you can type in
  function name(node, what) {
    const shown = button('name', node.name, edit);
    const box = Object.assign(el('input', 'name'), { maxLength: 120 });
    let typing = false;
    shown.title = 'click to change it';
    box.setAttribute('aria-label', what);

    function edit() {
      typing = true;
      box.value = node.name;
      shown.replaceWith(box);
      box.focus();
      box.select();
    }
    // keep: false when they pressed escape. back: the keyboard goes back to the name
    async function end(keep, back) {
      if (!typing) return;
      typing = false;
      const to = box.value.trim();
      box.replaceWith(shown);
      if (back) shown.focus();
      if (!keep || !to || to === node.name) return;
      shown.textContent = to;
      await act('rename', { id: node.id, name: to }, { stay: true });
    }
    box.onblur = () => end(true);
    box.onkeydown = e => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      end(e.key === 'Enter', true);
    };
    return shown;
  }
  // tabs: how many there are on it. none of them close
  function takeOff(node, tabs) {
    const b = quiet('take it off the tree', async () => {
      const r = await act('remove', { id: node.id });
      const where = tabs === 1 ? ' its tab is in later.' : tabs ? ' its tabs are in later.' : '';
      if (!r.error) say(`it's off the tree.${where}`, undo('put it back'));
    });
    if (tabs) b.title = tabs === 1 ? 'its tab stays open' : 'its tabs stay open';
    return b;
  }

  // ---- a leaf: its name, its tabs, start, and two quiet ones ----
  function leaf(id, by) {
    const n = T.node(page.tree, id);
    if (!n) return null;
    const tabs = n.tabs?.length > 0 && el('ul', 'tabs', ...n.tabs.map(t => tab(t, () => page.goTo(t))));
    return show(by, n.name, n.done ? finished(n, tabs) : [name(n, 'what to finish'), tabs, startButton(n), quietOnes(n)]);
  }
  function startButton(n) {
    const { now } = page.tree;
    const b = button(now ? 'btn ink' : 'btn main', n.id === now ? 'go to it' : 'start', () => {
      openPanel(page.me.windowId);   // first, because chrome only allows that inside the click
      act('start', { id: n.id });
    });
    b.dataset.first = '';   // where the keyboard is when the card opens
    return b;
  }
  function quietOnes(n) {
    const others = T.branches(page.tree).filter(b => b.id !== n.in);
    const move = async to => {
      const r = await act('moveTo', { id: n.id, to: to.id });
      if (!r.error) say(`moved it to ${to.name}.`, undo('move it back'));
    };
    return row(others.length > 0 && pickBranch('move to another branch', others, move), takeOff(n, n.tabs?.length || 0));
  }
  function finished(n, tabs) {
    const old = page.trash.find(x => x.leaf === n.id);
    if (!old) return [el('p', 'name', n.name), tabs, hint('you finished this one.')];
    return [
      el('p', 'name', n.name),
      hint('you finished this one, and its tabs are in the trash can.'),
      plain('open them again', () => act('restore', { id: old.id })),
    ];
  }

  // ---- a branch ----
  function branch(id, by) {
    const b = T.node(page.tree, id);
    if (!b) return null;
    const { done, all } = T.count(page.tree, id);
    const tabs = T.steps(page.tree, id).reduce((n, l) => n + (l.done ? 0 : l.tabs?.length || 0), 0);
    return show(by, b.name, [
      name(b, 'name of the branch'),
      hint(`${done} of ${all} done.`),
      done === all && main('plant it in your forest', () => page.plant(id)),
      row(takeOff(b, tabs)),
    ]);
  }

  // ---- for later ----
  function later(by) {
    const branches = T.branches(page.tree);
    const line = t => tab(
      t,
      () => act('openLater', { url: t.url, tabId: t.id }),
      branches.length > 0 && pickBranch('put it on the tree', branches, b => putOn(b, t)),
    );
    return show(by, 'for later', [
      el('h2', '', 'for later'),
      hint("tabs that aren't for anything right now."),
      el('ul', 'tabs', ...page.state.later.map(line)),
    ], { cls: 'wider' });
  }
  // t has no id when the tab is closed and only its address is left
  async function putOn(branch, t) {
    const words = T.tidy(t.title).slice(0, 60).toLowerCase() || t.url;
    const leaf = t.id != null ? { do: words, tabs: [t.id] } : { do: words, tabs: [], site: t.url };
    const r = await act('sift', { branches: [{ name: branch.name, leaves: [leaf] }] });
    if (!r.error) say(`it's on ${branch.name} now.`);
  }

  // ---- the trash can ----
  function closed(by) {
    const list = page.trash.slice(0, 60);
    const back = async x => {
      const r = await act('restore', { id: x.id });
      if (!r.error) say(`${x.name} ${x.tabs?.length > 1 ? 'are' : 'is'} open again.`);
    };
    const line = x => {
      const first = x.tabs?.[0];
      const li = el('li', '',
        el('span', 'tabline', first && siteIcon(first.url), el('span', '', x.name)),
        quiet('open it again', () => back(x)));
      li.title = (x.tabs || []).map(t => t.title).join('\n');
      return li;
    };
    const about = list.length
      ? 'what you finished, and extra copies. they stay here for 30 days.'
      : 'when you press done, the tabs land in here. you can always open them again.';
    return show(by, 'closed tabs', [
      el('h2', '', 'closed tabs'),
      hint(about),
      list.length > 0 && el('ul', 'tabs', ...list.map(line)),
      list.length > 0 && row(quiet('empty the trash can', () => act('emptyTrash'))),
    ], { cls: 'wider' });
  }
  return { leaf, branch, later, closed };
}
