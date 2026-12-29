// extras.js
// "Other enhancements": copy buttons in Quick Info, the item name in the browser
// tab, a link to the item selected in a list, item paths in tree search
// results, on/off switches, and the Folder tab instead of Search.
(() => {
    const { editorFeature, isContentEditor, el, callPage, GUID } = SitecoreToolkit;
    let originalTitle = null;
    let openedFolderFor = '';

    function addCopyButtons() {
        document.querySelectorAll('.scEditorHeaderQuickInfoInput, .scEditorHeaderQuickInfoInputID').forEach(field => {
            if (field.dataset.sctCopy || !field.value || field.value === '[unknown]') return;
            field.dataset.sctCopy = '1';
            const button = el('button', { type: 'button', className: 'sctCopyValue', title: 'Copy' }, 'Copy');
            button.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(field.value);
                } catch {
                    // The clipboard API needs https
                    field.select();
                    document.execCommand('copy');
                }
                button.textContent = 'Copied';
                setTimeout(() => { button.textContent = 'Copy'; }, 1500);
            });
            field.after(button);
        });
    }

    function setTitle(item) {
        if (!isContentEditor() || !item?.name) return;
        originalTitle ??= document.title;
        const title = `${item.name} (${item.language.toUpperCase()})`;
        if (document.title !== title) document.title = title;
    }

    // "Open" link for the item selected in a Treelist or Multilist
    function onChange(event) {
        const list = event.target;
        if (!list.matches?.('select.scContentControlSelectedList, select.scContentControlMultilistBox')) return;
        list.parentElement.querySelector('.sctOpenItem')?.remove();
        const option = list.selectedOptions[0];
        const id = option?.value.match(GUID)?.[0];
        if (!id || list.selectedOptions.length !== 1) return;
        const link = el('a', { href: '#', className: 'sctOpenItem' }, `Open “${option.text}”`);
        link.addEventListener('click', clickEvent => {
            clickEvent.preventDefault();
            callPage('loadItem', { id });
        });
        list.before(link);
    }

    function addSearchPaths() {
        document.querySelectorAll('#SearchResult .scSearchLink').forEach(link => {
            if (!link.title || link.querySelector('.sctPath')) return;
            const path = link.title.toLowerCase();
            const home = path.indexOf('/home/');
            link.append(el('span', { className: 'sctPath' }, home < 0 ? path : path.slice(home + 5)));
        });
    }

    // Once per item, so you can still go to the Search tab yourself
    function preferFolderTab(item) {
        if (!item || openedFolderFor === item.id) return;
        const tabs = [...document.querySelectorAll('#EditorTabs > a')];
        if (!tabs.length) return;
        openedFolderFor = item.id;
        const named = name => tabs.find(tab => tab.textContent.trim().toLowerCase() === name);
        if (named('search')?.classList.contains('scRibbonEditorTabActive')) named('folder')?.click();
    }

    editorFeature('editorExtras', {
        apply(item) {
            document.documentElement.classList.toggle('sctExtras', true); // add() would re-trigger core.js
            document.addEventListener('change', onChange);
            addCopyButtons();
            setTitle(item);
            addSearchPaths();
            preferFolderTab(item);
        },
        remove() {
            document.documentElement.classList.remove('sctExtras');
            document.removeEventListener('change', onChange);
            document.querySelectorAll('.sctCopyValue, .sctOpenItem, .sctPath').forEach(e => e.remove());
            document.querySelectorAll('[data-sct-copy]').forEach(field => delete field.dataset.sctCopy);
            if (originalTitle !== null) document.title = originalTitle;
            originalTitle = null;
        }
    });
})();
