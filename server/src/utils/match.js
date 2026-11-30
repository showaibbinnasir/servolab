/**
 * Rank guides of one project against the components a learner picked.
 *
 * - exact:   the guide uses every selected component
 * - partial: the guide uses some of them (closest alternatives, best first)
 *
 * Pure function so it can be unit tested without a database.
 * `guides[].components[].component` must be populated ({ _id, name, category }).
 */
export function rankGuides(guides, selectedIds) {
  const selected = [...new Set(selectedIds.map(String))];
  const exact = [];
  const partial = [];

  for (const guide of guides) {
    const ids = new Set((guide.componentIds || []).map(String));
    const matched = selected.filter((id) => ids.has(id));
    const missing = selected.filter((id) => !ids.has(id));
    const result = {
      ...guide,
      match: {
        matched,
        missing,
        score: selected.length ? matched.length / selected.length : 1,
      },
    };
    if (missing.length === 0) exact.push(result);
    else if (matched.length > 0) partial.push(result);
  }

  const byDate = (a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0);
  exact.sort((a, b) => (b.featured === true) - (a.featured === true) || byDate(a, b));
  partial.sort((a, b) => b.match.score - a.match.score || byDate(a, b));
  return { exact, partial };
}

/** Stable key for "the same request": project + sorted component ids + normalised free text. */
export function requestSignature({ project, projectIdea, components, otherComponents }) {
  const ids = [...new Set((components || []).map(String))].sort().join(',');
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return [project ? String(project) : `idea:${norm(projectIdea)}`, ids, norm(otherComponents)].join('|');
}
