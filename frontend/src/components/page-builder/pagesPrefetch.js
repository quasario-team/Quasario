import { getProfilePages } from "../../api/pages";

// The pages are asked for at the same moment as the profile itself (prefetchProfilePages, called by the
// profile page), and kept for the visit, so they are on the screen as soon as the profile is.
export const askedPages = new Map(); // profile id -> the pages (once they came)
const askingPages = new Map(); // profile id -> the request in progress

export function prefetchProfilePages(profileId) {
  if (!askingPages.has(profileId)) {
    askingPages.set(
      profileId,
      getProfilePages(profileId)
        .then((list) => {
          askedPages.set(profileId, list);
          return list;
        })
        .catch(() => [])
        .finally(() => askingPages.delete(profileId)),
    );
  }
  return askingPages.get(profileId);
}
