// unlinked-items.js
// Shows a "Not linked" pill in the content tree, on items in a page's Data
// folder that no component on that page uses. device-editor.js knows the
// components and calls markUnlinkedItems().
(() => {
    if (SitecoreToolkit.markUnlinkedItems) return;

    // The pill is drawn with CSS (::after), because Sitecore's own tree scripts
    // depend on the elements and text in the tree
    const PILL = 'data-sct-unlinked';
    const GUID = /^\{?[0-9a-f]{8}-?(?:[0-9a-f]{4}-?){3}[0-9a-f]{12}\}?$/i;
    const TIP = 'No component on this page uses this item, as last saved. Other pages or languages might: ' +
        'check its links before you delete it.';
    const UNSURE_TIP = "No active component on this page uses this item, as last saved. The toolkit can't tell " +
        'whether a disabled one does, or whether it is linked under another name. Check its links before you delete it.';

    const findLink = (id, root = document) => root.querySelector(`#Tree_Node_${id.replace(/[^0-9a-f]/gi, '').toUpperCase()}`);
    const nameOf = link => link.textContent.trim().toLowerCase();
    // Links of the items directly under this one. Empty if it isn't open.
    const childLinks = link => [...link.parentElement
        .querySelectorAll(':scope > div > .scContentTreeNode > [id^="Tree_Node_"]')];
    const isCollapsed = link => /collapsed/i.test(
        link.parentElement.querySelector(':scope > .scContentTreeNodeGlyph')?.getAttribute('src') || '');

    const getFolder = page => page && childLinks(page).find(link => nameOf(link) === 'data');

    // Adds the unlinked items of one page to result: link -> pill text
    function check({ id: pageId, dataSources, isComplete }, result) {
        const page = findLink(pageId);
        const folder = getFolder(page);
        if (!folder) return;

        const items = childLinks(folder);
        const linked = new Set();
        let missingName = false;
        let missingId = false;

        for (const dataSource of dataSources.map(text => text.trim()).filter(Boolean)) {
            if (GUID.test(dataSource)) {
                const target = findLink(dataSource);
                const item = target && items.find(link => link.parentElement.contains(target));
                if (item) linked.add(item);
                else if (!target) missingId = true; // not loaded in the tree, or somewhere else
                continue;
            }
            const isLocal = /^(local|page):/i.test(dataSource);
            const parts = dataSource.replace(/^\w+:/, '').toLowerCase().split('/').filter(Boolean);
            const index = parts.lastIndexOf('data');
            if (index < 0 || !parts[index + 1]) continue;
            const item = items.find(link => nameOf(link) === parts[index + 1]);
            if (item) linked.add(item);
            else if (isLocal || parts[index - 1] === nameOf(page)) missingName = true;
        }

        for (const link of items.filter(item => !linked.has(item))) {
            // The linked item could be inside this one, which hasn't been opened yet
            const mayHoldIt = missingId && isCollapsed(link) && !childLinks(link).length;
            result.set(link, !isComplete || missingName || mayHoldIt ? 'Not linked?' : 'Not linked');
        }
    }

    // pages: [{ id, dataSources, isComplete }]. isComplete is false if some
    // components' datasources are unknown, such as disabled ones. Runs often, so
    // it only touches what changed.
    SitecoreToolkit.markUnlinkedItems = pages => {
        const result = new Map();
        pages.forEach(page => check(page, result));

        document.querySelectorAll(`[${PILL}]`).forEach(link => {
            if (result.has(link)) return;
            link.removeAttribute(PILL);
            if ([TIP, UNSURE_TIP].includes(link.title)) link.removeAttribute('title');
        });
        result.forEach((text, link) => {
            if (link.getAttribute(PILL) === text) return;
            link.setAttribute(PILL, text);
            link.title = text.endsWith('?') ? UNSURE_TIP : TIP;
        });
    };

    // The items with a pill in one page's Data folder. null if that folder isn't
    // open in the tree.
    SitecoreToolkit.getUnlinkedItems = pageId => {
        const folder = getFolder(findLink(pageId));
        const items = folder ? childLinks(folder) : [];
        if (!items.length) return null;
        return items.filter(link => link.hasAttribute(PILL)).map(link => ({
            link,
            isUnsure: link.getAttribute(PILL).endsWith('?'),
            hasChildren: isCollapsed(link) || childLinks(link).length > 0
        }));
    };
})();
