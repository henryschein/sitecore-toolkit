// live-url.js
// Links to the open item on the public website and checks that it is there.
// Sites come from shared/sites.js and the options page.
(() => {
    const { editorFeature, refresh, el, insertBar, messageBar } = SitecoreToolkit;
    const BAR = 'sctLiveUrl';
    const NOT_PAGES = /\/(data|page components|presentation|settings)(\/|$)/;

    const getBar = () => document.getElementById(BAR);

    let sites = [];
    SitecoreToolkitSites.watch(list => {
        sites = list;
        refresh();
    });

    function getLiveUrl(item) {
        const result = SitecoreToolkitSites.getPageUrl(sites, item.path, item.language);
        return result && !NOT_PAGES.test(result.page) ? result.url : null;
    }

    editorFeature('liveUrl', {
        apply(item) {
            const url = item && getLiveUrl(item);
            if (!url) {
                getBar()?.remove();
                return;
            }
            if (getBar()?.dataset.url === url) return;

            getBar()?.remove();
            const bar = messageBar(BAR, 'scInformation', 'rocket',
                el('div', { className: 'scMessageBarTitle' }, 'Live URL ', el('span', { className: 'sctStatus' })),
                el('a', { href: url, target: '_blank', rel: 'noopener' }, decodeURI(url)));
            bar.dataset.url = url;
            insertBar(bar);
        },
        remove: () => getBar()?.remove()
    });

    /* ---------- Status ---------- */

    function describe({ status, redirectedTo }) {
        if (!status) return ['unknown', "Couldn't check"];
        if (status === 404 || status === 410) return ['missing', 'Not published'];
        if (status >= 500) return ['missing', `Website error (${status})`];
        if (status >= 400) return ['unknown', `Couldn't check (${status})`];
        return redirectedTo ? ['live', 'Live (redirects to another page)'] : ['live', 'Live'];
    }

    function check(bar) {
        const label = bar.querySelector('.sctStatus');
        label.dataset.state = 'checking';
        label.textContent = 'Checking…';
        chrome.runtime.sendMessage({ type: 'pageStatus', url: bar.dataset.url }, response => {
            const [state, text] = describe(chrome.runtime.lastError ? {} : response || {});
            label.dataset.state = state;
            label.textContent = text;
        });
    }

    const status = editorFeature('liveStatus', {
        apply() {
            const label = getBar()?.querySelector('.sctStatus');
            if (label && !label.dataset.state) check(getBar());
        },
        remove() {
            const label = getBar()?.querySelector('.sctStatus');
            if (label) {
                delete label.dataset.state;
                label.textContent = '';
            }
        }
    });

    // Sent by background.js when a publish in this browser tab finishes
    chrome.runtime.onMessage.addListener(message => {
        if (message.type === 'published' && status.enabled && getBar()) check(getBar());
    });
})();
