import type { ProjectState } from '@shared/types';

/** One section, with the names in their own spans and a separate line below. */
export function addTeamStory(s: ProjectState) {
  const page = s.pages[s.site.homePageId];
  page.rootIds.push('n_layout');
  Object.assign(page.nodes, {
    n_layout: { id: 'n_layout', kind: 'element', tag: 'section', children: ['n_story', 'n_aside'] },
    n_story: { id: 'n_story', kind: 'element', tag: 'p', children: ['n_a', 'n_b', 'n_c'] },
    n_a: { id: 'n_a', kind: 'text', tag: 'span', name: 'Name', text: 'Lee' },
    n_b: { id: 'n_b', kind: 'text', tag: 'span', text: ' measures for ' },
    n_c: { id: 'n_c', kind: 'text', tag: 'span', name: 'Name', text: 'Uma' },
    n_aside: { id: 'n_aside', kind: 'text', tag: 'p', name: 'Pull quote', text: 'Get a quote.' }
  });
}
