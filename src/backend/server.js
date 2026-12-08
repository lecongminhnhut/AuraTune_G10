import { firebaseExchange } from './controllers/firebaseExchangeController.js';
import { verifyFirebaseToken } from './controllers/firebaseController.js';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import songRoutes from './routes/songRoutes.js';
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
import lyricsSearchRoutes from './routes/lyricsSearchRoutes.js';
import playlistRoutes from './routes/playlistRoutes.js';
import artistRoutes from './routes/artistRoutes.js';
import userRoutes from './routes/userRoutes.js';
import studioRoutes from './routes/studioRoutes.js';
import homeRoutes from './routes/homeRoutes.js';
import { followTransportError } from './controllers/followArtistController.js';

dotenv.config();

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
app.use('/api/v1/media', mediaRoutes);
// Group 020 Home and Charts: popular songs, charts, new albums, featured artists.
// Mounted before /songs, /albums/:id and /artists so their fixed paths are not read as ids.
app.use('/api/v1', homeRoutes);
// Group 040 Music Player: song metadata & audio stream
app.use('/api/v1/songs', songRoutes);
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
app.use('/api/v1', lyricsSearchRoutes);
app.use('/api/v1', playlistRoutes);
// Group 040 Music Player: persisted play events (041-FR-014)
app.use('/api/v1/users/me/history', historyRoutes);
// Group 090 Artist Profile & Studio: Features 091-093
app.use('/api/v1/artists', artistRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/studio', studioRoutes);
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

export { app };

export const server = app.listen(PORT, () => {
  console.log(`🚀 AuraTune Backend Server is running on http://localhost:${PORT}`);
  console.log(`🔐 Auth API base URL: http://localhost:${PORT}/api/v1/auth`);
});
