import { firebaseExchange } from './controllers/firebaseExchangeController.js';
import { verifyFirebaseToken } from './controllers/firebaseController.js';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes.js';
import adminUserRoutes, {adminUserTransportError} from './routes/adminUserRoutes.js';
import adminSongRoutes, {adminSongTransportError} from './routes/adminSongRoutes.js';
import adminStatsRoutes, {adminStatsTransportError} from './routes/adminStatsRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import songRoutes, {createSongRouter} from './routes/songRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import agentRoutes from './routes/agentRoutes.js';
import intentRoutes from './routes/intentRoutes.js';
import assistanceRoutes from './routes/assistanceRoutes.js';
import albumRoutes from './routes/albumRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import recommendationRoutes from './routes/recommendationRoutes.js';
import moodRecommendationRoutes from './routes/moodRecommendationRoutes.js';
import searchRoutes from './routes/searchRoutes.js';
import {createLyricsSearchRouter} from './routes/lyricsSearchRoutes.js';
import playlistRoutes from './routes/playlistRoutes.js';
import { createArtistRouter } from './routes/artistRoutes.js';
import { createArtistRepository } from './repositories/artistRepository.js';
import { hasManagedMediaAdapter } from './utils/songPlayback.js';
import userRoutes from './routes/userRoutes.js';
import studioRoutes, {createStudioRouter} from './routes/studioRoutes.js';
import { createHomeRouter } from './routes/homeRoutes.js';
import { followTransportError } from './controllers/followArtistController.js';
import {createArtistUploadRepository} from './repositories/artistUploadRepository.js';
import {createStudioUploadService} from './services/studioUploadService.js';
import {createManagedCloudinaryUploader} from './services/cloudinaryStorageService.js';
import {createManagedMediaAdapter} from './services/managedMediaAdapter.js';

dotenv.config();

// The disposable runtime is opt-in and refuses production or non-fixture containers.
const localRuntime = process.env.STUDIO_LOCAL_CONTAINER
  ? (await import('./tests/fixtures/localUploadRuntime.mjs')).createLocalUploadRuntime(process.env.STUDIO_LOCAL_CONTAINER)
  : null;
// Production activation remains disabled pending playback and rollout verification.
// This opt-in is restricted to a local Supabase host for integration only.
let managedRuntime=null;
if(process.env.STUDIO_MANAGED_LOCAL_ENABLED==='true') {
  const host=(()=>{try{return new URL(process.env.SUPABASE_URL).hostname;}catch{return '';}})();
  if((process.env.NODE_ENV==='production') || !['localhost','127.0.0.1','::1'].includes(host))
    throw Error('Managed upload integration requires local Supabase');
  const repository=createArtistUploadRepository();
  managedRuntime={uploadService:createStudioUploadService({repository,provider:createManagedCloudinaryUploader()}),managedMedia:createManagedMediaAdapter({resolveObject:id=>repository.resolveObject(id)})};
}

const app = express();
const PORT = process.env.PORT || 5000;

// CORS configuration supporting credentials (cookies & Auth headers)
const developmentOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
];
const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS
  ? process.env.CORS_ALLOWED_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
  : process.env.NODE_ENV === 'production' ? [] : developmentOrigins;

app.use(
  cors({
    origin: (origin, callback) => {
      // allow requests with no origin (like mobile apps or curl)
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Origin is not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Firebase-ID-Token', 'Idempotency-Key', 'If-Match'],
    exposedHeaders: ['ETag'],
  })
);

app.use(express.json());
app.use(cookieParser());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'auratune-backend', timestamp: new Date().toISOString() });
});

// Mount Feature 010 Auth Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/admin/users', adminUserRoutes);
app.use('/api/v1/admin/songs', adminSongRoutes);
app.use('/api/v1/admin/stats', adminStatsRoutes);
app.use('/api/v1/media', mediaRoutes);
// Group 020 Home and Charts: popular songs, charts, new albums, featured artists.
// Mounted before /songs, /albums/:id and /artists so their fixed paths are not read as ids.
app.use('/api/v1', createHomeRouter(undefined, localRuntime || managedRuntime || {}));
// Group 040 Music Player: song metadata & audio stream
app.use('/api/v1/songs', localRuntime || managedRuntime ? createSongRouter(localRuntime || managedRuntime) : songRoutes);
// Group 040 Music Player: song comments (Feature 046)
app.use('/api/v1', commentRoutes);
// Group 120 AI Conversational Agent: Feature 121
app.use('/api/v1/agent', agentRoutes);
// Group 120 AI Conversational Agent: Feature 122 (Music Intent Understanding)
app.use('/api/v1/agent/intent', intentRoutes);
// Group 120 AI Conversational Agent: Feature 123 (Real-Time Music Assistance)
app.use('/api/v1/agent/assistance', assistanceRoutes);
// Feature 083 Album Save and Share routes
app.use('/api/v1', albumRoutes);
// Group 100 AI Recommendations: Feature 101 (Listening History Analysis)
app.use('/api/v1/users/me/stats', statsRoutes);
// Group 100 AI Recommendations: Feature 102 (Personalized Recommendations)
app.use('/api/v1/recommendations/mood-context', moodRecommendationRoutes);
app.use('/api/v1/recommendations', recommendationRoutes);
app.use('/api/v1', searchRoutes);
app.use('/api/v1', createLyricsSearchRouter(localRuntime || managedRuntime || {}));
app.use('/api/v1', playlistRoutes);
// Group 040 Music Player: persisted play events (041-FR-014)
app.use('/api/v1/users/me/history', historyRoutes);
// Group 090 Artist Profile & Studio: Features 091-093
app.use('/api/v1/artists', createArtistRouter(createArtistRepository({
  managedMediaReady: hasManagedMediaAdapter((localRuntime || managedRuntime)?.managedMedia),
})));
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/studio', localRuntime || managedRuntime ? createStudioRouter(undefined,{uploadService:(localRuntime || managedRuntime).uploadService}) : studioRoutes);
// Firebase Authentication -> AuraTune Session
app.post(
  '/api/v1/auth/firebase/exchange',
  firebaseExchange
);
// Temporary Firebase verification endpoint for development only
if (process.env.NODE_ENV !== 'production') {
  app.post(
    '/api/v1/auth/firebase/verify-test',
    verifyFirebaseToken
  );
}
// Fallback 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'not_found', message: `Route ${req.method} ${req.url} not found` });
});

// Error handlers run after every route has been registered.
app.use(followTransportError);
app.use(adminUserTransportError);
app.use(adminSongTransportError);
app.use(adminStatsTransportError);

export { app };

export const server = app.listen(PORT, () => {
  console.log(`🚀 AuraTune Backend Server is running on http://localhost:${PORT}`);
  console.log(`🔐 Auth API base URL: http://localhost:${PORT}/api/v1/auth`);
});
