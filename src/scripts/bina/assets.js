// Where the building's files live (public/bina); set once from the page's config.
let base = '/bina/';
export const setAssets = (url) => (base = url);
export const at = (path) => base + path;
