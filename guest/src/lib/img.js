/**
 * Responsive images. Catalogue photos are S3 originals (up to 1920 px / ~1 MB, Stockholm region, no CDN).
 * On the deployed site they go through Vercel Image Optimization: resized to the rendered width, WebP,
 * cached at the edge near the guest. Locally (dev / LAN / preview) the original URL is used.
 * WIDTHS and the S3 prefix must match `images` in vercel.json.
 */
export const WIDTHS = [128, 256, 384, 640, 828, 1200];
const OPTIMIZABLE = /^https:\/\/myapp-images-2025\.s3\.eu-north-1\.amazonaws\.com\/visitca-namangan\//;
const LOCAL_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)/;

const enabled = import.meta.env.PROD
  && import.meta.env.VITE_IMAGE_OPTIMIZE !== '0'
  && typeof window !== 'undefined'
  && !LOCAL_HOST.test(window.location.hostname);

export const canOptimize = (src) => enabled && typeof src === 'string' && OPTIMIZABLE.test(src);

/** One URL for about `w` CSS-pixels × device pixel ratio (markers, map popups, HTML strings). */
export function imgUrl(src, w = 640, q = 75) {
  if (!canOptimize(src)) return src;
  const width = WIDTHS.find((x) => x >= w) || WIDTHS[WIDTHS.length - 1];
  return `/_vercel/image?url=${encodeURIComponent(src)}&w=${width}&q=${q}`;
}

export function srcSetOf(src, max = 1200) {
  if (!canOptimize(src)) return undefined;
  return WIDTHS.filter((w) => w <= max).map((w) => `${imgUrl(src, w)} ${w}w`).join(', ');
}
