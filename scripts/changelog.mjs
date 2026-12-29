// Returns the CHANGELOG.md text under "## [heading]", or null if there is no such section.
// Run directly to print one: node scripts/changelog.mjs 1.2.0
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function getSection(heading) {
    const sections = readFileSync('CHANGELOG.md', 'utf8').split(/^## /m).slice(1);
    const section = sections.find(s => s.startsWith(`[${heading}]`));
    return section ? section.slice(section.indexOf('\n')).trim() : null;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const notes = getSection(process.argv[2]);
    if (!notes) {
        console.error(`CHANGELOG.md has no notes for ${process.argv[2]}`);
        process.exit(1);
    }
    console.log(notes);
}
