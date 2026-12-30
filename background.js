// background.js
// Does what a page script isn't allowed to: request another website and show
// desktop notifications. Also keeps the log.
importScripts('shared/features.js', 'shared/sites.js');

/* ---------- Log ---------- */

const LOG_SIZE = 500;
let writing = Promise.resolve();

// One at a time, so entries that arrive together don't overwrite each other
function addToLog({ level, source, text, count = 1, stack = '', page = '', item = '' }, tab) {
    const entry = {
        level, source, page, item, count, tab,
        version: chrome.runtime.getManifest().version,
        text: String(text).slice(0, 500), stack: String(stack).slice(0, 1500)
    };
    const at = Date.now();
    writing = writing.then(async () => {
        const { log = [] } = await chrome.storage.local.get('log');
        log.push({ at, ...entry });
        await chrome.storage.local.set({ log: log.slice(-LOG_SIZE) });
    }).catch(error => console.warn('[Sitecore Toolkit] Log:', error));
    return writing;
}

const note = text => addToLog({ level: 'info', source: 'toolkit', text });
const report = error => addToLog({ level: 'error', source: 'background', text: error?.message || error, stack: error?.stack });
addEventListener('error', event => report(event.error || event.message));
addEventListener('unhandledrejection', event => report(event.reason));

chrome.runtime.onInstalled.addListener(({ reason, previousVersion }) => {
    if (reason === 'install') note('Installed');
    if (reason === 'update') note(`Updated or reloaded (was ${previousVersion})`);
});

chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    SitecoreToolkit.FEATURES.filter(f => f.key in changes).forEach(({ key, title }) => {
        note(`${title} turned ${changes[key].newValue ?? SitecoreToolkit.defaults[key] ? 'on' : 'off'}`);
    });
});

/* ---------- Messages from the pages ---------- */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'log') {
        addToLog(message.entry, sender.tab?.id);
        return;
    }
    if (message.type === 'openSettings') {
        chrome.tabs.create({ url: chrome.runtime.getURL(`options/options.html#${message.section}`) });
        return;
    }
    if (message.type === 'pageStatus') {
        checkPage(message.url).then(sendResponse);
        return true; // answers later
    }
    if (message.type === 'publishFinished') {
        chrome.notifications.create({
            type: 'basic', iconUrl: 'icons/icon128.png', title: message.title, message: message.message
        });
        // The page may have just gone live, so check its status again
        chrome.tabs.sendMessage(sender.tab.id, { type: 'published' }).catch(() => {});
    }
});

async function checkPage(url) {
    try {
        const origins = (await SitecoreToolkitSites.load()).map(SitecoreToolkitSites.getOrigin);
        if (!origins.includes(`${new URL(url).origin}/*`)) return {};
        const response = await fetch(url, {
            credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(15000)
        });
        const trim = address => address.replace(/\/$/, '').toLowerCase();
        return { status: response.status, redirectedTo: trim(response.url) !== trim(url) ? response.url : '' };
    } catch (error) {
        addToLog({ level: 'warn', source: 'liveStatus', text: `Couldn't check ${url}: ${error.message}` });
        return {};
    }
}
