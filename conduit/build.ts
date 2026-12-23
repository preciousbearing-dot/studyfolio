/**
 * Produces a plain-JavaScript copy of the browser entry and everything it imports, so an app with no
 * build step can load it as ES modules. Types are stripped by Node itself; nothing else is changed
 * except `.ts` import paths becoming `.js`.
 *
 * Usage: node conduit/build.ts <outDir>
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { stripTypeScriptTypes } from 'node:module';

const root = import.meta.dirname;
const out = resolve(process.argv[2] ?? join(root, '../build/conduit'));
const seen = new Set<string>();
const queue = [join(root, 'src/browser.ts')];
const FORBIDDEN = /from\s+'node:|require\(|process\./;

while (queue.length) {
  const file = queue.pop()!;
  if (seen.has(file)) continue;
  seen.add(file);
  const source = readFileSync(file, 'utf8');
  if (FORBIDDEN.test(source)) throw new Error(`${relative(root, file)} uses a Node-only API, so it cannot run in a browser.`);
  for (const m of source.matchAll(/from\s+'(\.[^']+\.ts)'/g)) queue.push(resolve(dirname(file), m[1]!));
  const js = stripTypeScriptTypes(source, { mode: 'strip' }).replace(/(from\s+'\.[^']+)\.ts'/g, "$1.js'");
  const target = join(out, relative(join(root, 'src'), file).replace(/\.ts$/, '.js'));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, `/* Generated from conduit/src/${relative(join(root, 'src'), file)}. Do not edit here. */\n${js}`);
}
console.log(`Wrote ${seen.size} files to ${out}`);
