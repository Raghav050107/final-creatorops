import type { Creator, Deliverable } from '../types/creatorops';

/** Every creator on a post, first creator first. Older posts only have `creatorId`. */
export const postCreatorIds = (d: Deliverable): string[] =>
  d.creatorIds?.length ? d.creatorIds : d.creatorId ? [d.creatorId] : [];

export const postCreators = (d: Deliverable, creators: Creator[]): Creator[] =>
  postCreatorIds(d)
    .map((id) => creators.find((c) => c.id === id))
    .filter((c): c is Creator => !!c);

/** "Asha", "Asha & Ravi", "Asha, Ravi & Mira". */
export const joinNames = (names: string[]): string =>
  names.length <= 1 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;

export const postCreatorNames = (d: Deliverable, creators: Creator[]): string =>
  joinNames(postCreators(d, creators).map((c) => c.name));
