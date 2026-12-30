// features.js
// The list of features that can be switched on and off. The popup builds one
// checkbox per entry, and each content script calls watchFeature() to follow
// its own setting. Loaded before the feature script (see manifest.json).
(() => {
    if (globalThis.SitecoreToolkit) return;

    // key:     storage key. Never rename one: users would lose their setting.
    // group:   heading in the popup. Keep features of a group together.
    // needs:   key of another feature this one depends on (optional).
    // setup:   link to a section of the options page (optional).
    // default: true unless stated.
    const FEATURES = [
        { group: 'Henry Schein', key: 'enhanceDeviceEditor', title: 'Enhanced Device Editor',
          description: 'Top/Bottom buttons, datasource names, and pills for empty components and unlinked items' },
        { group: 'Henry Schein', key: 'autoLoadDatasources', title: 'Get datasources automatically',
          description: 'When off, click Get datasources in the Device Editor', needs: 'enhanceDeviceEditor',
          default: false },
        { group: 'Henry Schein', key: 'hideSkuListingTabs', title: 'Hide extra tabs',
          description: 'Hides rarely used tabs, such as Appearance and Workflow', needs: 'tabSections',
          setup: { text: 'Choose tabs', section: 'tabs' } },

        { group: 'General', key: 'desktopNotifications', title: 'Desktop notifications',
          description: 'Tells you when a publish finishes' },
        { group: 'General', key: 'syntaxHighlighter', title: 'Syntax highlighter',
          description: 'Colors HTML and Scriban code' },
        { group: 'General', key: 'resumeLastItem', title: 'Reload from where you left off',
          description: 'Reopens your last item, and makes Back and Forward work' },
        { group: 'General', key: 'searchBox', title: 'Search box',
          description: 'Find content or media from the top bar' },

        { group: 'Content Editor', key: 'liveUrl', title: 'Live URL',
          description: 'Link to the page on the public website',
          setup: { text: 'Set up sites', section: 'sites-title' } },
        { group: 'Content Editor', key: 'liveStatus', title: 'Live status',
          description: 'Checks whether the page is published', needs: 'liveUrl' },
        { group: 'Content Editor', key: 'groupedErrors', title: 'Grouped errors',
          description: 'Lists validation errors at the top of the item' },
        { group: 'Content Editor', key: 'tabSections', title: 'Tab sections',
          description: 'Shows field sections as tabs' },
        { group: 'Content Editor', key: 'languageFlags', title: 'Language flags',
          description: 'Flags in the language menu, editor tab and publish window' },
        { group: 'Content Editor', key: 'treeAutoExpand', title: 'Tree auto expand',
          description: 'Keeps opening folders that hold a single item' },
        { group: 'Content Editor', key: 'characterCounter', title: 'Character counter',
          description: 'Shows the length of text fields' },
        { group: 'Content Editor', key: 'rightToLeft', title: 'Right-to-left text',
          description: 'For Arabic, Hebrew, Persian, Urdu and Sindhi' },
        { group: 'Content Editor', key: 'translateCopy', title: 'Translate mode copy button',
          description: 'Copies text between languages in Translate mode' },
        { group: 'Content Editor', key: 'messageBarIcons', title: 'Fancy message bars',
          description: 'Clearer icons on Sitecore warnings' },
        { group: 'Content Editor', key: 'editorExtras', title: 'Other enhancements',
          description: 'Copy buttons, item name in the browser tab, switches and more' }
    ];

    const defaults = Object.fromEntries(FEATURES.map(f => [f.key, f.default ?? true]));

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
