// hide-tabs.js
// Hides rarely used tabs in the Content Editor, with a line under the tabs to
// show them again. The list is in shared/tabs.js and people can edit it. SKU
// Listing items have a stricter rule: only the core tabs stay. Works with the
// tabs from tab-sections.js and from Sitecore Author Toolbox.
(() => {
    // The only tabs shown on items that have a "SKU Listing Details" tab
    const SKU_LISTING_TAB = 'SKU Listing Details';
    const SKU_LISTING_TABS = ['Quick Info', SKU_LISTING_TAB, 'Lifetime', 'Publishing', 'Security', 'Statistics'];

    const { toId } = SitecoreToolkitTabs;
    const skuListingTabs = new Set(SKU_LISTING_TABS.map(toId));

    const HIDDEN = 'data-sct-hidden';
    const SHOW_KEY = 'showExtraTabs'; // set by the link under the tabs, per computer

    let enabled = false;
    let hideByTab = new Map(); // tab id -> true to hide it, false to always show it
    let skuListingRule = true;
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
            const settings = document.createElement('button');
            settings.type = 'button';
            settings.addEventListener('click', () => {
                if (SitecoreToolkit.isConnected()) chrome.runtime.sendMessage({ type: 'openSettings', section: 'tabs' });
            });
            note.append(document.createElement('span'), document.createElement('b'), button, settings);
            container.append(note);
        }
        const tabs = count === 1 ? 'tab' : 'tabs';
        const texts = [
            showExtra ? `Showing ${count} extra ${tabs}` : `${count} ${tabs} hidden`,
            errors && !showExtra ? `${errors} with errors` : '',
            showExtra ? 'Hide' : 'Show',
            'Choose tabs'
        ];
        [...note.children].forEach((element, i) => {
            if (element.textContent !== texts[i]) element.textContent = texts[i];
        });
    }

    // Remembers tab names, so the options page can suggest them
    const noted = new Set();
    async function noteNames(tabs) {
        const fresh = tabs.map(tab => tab.dataset.name || tab.textContent.trim()).filter(name => !noted.has(name));
        if (!fresh.length || !SitecoreToolkit.isConnected()) return;
        fresh.forEach(name => noted.add(name));
        const { knownTabs = {} } = await chrome.storage.local.get('knownTabs');
        const added = fresh.filter(name => toId(name) && !(toId(name) in knownTabs));
        if (!added.length) return;
        added.forEach(name => { knownTabs[toId(name)] = name; });
        await chrome.storage.local.set({ knownTabs });
    }

    function update(container) {
        const tabs = [...container.querySelectorAll('li.scEditorTab')];
        if (!tabs.length) return;

        const idOf = tab => toId(tab.textContent);
        const skuTab = tabs.find(tab => idOf(tab) === toId(SKU_LISTING_TAB));
        // Only items: dialogs such as Control Properties have tabs with the same names
        const isItem = Boolean(document.getElementById('scLanguage'));
        if (isItem) noteNames(tabs);
        const isExtra = tab => (isItem || skuTab) &&
            (hideByTab.get(idOf(tab)) ?? Boolean(skuTab && skuListingRule && !skuListingTabs.has(idOf(tab))));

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
            const visible = tabs.filter(tab => !hidden.includes(tab));
            (visible.includes(skuTab) ? skuTab : visible[0])?.click();
            openedId = ''; // this click wasn't the person's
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
    SitecoreToolkitTabs.watch(({ tabs, skuListing }) => {
        hideByTab = new Map(tabs.map(tab => [tab.id, tab.hide]));
        skuListingRule = skuListing;
        openedId = ''; // so the open tab can be hidden too
        updateAll();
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
