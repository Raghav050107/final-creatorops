import { Router } from 'express';
import type { Response } from 'express';
import { requireAuth, requireOwnerOrManager, type AuthenticatedRequest } from '../auth';
import { rateLimit } from '../security';
import { HttpError, v } from '../validate';

// YouTube view counts are fetched here so the API key never reaches the
// browser. Without a key the route says so; it never makes numbers up.
export const youtubeRouter = Router();

const YOUTUBE_TIMEOUT_MS = 8000;
const limit = rateLimit({ windowMs: 60_000, max: 30, message: 'Too many view lookups. Try again in a minute.' });

export function extractYouTubeVideoId(url: string): string | null {
  const match = url.match(/(?:youtu\.be\/|v\/|embed\/|shorts\/|live\/|[?&]v=)([A-Za-z0-9_-]{11})(?:[?&#/]|$)/);
  return match ? match[1] : null;
}

youtubeRouter.get('/video-stats', requireAuth, requireOwnerOrManager, limit, async (req: AuthenticatedRequest, res: Response) => {
  const url = v.url()(req.query.url, 'url');
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) throw new HttpError(400, 'That link is not a YouTube video. Paste the full video or Shorts link.');

  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) {
    throw new HttpError(503, 'YouTube view lookup is not set up. Add YOUTUBE_API_KEY on the server, or type the numbers in by hand.');
  }

  let response: globalThis.Response;
  try {
    response = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${videoId}&key=${encodeURIComponent(key)}`,
      { signal: AbortSignal.timeout(YOUTUBE_TIMEOUT_MS) }
    );
  } catch (err) {
    const timedOut = (err as Error)?.name === 'TimeoutError';
    throw new HttpError(502, timedOut ? 'YouTube took too long to answer. Try again.' : 'Could not reach YouTube. Try again.');
  }
  if (!response.ok) {
    // The URL carries the key, so log only the status.
    console.error(`[API] YouTube lookup failed with status ${response.status}`);
    throw new HttpError(502, 'YouTube refused the lookup. Check the API key and its quota.');
  }

  const data = (await response.json().catch(() => null)) as { items?: { statistics?: Record<string, string> }[] } | null;
  const stats = data?.items?.[0]?.statistics;
  if (!stats) throw new HttpError(404, 'YouTube has no public video at that link.');

  res.json({
    views: Number(stats.viewCount ?? 0),
    likes: Number(stats.likeCount ?? 0),
    comments: Number(stats.commentCount ?? 0),
    fetchedAt: new Date().toISOString(),
  });
});
