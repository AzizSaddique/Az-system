import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const distIndexPath = path.join(distDir, 'index.html');

const PRERENDER_ROUTES = [
  { url: '/', outFile: path.join(distDir, 'index.html') },
  { url: '/about', outFile: path.join(distDir, 'about', 'index.html') },
  { url: '/projects', outFile: path.join(distDir, 'projects', 'index.html') },
  { url: '/journey', outFile: path.join(distDir, 'journey', 'index.html') },
  { url: '/contact', outFile: path.join(distDir, 'contact', 'index.html') },
  { url: '/privacy', outFile: path.join(distDir, 'privacy', 'index.html') },
  { url: '/voice-agent', outFile: path.join(distDir, 'voice-agent', 'index.html') },
  { url: '/404', outFile: path.join(distDir, '404.html') },
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function serializeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function replaceOrRemoveTag(html, pattern, replacementHtml) {
  if (!pattern.test(html)) {
    return replacementHtml ? html.replace('</head>', () => `    ${replacementHtml}\n  </head>`) : html;
  }
  return html.replace(pattern, () => replacementHtml);
}

function applyRouteHtml(templateHtml, renderResult) {
  const { appHtml, seo, structuredData } = renderResult;
  let html = templateHtml;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(seo.title)}</title>`);

  html = replaceOrRemoveTag(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeAttr(seo.description)}" />`
  );

  html = replaceOrRemoveTag(
    html,
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${escapeAttr(seo.robots)}" />`
  );

  if (seo.canonicalUrl) {
    html = replaceOrRemoveTag(
      html,
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${escapeAttr(seo.canonicalUrl)}" />`
    );
    html = replaceOrRemoveTag(
      html,
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${escapeAttr(seo.canonicalUrl)}" />`
    );
    html = replaceOrRemoveTag(
      html,
      /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:url" content="${escapeAttr(seo.canonicalUrl)}" />`
    );
  } else {
    html = html.replace(/^[ \t]*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>\r?\n?/im, () => '');
    html = html.replace(/^[ \t]*<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>\r?\n?/im, () => '');
    html = html.replace(/^[ \t]*<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>\r?\n?/im, () => '');
  }

  html = replaceOrRemoveTag(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeAttr(seo.title)}" />`
  );
  html = replaceOrRemoveTag(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeAttr(seo.description)}" />`
  );
  html = replaceOrRemoveTag(
    html,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeAttr(seo.title)}" />`
  );
  html = replaceOrRemoveTag(
    html,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeAttr(seo.description)}" />`
  );

  html = html.replace(
    /^[ \t]*<script[^>]*id="route-seo-jsonld"[^>]*>[\s\S]*?<\/script>\r?\n?/gim,
    () => ''
  );

  if (structuredData) {
    const scriptTag = `    <script type="application/ld+json" id="route-seo-jsonld">${serializeJsonLd(structuredData)}</script>\n  </head>`;
    html = html.replace('</head>', () => scriptTag);
  }

  html = html.replace('<div id="root"></div>', () => `<div id="root">${appHtml}</div>`);
  return html;
}

function collectLocalAssetPaths(html) {
  const refs = new Set();
  const attrRe = /\b(?:href|src)="(\/[^"]*)"/gi;
  let match;
  while ((match = attrRe.exec(html)) !== null) {
    const raw = match[1];
    const clean = raw.split(/[?#]/)[0];
    if (
      clean.startsWith('/assets/') ||
      clean.startsWith('/images/') ||
      /\.[a-z0-9]{2,6}$/i.test(clean)
    ) {
      refs.add(clean);
    }
  }

  const srcsetRe = /\b(?:imagesrcset|srcset)="([^"]+)"/gi;
  while ((match = srcsetRe.exec(html)) !== null) {
    for (const part of match[1].split(',')) {
      const candidate = part.trim().split(/\s+/)[0];
      if (candidate && candidate.startsWith('/')) {
        refs.add(candidate.split(/[?#]/)[0]);
      }
    }
  }

  return Array.from(refs);
}

function verifyGeneratedOutput(routeUrl, html) {
  if (html.includes('<div id="root"></div>')) {
    throw new Error(`Prerender failed: empty #root in ${routeUrl}`);
  }
  if (html.includes('PROGRESSIVE ROUTE MOUNT') || html.includes('LOADING ROUTE TELEMETRY')) {
    throw new Error(`Prerender failed: Suspense fallback leaked into SSR HTML for ${routeUrl}`);
  }
  if (/(?:href|src)="\/src\//i.test(html)) {
    throw new Error(`Prerender failed: development /src/ asset path detected in ${routeUrl}`);
  }

  for (const assetUrl of collectLocalAssetPaths(html)) {
    const decodedRelPath = decodeURIComponent(assetUrl).replace(/^\/+/, '');
    const resolvedPath = path.join(distDir, decodedRelPath);
    if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
      throw new Error(`Prerender failed: referenced asset missing from dist/: ${assetUrl} (${routeUrl})`);
    }
  }
}

async function runPrerender() {
  if (!fs.existsSync(distIndexPath)) {
    throw new Error(`Missing client build output at ${distIndexPath}. Run "vite build" first.`);
  }

  const templateHtml = fs.readFileSync(distIndexPath, 'utf8');
  if (!templateHtml.includes('<div id="root"></div>')) {
    throw new Error('Expected empty <div id="root"></div> mount point in dist/index.html.');
  }

  // Build SSR renderer inside node_modules/.cache so Node ESM resolves dependencies
  // without polluting dist/ or modifying vite.config.ts.
  const tmpSsrDir = path.join(rootDir, 'node_modules', '.cache', `az-prerender-ssr-${process.pid}`);

  try {
    await build({
      configFile: false,
      root: rootDir,
      plugins: [react()],
      resolve: {
        alias: {
          '@': path.resolve(rootDir, 'src'),
        },
      },
      build: {
        ssr: path.resolve(rootDir, 'src', 'entry-server.tsx'),
        outDir: tmpSsrDir,
        emptyOutDir: true,
        ssrEmitAssets: false,
        rollupOptions: {
          output: {
            assetFileNames: (assetInfo) => {
              if (assetInfo.name === 'M.AZIZ SADDQIUE CV.pdf') {
                return 'assets/Muhammad-Aziz-Saddique-Resume-[hash][extname]';
              }
              if (assetInfo.name && /\.(woff|woff2)$/.test(assetInfo.name)) {
                return 'assets/fonts/[name][extname]';
              }
              return 'assets/[name]-[hash][extname]';
            },
          },
        },
      },
      logLevel: 'error',
    });

    const serverEntryPath = path.join(tmpSsrDir, 'entry-server.js');
    const { render } = await import(pathToFileURL(serverEntryPath).href);

    console.log('\nPrerendering static production routes:');
    for (const route of PRERENDER_ROUTES) {
      const renderResult = render(route.url);
      const outputHtml = applyRouteHtml(templateHtml, renderResult);
      verifyGeneratedOutput(route.url, outputHtml);

      fs.mkdirSync(path.dirname(route.outFile), { recursive: true });
      fs.writeFileSync(route.outFile, outputHtml, 'utf8');

      const relOut = path.relative(rootDir, route.outFile).replace(/\\/g, '/');
      const sizeKb = (Buffer.byteLength(outputHtml, 'utf8') / 1024).toFixed(2);
      console.log(`  ✓ ${route.url.padEnd(10)} -> ${relOut.padEnd(26)} (${sizeKb} kB)`);
    }
    console.log('');
  } finally {
    fs.rmSync(tmpSsrDir, { recursive: true, force: true });
  }
}

runPrerender().catch((err) => {
  console.error(err);
  process.exit(1);
});
