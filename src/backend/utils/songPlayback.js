export const hasManagedMediaAdapter = (adapter) => typeof adapter?.open === 'function';

export function isCatalogItemAvailable(item) {
  return Boolean(item && item.is_active !== false && !item.deleted_at && !item.admin_restricted &&
    !['hidden', 'inactive', 'deleted'].includes(String(item.status ?? '').toLowerCase()));
}

export function isCatalogPlaybackEligible(song, managedMediaReady = false) {
  return isCatalogItemAvailable(song) && Boolean(!song.managed || managedMediaReady || song.has_legacy_audio);
}
