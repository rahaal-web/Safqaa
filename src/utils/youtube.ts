const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const VALID_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export interface ParsedYouTubeUrl {
  valid: boolean;
  videoId: string | null;
  normalizedUrl: string;
  thumbnailUrl: string;
  embedUrl: string;
}

export function isValidYouTubeVideoId(videoId?: string | null): videoId is string {
  return typeof videoId === 'string' && YOUTUBE_ID_REGEX.test(videoId.trim());
}

export function getYouTubeThumbnailUrl(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`;
}

export function getCanonicalYouTubeUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function parseYouTubeUrl(rawInput: string): ParsedYouTubeUrl {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      videoId: null,
      normalizedUrl: '',
      thumbnailUrl: '',
      embedUrl: '',
    };
  }

  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(candidate)) {
    if (/^(www\.|m\.|music\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return {
        valid: false,
        videoId: null,
        normalizedUrl: '',
        thumbnailUrl: '',
        embedUrl: '',
      };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      videoId: null,
      normalizedUrl: '',
      thumbnailUrl: '',
      embedUrl: '',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      videoId: null,
      normalizedUrl: '',
      thumbnailUrl: '',
      embedUrl: '',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (!VALID_YOUTUBE_HOSTS.has(host)) {
    return {
      valid: false,
      videoId: null,
      normalizedUrl: '',
      thumbnailUrl: '',
      embedUrl: '',
    };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  let extractedId: string | null = null;

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    if (segments.length === 1 && isValidYouTubeVideoId(segments[0])) {
      extractedId = segments[0];
    }
  } else if (host === 'youtube-nocookie.com' || host === 'www.youtube-nocookie.com') {
    if (segments[0] === 'embed' && isValidYouTubeVideoId(segments[1])) {
      extractedId = segments[1];
    }
  } else {
    const first = (segments[0] || '').toLowerCase();
    if (first === 'watch' || segments.length === 0) {
      const vParam = parsed.searchParams.get('v');
      if (isValidYouTubeVideoId(vParam)) {
        extractedId = vParam.trim();
      }
    } else if (
      (first === 'shorts' || first === 'embed' || first === 'live' || first === 'v') &&
      isValidYouTubeVideoId(segments[1])
    ) {
      extractedId = segments[1];
    }
  }

  if (!extractedId) {
    return {
      valid: false,
      videoId: null,
      normalizedUrl: '',
      thumbnailUrl: '',
      embedUrl: '',
    };
  }

  return {
    valid: true,
    videoId: extractedId,
    normalizedUrl: trimmed,
    thumbnailUrl: getYouTubeThumbnailUrl(extractedId),
    embedUrl: getYouTubeEmbedUrl(extractedId),
  };
}

export function resolveProductYouTubeVideoId(
  product?: { youtube_url?: string; youtubeVideoId?: string } | null
): string | null {
  if (!product) return null;
  if (isValidYouTubeVideoId(product.youtubeVideoId)) {
    return product.youtubeVideoId.trim();
  }
  if (typeof product.youtube_url === 'string' && product.youtube_url.trim()) {
    const parsed = parseYouTubeUrl(product.youtube_url);
    return parsed.valid ? parsed.videoId : null;
  }
  return null;
}
