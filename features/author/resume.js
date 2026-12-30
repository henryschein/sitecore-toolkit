// resume.js
// Reopens the last item, and puts each item in the browser history so Back,
// Forward and reload work. The address ends in #{item id}_language_version.
(() => {
    const { editorFeature, isContentEditor, getItem, callPage, el, GUID } = SitecoreToolkit;
    const params = new URLSearchParams(location.search.toLowerCase());

    // Sitecore was asked for a specific item, or this is a picker or the Media Library
    const opensSomethingElse = ['fo', 'ro', 'id', 'mo', 'sc_ce_uri'].some(name => params.has(name)) ||
        (params.get('he') || '').includes('media');
    const isMainEditor = isContentEditor() && !opensSomethingElse &&
        Boolean(document.getElementById('ContentTreeHolder'));

    const STORE = 'lastItems';
    const RESTORE_MS = 10000;
    const toHash = item => `#${item.id}_${item.language}_${item.version}`;
    const sameItem = (a, b) => a.id === b.id && a.language === b.language;

    function fromHash() {
        const [id, language = '', version = ''] = decodeURIComponent(location.hash.slice(1)).split('_');
        if (!GUID.test(id) || !/^[\w-]*$/.test(language) || !/^\d*$/.test(version)) return null;
        return { id: id.toUpperCase(), language: language.toLowerCase(), version };
    }

    let started = false;
    let restoring = null;
    let restoreUntil = 0;
    let saved = '';

    // Ignore other items until this one has loaded
    function waitFor(target) {
        restoring = target;
        restoreUntil = Date.now() + RESTORE_MS;
    }

    // Small "please wait" box. Doesn't block clicks.
    const NOTICE = 'sctResuming';
    const hideNotice = () => document.getElementById(NOTICE)?.remove();
    function showNotice() {
        hideNotice();
        const notice = el('div', { id: NOTICE }, el('span'), 'Resuming where you left off…');
        notice.setAttribute('role', 'status');
        document.body.append(notice);
        setTimeout(() => notice.remove(), RESTORE_MS); // the item may be gone
    }

    async function start() {
        const { [STORE]: items = {} } = await chrome.storage.local.get(STORE);
        const target = fromHash() || items[location.origin];
        const current = getItem();
        if (target && !(current && sameItem(target, current))) {
            waitFor(target);
            showNotice();
            // Let Sitecore finish starting up
            setTimeout(() => callPage('loadItem', target), 500);
        }
        started = 'ready';
    }

    async function save(item) {
        const hash = toHash(item);
        if (hash === saved) return;
        const isFirst = !saved;
        saved = hash;
        if (decodeURIComponent(location.hash) !== hash) {
            history[isFirst ? 'replaceState' : 'pushState'](null, '', hash);
        }
        const { [STORE]: items = {} } = await chrome.storage.local.get(STORE);
        items[location.origin] = { id: item.id, language: item.language, version: item.version };
        chrome.storage.local.set({ [STORE]: items });
    }

    function onPopState() {
        const target = fromHash();
        if (!target) return;
        saved = toHash(target);
        waitFor(target);
        callPage('loadItem', target);
    }

    editorFeature('resumeLastItem', {
        apply(item) {
            if (!isMainEditor) return;
            if (!started) {
                started = 'starting';
                window.addEventListener('popstate', onPopState);
                start();
                return;
            }
            if (started !== 'ready' || !item) return;

            // Don't save the item that is still open while another one is loading
            if (restoring && !sameItem(restoring, item) && Date.now() < restoreUntil) return;
            restoring = null;
            hideNotice();
            save(item);
        },
        remove() {
            window.removeEventListener('popstate', onPopState);
            hideNotice();
            started = false;
            saved = '';
        }
    });
})();
