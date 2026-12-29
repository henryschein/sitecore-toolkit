// Quick sanity check: every file the extension refers to exists, and every script parses.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { getSection } from './changelog.mjs';

const problems = [];
const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
const scripts = manifest.content_scripts.flatMap(entry => entry.js);

const referenced = new Set([
    ...scripts,
    manifest.action.default_popup,
    ...Object.values(manifest.icons),
    ...Object.values(manifest.action.default_icon)
]);
for (const file of referenced) {
    if (!existsSync(file)) problems.push(`manifest.json refers to a missing file: ${file}`);
}

for (const folder of ['features', 'popup', 'shared']) {
    for (const file of readdirSync(folder).filter(name => name.endsWith('.js'))) {
        const path = `${folder}/${file}`;
        if (folder === 'features' && !scripts.includes(path)) {
            problems.push(`${path} is not listed in manifest.json`);
        }
        try {
            // --input-type keeps these classic scripts from being parsed as modules
            execFileSync(process.execPath, ['--check', '--input-type=commonjs', '-'], {
                input: readFileSync(path), stdio: ['pipe', 'pipe', 'pipe']
            });
        } catch (error) {
            problems.push(`${path} does not parse:\n${error.stderr}`);
        }
    }
}

if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) {
    problems.push(`Version must look like 1.2.3, found ${manifest.version}`);
}
if (!getSection(manifest.version)) {
    problems.push(`CHANGELOG.md has no notes for ${manifest.version}`);
}

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}
console.log(`OK: version ${manifest.version}`);
