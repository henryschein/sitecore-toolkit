// background.js
// Does what a page script isn't allowed to: request another website and show
// desktop notifications.
importScripts('shared/sites.js');

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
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
    } catch {
        return {};
    }
}
