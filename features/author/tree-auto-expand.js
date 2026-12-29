// tree-auto-expand.js
// When you open a tree item that holds a single item, opens that one too.
(() => {
    const { editorFeature } = SitecoreToolkit;
    const isCollapsed = glyph => /collapsed/i.test(glyph?.getAttribute('src') || '');

    function onClick(event) {
        const glyph = event.target;
        // Capture phase: the icon still shows the state before this click
        if (!glyph.matches?.('.scContentTreeNodeGlyph') || !isCollapsed(glyph)) return;

        const node = glyph.closest('.scContentTreeNode');
        let tries = 0;
        const timer = setInterval(() => {
            const children = node.querySelectorAll(':scope > div > .scContentTreeNode');
            if (children.length || ++tries > 20) clearInterval(timer);
            if (children.length !== 1) return;
            const next = children[0].querySelector(':scope > .scContentTreeNodeGlyph');
            if (isCollapsed(next)) next.click();
        }, 200);
    }

    editorFeature('treeAutoExpand', {
        apply: () => document.addEventListener('click', onClick, true),
        remove: () => document.removeEventListener('click', onClick, true)
    });
})();
