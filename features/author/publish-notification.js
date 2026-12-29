// publish-notification.js
// Desktop notification when the publish window reaches its last page.
(() => {
    const { editorFeature } = SitecoreToolkit;
    let observer = null;
    let wasVisible = false;

    function onChange() {
        const page = document.getElementById('LastPage');
        const visible = Boolean(page?.getClientRects().length);
        if (visible && !wasVisible && SitecoreToolkit.isConnected()) {
            const text = selector => page.querySelector(selector)?.textContent.trim();
            chrome.runtime.sendMessage({
                type: 'publishFinished',
                title: text('.sc-text-largevalue') || text('#Success > div') || 'Publish finished',
                message: text('.scFieldLabel') || 'Sitecore has finished publishing.'
            });
        }
        wasVisible = visible;
    }

    editorFeature('desktopNotifications', {
        apply() {
            const page = document.getElementById('LastPage');
            if (observer || !page || !/publish/i.test(location.href)) return;
            observer = new MutationObserver(onChange);
            observer.observe(page, { attributes: true });
        },
        remove() {
            observer?.disconnect();
            observer = null;
        }
    });
})();
