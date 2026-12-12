const pages = {
  home: '/', search: '/search', explore: '/explore', charts: '/charts', library: '/library',
  following: '/following', history: '/history',
};
const entities = { playlist: '/playlist/', album: '/album/', artist: '/artist/' };
const routeId = /^[A-Za-z0-9_-]{1,128}$/u;
export const listenerRouteEvent = 'auratune:listener-route';

export function listenerPath(destination, id) {
  if (Object.hasOwn(pages, destination)) return id === undefined ? pages[destination] : null;
  if (Object.hasOwn(entities, destination) && typeof id === 'string' && routeId.test(id)) return entities[destination] + id;
  return null;
}

export function isListenerPath(path) {
  return Object.values(pages).includes(path) || Object.values(entities).some(prefix => path.startsWith(prefix) && routeId.test(path.slice(prefix.length)));
}
