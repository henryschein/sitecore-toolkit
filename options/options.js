// options.js
// Edits the list of sites used by Live URL (see shared/sites.js).
const { DEFAULTS, load, save, getOrigin } = SitecoreToolkitSites;
const table = document.getElementById('sites');
const message = document.getElementById('message');

function say(text, isError = false) {
    message.textContent = text;
    message.classList.toggle('error', isError);
}

function addRow(site) {
    const row = document.getElementById('row').content.cloneNode(true).firstElementChild;
    if (site) {
        row.querySelector('[name=path]').value = site.path;
        row.querySelector('[name=url]').value = site.url;
        row.querySelector('[name=language]').checked = site.language;
    }
    row.querySelector('.remove').addEventListener('click', () => {
        row.remove();
        say('Not saved yet');
    });
    table.append(row);
    return row;
}

const show = sites => {
    table.replaceChildren();
    sites.forEach(addRow);
};

function cleanUrl(text) {
    const url = text.trim().replace(/\/+$/, '');
    const address = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    try {
        const { hostname, search, hash } = new URL(address.replaceAll('{lang}', 'en'));
        return hostname.includes('.') && !search && !hash ? address : null;
    } catch {
        return null;
    }
}

// Reads the table and marks anything that needs fixing
function readRows() {
    const sites = [];
    const problems = [];
    for (const row of table.rows) {
        const [path, url] = ['path', 'url'].map(name => row.querySelector(`[name=${name}]`));
        if (!path.value.trim() && !url.value.trim()) continue;

        const site = {
            path: path.value.trim().toLowerCase().replace(/\/+$/, ''),
            url: cleanUrl(url.value),
            language: row.querySelector('[name=language]').checked
        };
        const isDuplicate = sites.some(other => other.path === site.path);
        const badPath = !site.path.startsWith('/sitecore/content/') || isDuplicate;
        path.setAttribute('aria-invalid', badPath);
        url.setAttribute('aria-invalid', !site.url);

        if (isDuplicate) problems.push('Each path can only be listed once.');
        else if (badPath) problems.push('Paths must start with /sitecore/content/.');
        if (!site.url) problems.push('Enter an address such as https://www.example.com.');
        sites.push(site);
    }
    return { sites, problem: problems[0] };
}

document.getElementById('form').addEventListener('submit', async event => {
    event.preventDefault();
    const { sites, problem } = readRows();
    if (problem) return say(problem, true);

    // Must come first: the browser only allows this right after a click
    const origins = [...new Set(sites.map(getOrigin))];
    const allowed = !origins.length || await chrome.permissions.request({ origins }).catch(() => false);
    try {
        await save(sites);
    } catch (error) {
        return say(`Couldn't save: ${error.message}`, true);
    }
    show(await load());
    say(allowed ? 'Saved' : "Saved. Live status can't check the new website without permission.");
});

document.getElementById('add').addEventListener('click', () => addRow().querySelector('input').focus());
document.getElementById('reset').addEventListener('click', () => {
    show(DEFAULTS);
    say('Click Save to keep the original list');
});
table.addEventListener('input', () => say('Not saved yet'));

load().then(show);
