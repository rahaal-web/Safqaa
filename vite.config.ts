import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const GH_PAGES_404_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Safqa | صفقة</title>
    <script>
      (function () {
        var l = window.location;
        var keep = l.hostname.endsWith('.github.io') ? 1 : 0;
        var segments = l.pathname.split('/').filter(Boolean);
        var baseSegments = segments.slice(0, keep);
        var routeSegment = segments.slice(keep)[0] || '';
        var validRoutes = [
          'home', 'collections', 'product', 'offer', 'search',
          'wishlist', 'cart', 'checkout', 'orders', 'profile',
          'location', 'admin', 'sell', 'merchant', 'auth',
          'privacy', 'terms', 'returns', 'contact', 'delete-account'
        ];
        var basePath = '/' + (baseSegments.length ? baseSegments.join('/') + '/' : '');
        var params = new URLSearchParams(l.search);
        if (routeSegment && validRoutes.indexOf(routeSegment) !== -1 && !params.get('p')) {
          params.set('p', routeSegment);
        }
        var qs = params.toString();
        l.replace(
          l.protocol + '//' + l.hostname + (l.port ? ':' + l.port : '') +
          basePath + (qs ? '?' + qs : '') + (l.hash || '')
        );
      })();
    </script>
  </head>
  <body></body>
</html>
`;

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ and adds SPA/GitHub Pages artifacts (.nojekyll, 404.html)
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(path.join(distDir, '.nojekyll'), '');
            fs.writeFileSync(path.join(distDir, '404.html'), GH_PAGES_404_HTML);
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-firebase-firestore',
                test: /[\\/]node_modules[\\/](@firebase[\\/]firestore|re2js|@firebase[\\/]webchannel-wrapper)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-firebase-auth',
                test: /[\\/]node_modules[\\/]@firebase[\\/]auth[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-firebase-core',
                test: /[\\/]node_modules[\\/](firebase[\\/](app|firestore|auth)|@firebase[\\/](app|util|component|logger|installations))[\\/]/,
                priority: 20,
              },
              {
                name: 'vendor-motion',
                test: /[\\/]node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
