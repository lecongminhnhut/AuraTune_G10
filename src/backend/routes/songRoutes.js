import { Router } from 'express';
import { createGetSong, createGetSongLyrics, createListSongs, createStreamSong } from '../controllers/songController.js';

// Group 040 — Music Player: thông tin bài hát và luồng âm thanh.
export function createSongRouter(options={}) {
const router = Router();

router.get('/', createListSongs(options));
router.get('/:id', createGetSong(options));
router.get('/:id/stream', createStreamSong(options));
router.get('/:id/lyrics', createGetSongLyrics(options));

return router;
}
export default createSongRouter();
