import commonjs from '@rollup/plugin-commonjs';
import nodeResolve from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';

/** Bundle unique exécuté par le runtime Node du Stream Deck. */
export default {
  input: 'src/plugin.ts',
  output: {
    file: 'com.supernon0.multioutils.sdPlugin/bin/plugin.js',
    format: 'es',
    sourcemap: false
  },
  external: [/^node:/],
  plugins: [
    typescript({
      tsconfig: './tsconfig.json',
      // le modèle Home Assistant, le tri des pistes Son et la lecture de G HUB sont partagés avec l'app (packages/shared)
      include: ['src/**/*.ts', '../packages/shared/src/ha/*.ts', '../packages/shared/src/icon-indicator.ts', '../packages/shared/src/audio.ts', '../packages/shared/src/ghub.ts'],
      exclude: ['**/*.test.ts']
    }),
    nodeResolve({ preferBuiltins: true, extensions: ['.mjs', '.js', '.json', '.node', '.ts'] }),
    commonjs()
  ]
};
