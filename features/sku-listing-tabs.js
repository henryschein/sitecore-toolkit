// sku-listing-tabs.js
// Auto-injected on Sitecore pages. When the Content Editor shows a SKU Listing
// item (detected by the presence of the "SKU Listing Details" tab), hide every
// editor tab except the ones in ALLOWED_TABS. Toggled from the popup menu.
//
// Tabs are matched on their data-id, which is a section key followed by the
// item's 32-character ID, e.g. "Section_SKU_Listing_Details3244E9FA...CE81".
(() => {
    const LOG = '[Sitecore Toolkit]';
    const MARKER_TAB = 'Section_SKU_Listing_Details';
    const ALLOWED_TABS = new Set([
        'QuickInfo_',
        'Section_SKU_Listing_Details',
        'Section_Lifetime',
        'Section_Publishing',
        'Section_Security',
        'Section_Statistics',
        'Section_Tagging',
        'Section_Tasks',
        'Section_Validation_Rules',
        'Section_Workflow'
    ]);
    const HIDDEN_ATTR = 'data-sct-hidden';

    let enabled = true;
    let loggedDetection = false;
    let loggedMissing = false;

    // Strip the trailing item ID so the key is the same on every item
    const tabKey = li => (li.getAttribute('data-id') || '').replace(/[0-9A-F]{32}$/i, '');

    const hide = li => {
        if (li && !li.hasAttribute(HIDDEN_ATTR)) {
            li.setAttribute(HIDDEN_ATTR, '');
            li.style.setProperty('display', 'none', 'important');
        }
    };

    function showAll() {
        document.querySelectorAll(`[${HIDDEN_ATTR}]`).forEach(li => {
            li.removeAttribute(HIDDEN_ATTR);
            li.style.removeProperty('display');
        });
    }

    function applyFilter() {
        if (!enabled) return;
        // The page can hold more than one element with id="scEditorTabs" (e.g. an
        // empty placeholder), so getElementById may return the wrong one. Check them all.
        document.querySelectorAll('[id="scEditorTabs"]').forEach(filterContainer);
    }

    function filterContainer(container) {
        const tabs = Array.from(container.querySelectorAll('li.scEditorTab'));
        if (tabs.length === 0) return;

        const marker = tabs.find(li => tabKey(li) === MARKER_TAB);
        if (!marker) {
            if (!loggedMissing) {
                console.log(`${LOG} editor tabs found but no SKU Listing Details tab:`, tabs.map(tabKey));
                loggedMissing = true;
            }
            return;
        }

        if (!loggedDetection) {
            console.log(`${LOG} SKU Listing item detected, filtering ${tabs.length} tabs`);
            loggedDetection = true;
        }

        let selectedHidden = false;
        for (const li of tabs) {
            if (ALLOWED_TABS.has(tabKey(li))) continue;
            hide(li);
            // Hide the spacer <li class="scEditorTabEmpty"> that precedes each tab
            const spacer = li.previousElementSibling;
            if (spacer && spacer.classList.contains('scEditorTabEmpty')) hide(spacer);
            if (li.classList.contains('scEditorTabSelected')) selectedHidden = true;
        }

        // If Sitecore restored a now-hidden tab as the active one, switch to SKU Listing Details
        // (only for the visible editor, so stale copies elsewhere in the page aren't touched)
        if (selectedHidden && container.offsetParent !== null) marker.click();
    }

    // Sitecore swaps the editor contents via AJAX when changing items, so keep watching.
    // Debounce with setTimeout (not requestAnimationFrame, which never fires in frames
    // the browser isn't painting, e.g. background Sitecore desktop windows).
    let timer = null;
    const observer = new MutationObserver(() => {
        if (timer) return;
        timer = setTimeout(() => {
            timer = null;
            applyFilter();
        }, 50);
    });

    const start = () => {
        observer.observe(document.documentElement, { childList: true, subtree: true });
        SitecoreToolkit.watchFeature('hideSkuListingTabs', value => {
            enabled = value;
            if (enabled) applyFilter();
            else showAll();
        });
    };

    if (document.documentElement) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
