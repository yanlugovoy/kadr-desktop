const { buildSync } = require('esbuild');
buildSync({
  entryPoints: ['src/main.jsx'],
  outfile: 'app.js',
  bundle: true,
  minify: true,
  jsx: 'automatic',
  target: 'es2020',
  legalComments: 'inline',
  define: { 'process.env.NODE_ENV': '"production"' },
});
