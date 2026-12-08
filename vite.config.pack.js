import { defineConfig } from 'vite';

export default defineConfig(({}) => {
    return {
      build: {
        lib: {
          entry: {
            "booster-pack": "./lib/ext/booster-pack.mjs"
          },
          formats: ["es"],
          fileName: (format, name) => `${name}.min.mjs`
        },
        rolldownOptions: {
          output: {
            // Minify, but keep the original identifier names
            minify: { compress: true, mangle: false, codegen: { removeWhitespace: true } },
          },
        },
      }
    }
});