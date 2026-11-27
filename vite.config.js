import { defineConfig } from 'vite';

// base: './' => chemins relatifs, le build fonctionne tel quel sur GitHub Pages
// (https://<pseudo>.github.io/<depot>/) comme en local.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 4000, // @pkmn/sim embarque toutes les données Showdown
  },
  server: { host: true }, // accessible depuis un téléphone sur le même réseau
});
