// log.js
// Sends errors, and a few notes on what the toolkit was doing, to background.js,
// which keeps the log. People download it from the popup and send it to support.
// Never log field content or search text. Server names are removed below.
(() => {
    const toolkit = globalThis.SitecoreToolkit;
    if (toolkit.log) return;

    const HOME = chrome.runtime.getURL('');
    const counts = new Map();

    // False in tabs that were open while the toolkit was updated or reloaded: the
    // old scripts keep running, but the browser has cut them off. A refresh fixes it.
    const isConnected = () => Boolean(globalThis.chrome?.runtime?.id);

    const clean = text => String(text ?? '').replaceAll(HOME, '').replaceAll(location.host || '\0', '[server]');

    // level: 'info', 'warn' or 'error'. source: feature or script name.
    function log(level, source, message, error) {
        if (!isConnected()) return;

        const text = clean([message, error && (error.message || error)].filter(Boolean).join(': '));
        if (level !== 'info') {
            // Some features run after every page change, so only report a
            // repeating problem the 1st, 10th, 100th… time
            const key = `${source}|${text}`;
            const count = (counts.get(key) || 0) + 1;
            counts.set(key, count);
            if (!Number.isInteger(Math.log10(count))) return;
            console.warn(`[Sitecore Toolkit] ${source}: ${message || ''}`, error || '');
            send({ level, source, count, text, stack: clean(error?.stack) });
        } else {
            send({ level, source, count: 1, text, stack: '' });
        }
    }

    function send(entry) {
        const page = location.href.startsWith(HOME) ? '' : location.pathname.replaceAll('%20', ' ');
        chrome.runtime.sendMessage({
            type: 'log', entry: { ...entry, page, item: entry.source === 'item' ? '' : toolkit.openItem || '' }
        }).catch(() => {});
    }

    // Errors nobody caught. Sitecore's own errors are left out.
    const isOurs = (error, file = '') => file.startsWith(HOME) || String(error?.stack).includes(HOME);
    addEventListener('error', event => {
        if (isOurs(event.error, event.filename)) log('error', 'uncaught', '', event.error || event.message);
    });
    addEventListener('unhandledrejection', event => {
        if (isOurs(event.reason)) log('error', 'uncaught', '', event.reason);
    });

    Object.assign(toolkit, { log, isConnected, openItem: '' });
})();
