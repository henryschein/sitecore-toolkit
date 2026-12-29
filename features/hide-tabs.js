// hide-tabs.js
// Hides rarely used tabs in the Content Editor, with a line under the tabs to
// show them again. SKU Listing items have a stricter rule: only the core tabs
// stay. Works with the tabs from tab-sections.js and from Sitecore Author Toolbox.
(() => {
    // Hidden on every item. Spaces, capitals and a final "s" don't matter.
    const EXTRA_TABS = [
        'Access Restriction Error Message Details', 'Adding To Favorite', 'Additional Article Hero', 'Advanced',
        'Appearance', 'Backorder Notification', 'Base Price Fields', 'Event', 'GTM Details', 'Help', 'Indexing',
        'Insert Options', 'Item Buckets', 'Layout', 'Mirakl', 'Press Release Date', 'Refrigerated Modal Information',
        'Review Cycle', 'Sitemap Settings', 'Tagging', 'Tasks', 'Validation Rules', 'Workflow'
    ];
    // The only tabs shown on items that have a "SKU Listing Details" tab
    const SKU_LISTING_TAB = 'SKU Listing Details';
    const SKU_LISTING_TABS = ['Quick Info', SKU_LISTING_TAB, 'Lifetime', 'Publishing', 'Security', 'Statistics'];

    const normalize = name => name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/s$/, '');
    const extraTabs = new Set(EXTRA_TABS.map(normalize));
    const skuListingTabs = new Set(SKU_LISTING_TABS.map(normalize));

    const HIDDEN = 'data-sct-hidden';
    const SHOW_KEY = 'showExtraTabs'; // set by the link under the tabs, per computer

    let enabled = false;
    let showExtra = false;
    let openedId = ''; // tab the person (or an error link) opened on purpose

    function setHidden(element, hidden) {
        if (!element || element.hasAttribute(HIDDEN) === hidden) return;
        element.toggleAttribute(HIDDEN, hidden);
        if (hidden) element.style.setProperty('display', 'none', 'important');
        else element.style.removeProperty('display');
    }

    function setTabHidden(tab, hidden) {
        setHidden(tab, hidden);
        const spacer = tab.previousElementSibling;
        if (spacer?.classList.contains('scEditorTabEmpty')) setHidden(spacer, hidden);
    }

    // Adds or updates the "14 tabs hidden" line. Touches the page only on a change.
    function updateNote(container, count, errors) {
        let note = container.querySelector('.sctTabNote');
        if (!count) {
            note?.remove();
            return;
        }
        if (!note) {
            const button = document.createElement('button');
            button.type = 'button';
            button.addEventListener('click', () => {
                if (SitecoreToolkit.isConnected()) chrome.storage.local.set({ [SHOW_KEY]: !showExtra });
            });
            note = document.createElement('div');
            note.className = 'sctTabNote';
            note.append(document.createElement('span'), document.createElement('b'), button);
            container.append(note);
        }
        const tabs = count === 1 ? 'tab' : 'tabs';
        const texts = [
            showExtra ? `Showing ${count} extra ${tabs}` : `${count} ${tabs} hidden`,
            errors && !showExtra ? `${errors} with errors` : '',
            showExtra ? 'Hide' : 'Show'
        ];
        [...note.children].forEach((element, i) => {
            if (element.textContent !== texts[i]) element.textContent = texts[i];
        });
    }

    function update(container) {
        const tabs = [...container.querySelectorAll('li.scEditorTab')];
        if (!tabs.length) return;

        const nameOf = tab => normalize(tab.textContent);
        const skuTab = tabs.find(tab => nameOf(tab) === normalize(SKU_LISTING_TAB));
        // Only items: dialogs such as Control Properties have tabs with the same names
        const isItem = Boolean(document.getElementById('scLanguage'));
        const isExtra = tab => skuTab
            ? !skuListingTabs.has(nameOf(tab))
            : isItem && extraTabs.has(nameOf(tab));

        const extra = enabled ? tabs.filter(isExtra) : [];
        const isSelected = tab => tab.classList.contains('scEditorTabSelected');
        const hidden = showExtra ? [] :
            extra.filter(tab => !(isSelected(tab) && tab.dataset.id === openedId));
        tabs.forEach(tab => setTabHidden(tab, hidden.includes(tab)));

        const hasError = tab => tab.matches('.sctTabError, .scTabsError');
        updateNote(container, showExtra ? extra.length : hidden.length, hidden.filter(hasError).length);

        // Sitecore reopened a tab that is now hidden: go to a visible one instead.
        // Only in the visible editor, so stale copies in the page aren't touched.
        if (hidden.some(isSelected) && container.offsetParent !== null) {
            (skuTab || tabs.find(tab => !hidden.includes(tab)))?.click();
        }
    }

    // The page can hold more than one #scEditorTabs, some of them empty
    const updateAll = () => document.querySelectorAll('[id="scEditorTabs"]').forEach(update);

    // Sitecore swaps the editor contents when changing items, so keep watching.
    // Not requestAnimationFrame: it never fires in frames that aren't painted.
    let timer = null;
    const schedule = () => {
        timer ??= setTimeout(() => {
            timer = null;
            // The toolkit was updated or reloaded: show everything and stop
            if (!SitecoreToolkit.isConnected()) {
                observer.disconnect();
                enabled = false;
            }
            updateAll();
        }, 50);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['class']
    });

    // Capture phase: runs before the tab's own handler. An error link can open a
    // hidden tab, which then stays visible until another tab is opened.
    document.addEventListener('click', event => {
        const tab = event.target.closest?.('li.scEditorTab');
        if (!tab) return;
        openedId = tab.dataset.id;
        schedule();
    }, true);

    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && SHOW_KEY in changes) {
            showExtra = Boolean(changes[SHOW_KEY].newValue);
            updateAll();
        }
    });
    chrome.storage.local.get(SHOW_KEY, result => {
        showExtra = Boolean(result[SHOW_KEY]);
        // The key is from when this was only for SKU Listing items
        SitecoreToolkit.watchFeature('hideSkuListingTabs', value => {
            enabled = value;
            updateAll();
        });
    });
})();
