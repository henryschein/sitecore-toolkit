// remove-overflow-hidden.js
// Always running. Removes the "overflowHidden" class from <body> so the page can scroll.
(() => {
    function removeOverflowHidden() {
        const body = document.body;
        if (body && body.classList.contains('overflowHidden')) {
            body.classList.remove('overflowHidden');
            console.log('[Sitecore Toolkit] Removed overflowHidden from <body>');
        }
    }

    // Run immediately after load
    removeOverflowHidden();

    // Observe DOM mutations in case it gets re-added
    const observer = new MutationObserver(removeOverflowHidden);
    observer.observe(document.documentElement, {
        attributes: true,
        subtree: true,
        attributeFilter: ['class']
    });
})();
