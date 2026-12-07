import sharp from 'sharp';
import { ThumbnailSource } from '../models/Project.js';

export interface RepoAssetCandidate {
  url: string;
  alt: string;
  source: Exclude<ThumbnailSource, 'manual' | 'ai_generated' | 'fallback'>;
  score: number;
  origin: 'readme' | 'tree';
}

export interface InspectedRepoVisual {
  buffer: Buffer;
  source: Exclude<ThumbnailSource, 'manual' | 'ai_generated' | 'fallback'>;
  originalUrl: string;
  alt: string;
  width: number;
  height: number;
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|avif|gif)(\?.*)?$/i;
const DIAGRAM_NAME_REGEX = /(architecture|diagram|schema|erd|flowchart|pipeline|topology|workflow|uml|system[-_ ]?design)/i;
const SCREENSHOT_NAME_REGEX = /(screenshot|screen|dashboard|app[-_]|(?:\b|[-_/])ui(?:\b|[-_/.])|interface|preview|hardware|prototype|pcb|circuit|bench|rover|terminal)/i;
const SHOWCASE_ASSET_REGEX = /(demo|showcase|banner|cover|hero)/i;

const BLOCKED_URL_OR_PATH_PATTERNS = [
  /shields\.io/i,
  /badgen\.net/i,
  /travis-ci\./i,
  /circleci\.com/i,
  /codecov\.io/i,
  /coveralls\.io/i,
  /sonarcloud\.io/i,
  /\/workflows\//i,
  /\/badge(\.svg|\.png)?$/i,
  /komarev\.com/i,
  /readme-typing-svg/i,
  /github-readme-stats/i,
  /streak-stats/i,
  /contrib\.rocks/i,
  /star-history/i,
  /buymeacoffee/i,
  /ko-fi\.com/i,
  /patreon\.com/i,
  /fury\.io/i,
  /snyk\.io/i,
  /wakatime\.com/i,
  /skillicons\.dev/i,
  /devicon/i,
  /simpleicons/i,
  /avatars\.githubusercontent\.com/i,
  /opengraph\.githubassets\.com/i,
  /favicon/i,
  /apple-touch-icon/i,
  /android-chrome/i,
  /mstile-/i,
  /ic_launcher/i,
  /mipmap-/i,
  /src-tauri\/icons\//i,
  /Square\d+x\d+Logo/i,
  /StoreLogo/i,
  /assets\.xcassets/i,
  /logo192/i,
  /logo512/i,
  /\/vite\.svg$/i,
  /\/react\.svg$/i,
  /\/next\.svg$/i,
  /\/vercel\.svg$/i,
  /placeholder\./i,
  /(^|\/)(node_modules|vendor|dist|build)\//i,
  /heroPortrait/i,
  /avatarSmall/i,
];

const isBlockedCandidate = (urlOrPath: string, repoName: string, altText = ''): boolean => {
  if (!urlOrPath || urlOrPath.startsWith('data:')) return true;
  if (BLOCKED_URL_OR_PATH_PATTERNS.some((re) => re.test(urlOrPath))) return true;
  if (/\.svg(\?.*)?$/i.test(urlOrPath) && /\b(badge|shield|status|coverage|license)\b/i.test(altText)) {
    return true;
  }
  // Avoid importing EcoPlugify or personal photo assets when inspecting the portfolio repo itself
  if (repoName.toLowerCase() === 'az-system' && /(\/ecoplugify\/|\/public\/images\/)/i.test(urlOrPath)) {
    return true;
  }
  return false;
};

const normalizeGitHubImageUrl = (
  rawRef: string,
  owner: string,
  repo: string,
  defaultBranch: string
): string | null => {
  const cleaned = rawRef.trim().replace(/^<|>$/g, '').split(/\s+/)[0]?.trim();
  if (
    !cleaned ||
    cleaned.startsWith('#') ||
    cleaned.startsWith('mailto:') ||
    cleaned.startsWith('//')
  ) {
    return null;
  }

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleaned)) {
    if (!/^https:\/\//i.test(cleaned)) return null;
    // Convert github.com/<owner>/<repo>/blob/<branch>/<path> to raw.githubusercontent.com
    const blobMatch = cleaned.match(
      /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/i
    );
    if (blobMatch) {
      const [, bOwner, bRepo, bBranch, bPath] = blobMatch;
      const rawUrl = `https://raw.githubusercontent.com/${bOwner}/${bRepo}/${bBranch}/${bPath.replace(/\?raw=true$/i, '')}`;
      return isSafePublicHttpsUrl(rawUrl) ? rawUrl : null;
    }
    return isSafePublicHttpsUrl(cleaned) ? cleaned : null;
  }

  const relativePath = cleaned.replace(/^\.\//, '').replace(/^\/+/, '');
  if (!relativePath || relativePath.split('/').includes('..')) return null;
  const resolved = `https://raw.githubusercontent.com/${owner}/${repo}/${defaultBranch}/${relativePath}`;
  return isSafePublicHttpsUrl(resolved) ? resolved : null;
};

const extractReadmeImages = (
  readmeText: string,
  owner: string,
  repo: string,
  defaultBranch: string
): Array<{ url: string; alt: string }> => {
  if (!readmeText) return [];
  const results: Array<{ url: string; alt: string }> = [];
  const seen = new Set<string>();

  // Reference definitions: [id]: https://...
  const refDefs = new Map<string, string>();
  for (const match of readmeText.matchAll(/^\[([^\]]+)\]:\s*(\S+)/gm)) {
    refDefs.set(match[1].trim().toLowerCase(), match[2].trim());
  }

  const pushRef = (rawUrl: string, alt: string) => {
    const normalized = normalizeGitHubImageUrl(rawUrl, owner, repo, defaultBranch);
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    results.push({ url: normalized, alt: alt.trim() || `${repo} visual` });
  };

  // Inline markdown images: ![alt](url "title")
  for (const match of readmeText.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)) {
    pushRef(match[2], match[1]);
  }

  // Reference markdown images: ![alt][ref]
  for (const match of readmeText.matchAll(/!\[([^\]]*)\]\[([^\]]+)\]/g)) {
    const target = refDefs.get(match[2].trim().toLowerCase());
    if (target) pushRef(target, match[1]);
  }

  // HTML <img src="...">
  for (const match of readmeText.matchAll(/<img\b[^>]*\bsrc=['"]([^'"]+)['"][^>]*>/gi)) {
    const tag = match[0];
    const altMatch = tag.match(/\balt=['"]([^'"]*)['"]/i);
    pushRef(match[1], altMatch ? altMatch[1] : `${repo} visual`);
  }

  // HTML <source srcset="..."> inside <picture>
  for (const match of readmeText.matchAll(/<source\b[^>]*\bsrcset=['"]([^'"]+)['"][^>]*>/gi)) {
    const firstEntry = match[1].split(',')[0]?.trim().split(/\s+/)[0];
    if (firstEntry) {
      pushRef(firstEntry, `${repo} visual`);
    }
  }

  return results;
};

const scoreCandidate = (
  urlOrPath: string,
  alt: string,
  origin: 'readme' | 'tree',
  repoName: string
): RepoAssetCandidate | null => {
  if (isBlockedCandidate(urlOrPath, repoName, alt)) return null;

  const isSvg = /\.svg(\?.*)?$/i.test(urlOrPath);
  const hasRasterExt = IMAGE_EXT_REGEX.test(urlOrPath);
  const isGitHubUserAttachment =
    /user-images\.githubusercontent\.com|github\.com\/user-attachments\/assets\//i.test(urlOrPath);

  if (isSvg && !DIAGRAM_NAME_REGEX.test(`${urlOrPath} ${alt}`)) {
    return null;
  }
  if (!hasRasterExt && !isSvg && !isGitHubUserAttachment) {
    return null;
  }

  const rawPrefixMatch = urlOrPath.match(
    /^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[^/]+\/(.+)$/i
  );
  const pathWithinRepo = rawPrefixMatch ? rawPrefixMatch[1] : urlOrPath;
  const fileName = pathWithinRepo.split('/').pop()?.split('?')[0] || '';
  const combined = `${pathWithinRepo} ${alt}`.toLowerCase();

  // Reject unreferenced numeric dataset/product catalog files (e.g. gloves/14.jpg)
  if (origin === 'tree' && /^\d+\.(png|jpe?g|webp|avif)$/i.test(fileName)) {
    return null;
  }
  if (origin === 'tree' && /\/(dataset|samples|products|catalog|gloves|jackets|uniforms)\//i.test(`/${pathWithinRepo}`)) {
    return null;
  }

  let score = origin === 'readme' ? 66 : 45;
  let source: RepoAssetCandidate['source'] = 'repo_asset';

  if (DIAGRAM_NAME_REGEX.test(combined)) {
    score += 18;
    source = 'repo_diagram';
  } else if (isGitHubUserAttachment || SCREENSHOT_NAME_REGEX.test(combined)) {
    score += 28;
    source = 'repo_screenshot';
  } else if (SHOWCASE_ASSET_REGEX.test(combined)) {
    score += 20;
    source = origin === 'readme' ? 'repo_screenshot' : 'repo_asset';
  } else if (origin === 'tree' && /(^|\/)(docs|media|screenshots|images|assets|showcase)\//i.test(pathWithinRepo)) {
    score += 18;
    source = 'repo_asset';
  }

  // Prefer higher-level showcase files over deeply nested tiny assets
  const depth = pathWithinRepo.split('/').length;
  if (origin === 'tree' && depth > 5 && source === 'repo_asset') {
    score -= 10;
  }

  if (score < 60) return null;

  return {
    url: urlOrPath,
    alt: alt || `${repoName} visual`,
    source,
    score: Math.min(100, score),
    origin,
  };
};

export const rankRepoVisualCandidates = (params: {
  owner: string;
  repo: string;
  defaultBranch: string;
  readmeText?: string;
  treePaths?: string[];
}): RepoAssetCandidate[] => {
  const { owner, repo, defaultBranch, readmeText = '', treePaths = [] } = params;
  const candidates: RepoAssetCandidate[] = [];
  const seenUrls = new Set<string>();

  for (const item of extractReadmeImages(readmeText, owner, repo, defaultBranch)) {
    const scored = scoreCandidate(item.url, item.alt, 'readme', repo);
    if (scored && !seenUrls.has(scored.url)) {
      seenUrls.add(scored.url);
      candidates.push(scored);
    }
  }

  for (const treePath of treePaths) {
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${defaultBranch}/${treePath.replace(/^\/+/, '')}`;
    const scored = scoreCandidate(rawUrl, `${repo} ${treePath.split('/').pop() || 'visual'}`, 'tree', repo);
    if (scored && !seenUrls.has(scored.url)) {
      seenUrls.add(scored.url);
      candidates.push(scored);
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
};

export type FetchBinaryFn = (url: string) => Promise<{ ok: boolean; contentType: string; buffer: Buffer }>;

export const isSafePublicHttpsUrl = (rawUrl: string): boolean => {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^(\d{1,3}\.){3}\d{1,3}$/.test(host) ||
      host.includes(':')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

const defaultFetchBinary: FetchBinaryFn = async (url: string) => {
  if (!isSafePublicHttpsUrl(url)) {
    return { ok: false, contentType: '', buffer: Buffer.alloc(0) };
  }
  const res = await fetch(url, {
    headers: { 'User-Agent': 'stitch-portfolio-inspector' },
    redirect: 'follow',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    return { ok: false, contentType: '', buffer: Buffer.alloc(0) };
  }
  // Re-validate final redirect destination to block open-redirect SSRF to internal networks
  if (res.url && !isSafePublicHttpsUrl(res.url)) {
    return { ok: false, contentType: '', buffer: Buffer.alloc(0) };
  }
  const contentLength = Number(res.headers.get('content-length') || '0');
  if (contentLength > 12 * 1024 * 1024) {
    return { ok: false, contentType: '', buffer: Buffer.alloc(0) };
  }
  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.length > 12 * 1024 * 1024) {
    return { ok: false, contentType: '', buffer: Buffer.alloc(0) };
  }
  return {
    ok: true,
    contentType: res.headers.get('content-type') || '',
    buffer,
  };
};

export const inspectRepositoryVisuals = async (params: {
  owner: string;
  repo: string;
  defaultBranch: string;
  readmeText?: string;
  treePaths?: string[];
  fetchBinary?: FetchBinaryFn;
}): Promise<InspectedRepoVisual | null> => {
  const candidates = rankRepoVisualCandidates(params);
  if (candidates.length === 0) return null;

  const fetcher = params.fetchBinary || defaultFetchBinary;

  for (const candidate of candidates.slice(0, 8)) {
    try {
      const downloaded = await fetcher(candidate.url);
      if (!downloaded.ok || downloaded.buffer.length < 1024) continue;
      if (downloaded.contentType && !/^image\//i.test(downloaded.contentType)) continue;

      if (/svg/i.test(downloaded.contentType) || /\.svg(\?.*)?$/i.test(candidate.url)) {
        const svgSnippet = downloaded.buffer.subarray(0, 65536).toString('utf8');
        if (/<script\b|<foreignObject\b|javascript:/i.test(svgSnippet)) {
          continue;
        }
      }

      const meta = await sharp(downloaded.buffer, { limitInputPixels: 40_000_000 }).metadata();
      const width = meta.width || 0;
      const height = meta.height || 0;

      // Reject icons, tracking pixels, and extreme ribbon banners
      if (width < 320 || height < 180) continue;
      if (Math.abs(width - height) <= 4 && width <= 512 && /\b(icon|logo)\b/i.test(`${candidate.url} ${candidate.alt}`)) {
        continue;
      }
      const aspect = width / height;
      if (aspect > 4.5 || height / width > 3.0) continue;

      return {
        buffer: downloaded.buffer,
        source: candidate.source,
        originalUrl: candidate.url,
        alt: candidate.alt,
        width,
        height,
      };
    } catch {
      // Try next candidate
    }
  }

  return null;
};
