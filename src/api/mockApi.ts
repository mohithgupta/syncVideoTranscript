import type { Transcript, VideoMetadata } from '../types';
import transcriptData from '../data/transcript.json';
import { getCached, setCache } from './cache';

const TRANSCRIPT_KEY = 'transcript-v1';
const METADATA_KEY = 'video-metadata-v1';

/**
 * Simulates a network request with IndexedDB caching (stale-while-revalidate).
 * 1. Return cached data instantly if available.
 * 2. Fetch fresh data in the background and update cache.
 * Falls back to network if cache is empty.
 */
export async function fetchTranscript(): Promise<Transcript> {
  const cached = await getCached<Transcript>(TRANSCRIPT_KEY);
  if (cached) {
    // Revalidate in background (fire-and-forget)
    fetchTranscriptFromNetwork().then((data) => setCache(TRANSCRIPT_KEY, data));
    return cached;
  }
  const data = await fetchTranscriptFromNetwork();
  await setCache(TRANSCRIPT_KEY, data);
  return data;
}

export async function fetchVideoMetadata(): Promise<VideoMetadata> {
  const cached = await getCached<VideoMetadata>(METADATA_KEY);
  if (cached) {
    fetchVideoMetadataFromNetwork().then((data) => setCache(METADATA_KEY, data));
    return cached;
  }
  const data = await fetchVideoMetadataFromNetwork();
  await setCache(METADATA_KEY, data);
  return data;
}

// --- Simulated network layer ---

function fetchTranscriptFromNetwork(): Promise<Transcript> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(transcriptData as Transcript);
    }, 200);
  });
}

function fetchVideoMetadataFromNetwork(): Promise<VideoMetadata> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        src: '/assets/sample-video.mp4',
        duration: 24,
        width: 1920,
        height: 1080,
        backgroundSrc: '/assets/background.jpg',
      });
    }, 150);
  });
}
