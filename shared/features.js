// features.js
// The list of features that can be switched on and off. The popup builds one
// checkbox per entry, and each content script calls watchFeature() to follow
// its own setting. Loaded before the feature script (see manifest.json).
(() => {
    if (globalThis.SitecoreToolkit) return;

    const FEATURES = [
        {
            // Storage key. Never rename one: users would lose their setting.
            key: 'hideSkuListingTabs',
            title: 'Hide extra SKU Listing tabs',
            description: 'Show only the core tabs on SKU Listing items',
            default: true
        },
        {
            key: 'enhanceDeviceEditor',
            title: 'Enhanced Device Editor',
            description: 'Top/Bottom buttons, datasource names and clearer placeholders',
            default: true
        }
    ];

    const defaults = Object.fromEntries(FEATURES.map(f => [f.key, f.default]));

    // Calls onChange(enabled) once with the saved setting, then on every change.
    function watchFeature(key, onChange) {
        if (!(key in defaults)) throw new Error(`Unknown feature: ${key}`);

        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'sync' && key in changes) {
                onChange(changes[key].newValue ?? defaults[key]);
            }
        });
        chrome.storage.sync.get({ [key]: defaults[key] }, result => onChange(result[key]));
    }

    globalThis.SitecoreToolkit = { FEATURES, defaults, watchFeature };
})();
