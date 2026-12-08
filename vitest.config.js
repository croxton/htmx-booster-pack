import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const root = fileURLToPath(new URL('.', import.meta.url));

/**
 * Serve test responses for htmx requests:
 * - /__fixtures/<name>.html: an HTML fragment from test/fixtures/responses,
 *   served as-is (Vite would otherwise inject its client script into .html files)
 * - /__status/<code>: an empty response with that status, e.g. 204 or 500
 */
function testResponses() {
  return {
    name: 'booster-test-responses',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');

        const status = url.pathname.match(/^\/__status\/(\d{3})$/);
        if (status) {
          res.statusCode = Number(status[1]);
          res.end();
          return;
        }

        const fixture = url.pathname.match(/^\/__fixtures\/([\w-]+\.html)$/);
        if (fixture) {
          try {
            const html = await readFile(`${root}test/fixtures/responses/${fixture[1]}`, 'utf8');
            res.setHeader('Content-Type', 'text/html');
            res.setHeader('Cache-Control', 'no-store');
            res.end(html);
          } catch {
            res.statusCode = 404;
            res.end();
          }
          return;
        }

        next();
      });
    },
  };
}

/**
 * Load the "Full example" factories from README.md as modules, so the tests
 * can check the documented code still works:
 * - virtual:readme/component-factory
 * - virtual:readme/conductor-factory
 */
function readmeExamples() {
  const PREFIX = 'virtual:readme/';
  const sections = {
    'component-factory': '### Custom component factory',
    'conductor-factory': '### Custom conductor factory',
  };

  // Replace text the example must contain, failing loudly if it doesn't
  const replace = (code, from, to, name) => {
    if (!code.includes(from)) {
      throw new Error(`README ${name} example: expected to find ${JSON.stringify(from)}`);
    }
    return code.replace(from, to);
  };

  return {
    name: 'booster-readme-examples',
    resolveId(id) {
      return id.startsWith(PREFIX) ? `\0${id}` : null;
    },
    async load(id) {
      if (!id.startsWith(`\0${PREFIX}`)) {
        return null;
      }
      const name = id.slice(PREFIX.length + 1);
      const readme = await readFile(`${root}README.md`, 'utf8');
      const section = readme.slice(readme.indexOf(sections[name]));
      const example = section.match(/Full example for Vite:\s*```js\n([\s\S]*?)\n```/);
      if (!example) {
        throw new Error(`README ${name} example: no "Full example for Vite" code block`);
      }

      let code = replace(example[1], "from 'htmx-booster-pack'", "from 'booster-under-test'", name);
      if (name === 'component-factory') {
        code = replace(code, '`../boosts/${component}.js`', '/* @vite-ignore */ `/test/fixtures/boosts/${component}.js`', name);
        // Export the factory instead of creating the extension
        code = code.replace(/\n(\/\/[^\n]*\n)*new BoosterExt\([^)]*\);\s*$/, '\nexport default ComponentFactory;\n');
        if (!code.includes('export default ComponentFactory')) {
          throw new Error(`README ${name} example: expected it to end with new BoosterExt(...)`);
        }
      } else {
        code = replace(code, '`../components/local/${entry.conductor}.js`', '/* @vite-ignore */ `/test/fixtures/boosts/${entry.conductor}.js`', name);
      }
      return code;
    },
  };
}

// A new object for each project: Vitest writes the project name into it
const browser = () => ({
  enabled: true,
  provider: playwright(),
  headless: true,
  screenshotFailures: false,
  instances: [{ browser: 'chromium' }],
});

export default defineConfig({
  plugins: [testResponses(), readmeExamples()],
  test: {
    projects: [
      {
        // Tests against the library source
        extends: true,
        resolve: {
          alias: { 'booster-under-test': `${root}lib/ext/booster-pack.mjs` },
        },
        test: {
          name: 'lib',
          include: ['test/**/*.test.js'],
          exclude: ['test/dist.test.js'],
          setupFiles: ['test/setup.js'],
          browser: browser(),
        },
      },
      {
        // Smoke tests against the built bundle (run `npm run build` first)
        extends: true,
        resolve: {
          alias: { 'booster-under-test': `${root}dist/booster-pack.min.mjs` },
        },
        test: {
          name: 'dist',
          include: ['test/dist.test.js'],
          setupFiles: ['test/setup.js'],
          browser: browser(),
        },
      },
    ],
  },
});
