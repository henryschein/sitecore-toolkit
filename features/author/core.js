// core.js
// Shared by the scripts in this folder. Sitecore rebuilds parts of the page all
// the time, so a feature gives two functions:
//
//   apply(item)  Add whatever is missing. Runs after every page change, so it
//                must do nothing when everything is already in place.
//   remove()     Undo it all. Runs when the feature is switched off.
//
// Based on ideas from Sitecore Author Toolbox by Ugo Quaisse (MIT license, see
// THIRD_PARTY_NOTICES.md).
(() => {
    const toolkit = globalThis.SitecoreToolkit;
    if (toolkit.editorFeature) return;

    const GUID = /\{[0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12}\}/i;
    const features = [];

    const isContentEditor = () => Boolean(document.getElementById('scLanguage'));

    // Sitecore Author Toolbox marks the page. Two copies would fight each other.
    const authorToolboxIsOn = () => Boolean(document.body?.classList.contains('satExtension'));

    // The open item, or null. path needs the Quick Info section.
    function getItem() {
        const rows = {};
        document.querySelectorAll('.scEditorQuickInfo > tbody > tr').forEach(row => {
            if (row.cells.length > 1) rows[row.cells[0].textContent.trim()] = row.cells[1];
        });
        const value = label => rows[label]?.querySelector('input')?.value.trim() || '';

        const current = document.getElementById('__CurrentItem')?.value || '';
        const id = (value('Item ID:').match(GUID) || current.match(GUID) || [])[0];
        if (!id) return null;

        const versionTitle = document.querySelector('.scEditorHeaderVersionsVersion')?.title || '';
        return {
            id: id.toUpperCase(),
            name: (rows['Item name:']?.textContent || '').split('- Display name:')[0].trim(),
            path: value('Item path:').toLowerCase().replace(/\/+$/, ''),
            template: (rows['Template:']?.textContent || '').trim().toLowerCase(),
            language: (document.getElementById('scLanguage')?.value ||
                (current.match(/[?&]lang=([\w-]+)/) || [])[1] || '').toLowerCase(),
            version: (versionTitle.match(/\d+/) || current.match(/[?&]ver=(\d+)/)?.slice(1) || [''])[0]
        };
    }

    /* ---------- Running the features ---------- */

    let timer = null;
    let steppedAside = false;

    function run() {
        timer = null;
        if (steppedAside) return;

        if (authorToolboxIsOn()) {
            steppedAside = true;
            console.info('[Sitecore Toolkit] Sitecore Author Toolbox is on, so its features are left to it.');
            features.filter(f => f.enabled).forEach(f => attempt(f, () => f.remove()));
            return;
        }

        const item = getItem();
        features.filter(f => f.enabled).forEach(f => attempt(f, () => f.apply(item)));
    }

    // One broken feature must not stop the others
    function attempt(feature, action) {
        try {
            action();
        } catch (error) {
            console.warn(`[Sitecore Toolkit] ${feature.key}:`, error);
        }
    }

    const schedule = () => {
        timer ??= setTimeout(run, 60);
    };

    function editorFeature(key, { apply, remove }) {
        const feature = { key, apply, remove, enabled: false };
        features.push(feature);
        toolkit.watchFeature(key, enabled => {
            if (feature.enabled && !enabled) attempt(feature, remove);
            feature.enabled = enabled;
            schedule();
        });
        return feature;
    }

    // "value" also covers Sitecore switching item or language in hidden fields
    new MutationObserver(schedule).observe(document.documentElement, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['value', 'class']
    });

    // Lets the popup warn about Author Toolbox
    if (isContentEditor()) {
        setTimeout(() => chrome.storage.local.set({ authorToolboxIsOn: authorToolboxIsOn() }), 3000);
    }

    /* ---------- Helpers ---------- */

    // el('a', { className: 'x', href: '…' }, 'text', otherElement)
    function el(tag, props = {}, ...children) {
        const element = Object.assign(document.createElement(tag), props);
        element.append(...children);
        return element;
    }

    // Puts a message bar right above the tabs or the first section, below the
    // item title. If those aren't there yet, does nothing: apply() runs again.
    function insertBar(bar) {
        // [data-sct] because Sitecore has an empty #scEditorTabs of its own elsewhere
        const target = document.querySelector('#scEditorTabs[data-sct]') ||
            document.querySelector('.scEditorSectionCaptionCollapsed, .scEditorSectionCaptionExpanded') ||
            (isContentEditor() ? null : document.getElementById('MainPanel'));
        target?.before(bar);
    }

    function messageBar(id, type, icon, ...content) {
        const iconBox = el('div', { className: 'scMessageBarIcon' });
        iconBox.style.backgroundImage = `url(${chrome.runtime.getURL(`images/${icon}.svg`)})`;
        return el('div', { id, className: `scMessageBar ${type}` },
            iconBox, el('div', { className: 'scMessageBarTextContainer' }, ...content));
    }

    const callPage = (action, args = {}) => document.dispatchEvent(
        new CustomEvent('sct-call', { detail: JSON.stringify({ action, ...args }) })
    );

    Object.assign(toolkit, {
        editorFeature, refresh: schedule, isContentEditor, authorToolboxIsOn, getItem, el, insertBar, messageBar, callPage, GUID
    });
})();
