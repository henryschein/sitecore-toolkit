// tabs.js
// Which Content Editor tabs are hidden. Used by hide-tabs.js, and edited on the
// options page.
//
// Only a person's own changes are stored, so a tab added to DEFAULTS in a new
// release still reaches people who have edited their list.
(() => {
    // { tabs: { [id]: { name, hide } }, skuListing: false if switched off }
    const KEY = 'hiddenTabs';

    // Hidden on every item, unless a person switches one off
    const DEFAULTS = [
        'Access Restriction Error Message Details', 'Adding To Favorite', 'Additional Article Hero', 'Advanced',
        'Appearance', 'Backorder Notification', 'Base Price Fields', 'Event', 'GTM Details', 'Help', 'Indexing',
        'Insert Options', 'Item Buckets', 'Layout', 'Mirakl', 'Press Release Date', 'Refrigerated Modal Information',
        'Review Cycle', 'Sitemap Settings', 'Tagging', 'Tasks', 'Validation Rules', 'Workflow'
    ];

    // Spaces, punctuation, capitals and a final "s" don't matter
    const toId = name => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/s$/, '');

    // { tabs: [{ id, name, hide, custom }], skuListing }
    function merge({ tabs: changes = {}, skuListing = true } = {}) {
        const tabs = new Map(DEFAULTS.map(name => [toId(name), { id: toId(name), name, hide: true, custom: false }]));
        for (const [id, { name, hide }] of Object.entries(changes)) {
            tabs.set(id, tabs.has(id) ? { ...tabs.get(id), hide } : { id, name, hide, custom: true });
        }
        return { tabs: [...tabs.values()], skuListing };
    }

    // Calls onChange(settings) now and whenever the list is edited
    function watch(onChange) {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'sync' && KEY in changes) onChange(merge(changes[KEY].newValue));
        });
        chrome.storage.sync.get(KEY, result => onChange(merge(result[KEY])));
    }

    function save({ tabs, skuListing }) {
        const changed = tabs.filter(tab => tab.custom || !tab.hide);
        return chrome.storage.sync.set({
            [KEY]: { tabs: Object.fromEntries(changed.map(({ id, name, hide }) => [id, { name, hide }])), skuListing }
        });
    }

    globalThis.SitecoreToolkitTabs = { toId, merge, watch, save };
})();
