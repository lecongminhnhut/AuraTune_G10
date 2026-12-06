export function createArtistTrackService(repository) {
  return {read:(actor,section)=>repository.read(actor,section),albums:actor=>repository.albums(actor),updateMetadata:(actor,id,patch)=>repository.updateMetadata(actor,id,patch),lifecycle:(actor,id,action,preference)=>repository.lifecycle(actor,id,action,preference)};
}
