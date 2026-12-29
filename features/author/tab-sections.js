// tab-sections.js
// Shows the field sections as tabs. sku-listing-tabs.js relies on this markup:
// #scEditorTabs, li.scEditorTab[data-id] and the li.scEditorTabEmpty before it.
(() => {
    const { editorFeature, el, callPage } = SitecoreToolkit;
    const CAPTIONS = '.scEditorSectionCaptionCollapsed, .scEditorSectionCaptionExpanded';
    const LAST_TAB = 'scTabSection';

    const getCaptions = () => [...document.querySelectorAll(CAPTIONS)].filter(caption => caption.id);
    const getTabs = () => document.querySelector('#scEditorTabs[data-sct]');
    const getPanel = caption =>
        caption.nextElementSibling?.tagName === 'TABLE' ? caption.nextElementSibling : null;

    function setExpanded(caption, expanded) {
        caption.classList.toggle('scEditorSectionCaptionExpanded', expanded);
        caption.classList.toggle('scEditorSectionCaptionCollapsed', !expanded);
    }

    function select(id) {
        for (const caption of getCaptions()) {
            const active = caption.id === id;
            setExpanded(caption, active);
            getPanel(caption)?.style.setProperty('display', active ? 'table' : 'none', 'important');
        }
        getTabs().querySelectorAll('.scEditorTab').forEach(tab => {
            tab.classList.toggle('scEditorTabSelected', tab.dataset.id === id);
        });
    }

    function onTabClick(tab) {
        const caption = document.getElementById(tab.dataset.id);
        if (!caption) return;
        const name = tab.dataset.name;
        localStorage.setItem(LAST_TAB, name);

        // Sitecore reads this field to know which sections are open (0) or closed (1)
        const state = document.getElementById('scSections');
        if (state) {
            state.value = getCaptions()
                .map(c => `${encodeURIComponent(c.dataset.sctName)}=${c === caption ? 0 : 1}`).join('&');
        }

        if (getPanel(caption)) select(caption.id);
        else callPage('openSection', { name: name === 'Quick Info' ? 'QuickInfo' : name });
    }

    function build(captions) {
        getTabs()?.remove();
        const list = el('ul');
        for (const caption of captions) {
            caption.dataset.sctName = caption.textContent.trim();
            caption.style.setProperty('display', 'none', 'important');
            const tab = el('li', { className: 'scEditorTab' }, caption.dataset.sctName);
            tab.dataset.id = caption.id;
            tab.dataset.name = caption.dataset.sctName;
            tab.addEventListener('click', () => onTabClick(tab));
            list.append(el('li', { className: 'scEditorTabEmpty' }), tab);
        }
        const tabs = el('div', { id: 'scEditorTabs' }, list);
        tabs.dataset.sct = '';
        captions[0].before(tabs);

        const last = localStorage.getItem(LAST_TAB);
        const start = captions.find(c => c.dataset.sctName === last && getPanel(c)) ||
            captions.find(getPanel);
        if (start) select(start.id);
    }

    editorFeature('tabSections', {
        apply() {
            const captions = getCaptions();
            if (!captions.length) {
                getTabs()?.remove();
                return;
            }

            // Sitecore replaced the sections, or this is the first run
            const shown = [...(getTabs()?.querySelectorAll('.scEditorTab') || [])].map(tab => tab.dataset.id);
            if (captions.some(c => !c.dataset.sctName) || shown.join() !== captions.map(c => c.id).join()) {
                build(captions);
            }

            for (const caption of captions) {
                const hasError = Boolean(getPanel(caption)?.querySelector('.scEditorFieldMarkerBarCellRed'));
                getTabs().querySelector(`[data-id="${CSS.escape(caption.id)}"]`)
                    .classList.toggle('sctTabError', hasError);
            }
        },
        remove() {
            getTabs()?.remove();
            for (const caption of getCaptions()) {
                delete caption.dataset.sctName;
                caption.style.removeProperty('display');
                const expanded = caption.classList.contains('scEditorSectionCaptionExpanded');
                getPanel(caption)?.style.setProperty('display', expanded ? 'table' : 'none');
            }
        }
    });
})();
