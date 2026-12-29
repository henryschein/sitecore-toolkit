// Publishes a new version: npm run release patch|minor|major
// Bumps manifest.json, dates the CHANGELOG notes, commits, tags and pushes.
// GitHub Actions then builds the zip and creates the release.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { getSection } from './changelog.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const fail = message => {
    console.error(message);
    process.exit(1);
};

const part = ['major', 'minor', 'patch'].indexOf(process.argv[2]);
if (part < 0) fail('Usage: npm run release patch|minor|major');
if (git('branch', '--show-current') !== 'main') fail('Switch to the main branch first.');
if (git('status', '--porcelain')) fail('Commit or discard your changes first.');
if (!getSection('Unreleased')) fail('Describe the changes under "## [Unreleased]" in CHANGELOG.md first.');

git('fetch', 'origin', 'main');
if (git('rev-list', '--count', 'HEAD..origin/main') !== '0') fail('Run git pull first.');

const manifest = readFileSync('manifest.json', 'utf8');
const numbers = JSON.parse(manifest).version.split('.').map(Number);
const version = numbers.map((n, i) => (i < part ? n : i === part ? n + 1 : 0)).join('.');
const date = new Date().toLocaleDateString('en-CA');

writeFileSync('manifest.json', manifest.replace(/("version": )"[^"]+"/, `$1"${version}"`));
writeFileSync('CHANGELOG.md', readFileSync('CHANGELOG.md', 'utf8')
    .replace('## [Unreleased]', `## [Unreleased]\n\n## [${version}] - ${date}`));

try {
    execFileSync(process.execPath, ['scripts/check.mjs'], { stdio: 'inherit' });
} catch {
    git('checkout', '--', 'manifest.json', 'CHANGELOG.md');
    fail('Check failed, nothing was released.');
}

git('commit', '-am', `Release v${version}`);
git('tag', '-a', `v${version}`, '-m', `v${version}`);
git('push', '--atomic', 'origin', 'main', `v${version}`);
console.log(`Pushed v${version}. The release appears in about a minute:`);
console.log('https://github.com/henryschein/sitecore-toolkit/releases');
