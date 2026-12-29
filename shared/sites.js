// sites.js
// Where each Sitecore site is published. Used by Live URL and Live status, and
// edited on the options page.
//
// Only a person's own changes are stored, so a site added to DEFAULTS in a new
// release still reaches people who have edited their list.
(() => {
    const KEY = 'siteChanges'; // { [path]: site, or null if removed }

    // path      Path of the site's Home item, lowercase, no trailing slash
    // url       Public address, no trailing slash. Can contain {lang}
    // language  Whether the language goes after the address: <url>/en-us/<page>
    //
    // When adding one here, also add its address to host_permissions in
    // manifest.json, or Live status can't check it (npm run check verifies this).
    const DEFAULTS = [
        ['na/henryscheinus', 'https://www.henryschein.com'],
        ['na/henryscheinca', 'https://www.henryschein.ca'],
        ['na/insource', 'https://www.insourceonline.com'],
        ['uk/henryschein', 'https://www.henryschein.co.uk', false],
        ['uk/kentexpressuk', 'https://www.kentexpress.co.uk', false],
        ['global/corp', 'https://corporate.henryschein.com']
    ].map(([site, url, language = true]) => ({
        path: `/sitecore/content/henryschein/websites/${site}/home`, url, language
    }));

    function merge(changes = {}) {
        const sites = new Map(DEFAULTS.map(site => [site.path, site]));
        for (const [path, site] of Object.entries(changes)) {
            if (site) sites.set(path, { path, ...site });
            else sites.delete(path);
        }
        return [...sites.values()];
    }

    const load = async () => merge((await chrome.storage.sync.get(KEY))[KEY]);

    // Calls onChange(sites) now and whenever the list is edited
    function watch(onChange) {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'sync' && KEY in changes) onChange(merge(changes[KEY].newValue));
        });
        load().then(onChange);
    }

    function save(sites) {
        const changes = {};
        for (const { path } of DEFAULTS) {
            if (!sites.some(site => site.path === path)) changes[path] = null;
        }
        for (const { path, url, language } of sites) {
            const original = DEFAULTS.find(site => site.path === path);
            if (original?.url !== url || original.language !== language) changes[path] = { url, language };
        }
        return chrome.storage.sync.set({ [KEY]: changes });
    }

    // The public address of an item, or null if no site covers it
    function getPageUrl(sites, itemPath, language) {
        const site = sites
            .filter(s => itemPath === s.path || itemPath.startsWith(`${s.path}/`))
            .sort((a, b) => b.path.length - a.path.length)[0];
        if (!site) return null;
        const hasToken = site.url.includes('{lang}');
        const base = site.url.replaceAll('{lang}', language) +
            (site.language && !hasToken ? `/${language}` : '');
        // Sitecore publishes spaces as dashes
        const page = itemPath.slice(site.path.length).replaceAll(' ', '-') || '/';
        return { url: base + encodeURI(page), page };
    }

    // "https://example.com/*", for browser permissions
    const getOrigin = site => `${new URL(site.url.replaceAll('{lang}', 'en')).origin}/*`;

    globalThis.SitecoreToolkitSites = { DEFAULTS, load, watch, save, getPageUrl, getOrigin };
})();
