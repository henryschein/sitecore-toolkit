// unlinked-panel.js
// Adds "Find unlinked items" to the menu you get by right-clicking a page, or
// its Data folder, in the content tree. Loads the page's datasources, which
// makes ../unlinked-items.js show its pills, and can delete unlinked items.
(() => {
    const { editorFeature, isContentEditor, isConnected, callPage, el, log } = SitecoreToolkit;
    if (window !== window.top) return;

    const PANEL = 'sctUnlinkedPanel';
    const MENU_ITEM = 'data-sct-menu';
    const getPanel = () => document.getElementById(PANEL);
    const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const nameOf = link => link.textContent.trim();
    const parentOf = link => link.parentElement.parentElement?.closest('.scContentTreeNode')
        ?.querySelector(':scope > [id^="Tree_Node_"]');

    /* ---------- Panel ---------- */

    function button(text, onClick, className = '') {
        const element = el('button', { type: 'button', className }, text);
        element.addEventListener('click', onClick);
        return element;
    }
    const closeButton = (text = 'Close') => button(text, () => getPanel()?.remove());

    function show(title, content = [], buttons = [closeButton()], busy = false) {
        getPanel()?.remove();
        const panel = el('div', { id: PANEL },
            el('h4', {}, ...(busy ? [el('i')] : []), title), ...content,
            el('div', { className: 'sctButtons' }, ...buttons));
        panel.setAttribute('role', 'status');
        document.body.append(panel);
        return panel;
    }

    /* ---------- Find ---------- */

    let busy = false;

    async function find(page, again = false) {
        if (busy) return;
        busy = true;
        show(`Checking ${nameOf(page)}…`, [el('p', {}, 'Usually 10–20s. You can keep working.')], [], true);
        try {
            const loaded = await SitecoreToolkit.loadDatasources(page.id.replace('Tree_Node_', ''), again);
            showResult(page.id, loaded);
        } catch (error) {
            show("Couldn't load the datasources", [el('p', {}, error.message)]);
        } finally {
            busy = false;
        }
    }

    function showResult(pageLinkId, loaded) {
        const page = document.getElementById(pageLinkId);
        const items = page && SitecoreToolkit.getUnlinkedItems(pageLinkId.replace('Tree_Node_', ''));
        const time = new Date(loaded).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        const about = el('p', {}, `In the Data folder of ${page ? nameOf(page) : 'this page'}, checked at ${time}.`);
        const loadAgain = button('Load again', () => find(page, true));
        if (!items) {
            show('Datasources loaded', [el('p', {}, "Open the page's Data folder in the tree to see which items aren't linked.")],
                [button('Check again', () => showResult(pageLinkId, loaded)), closeButton()]);
        } else if (!items.length) {
            show('Every item is linked', [about], [loadAgain, closeButton()]);
        } else {
            show(`${count(items.length, 'item')} not linked`,
                [about],
                [button('Choose items to delete…', () => choose(items)), loadAgain, closeButton()]);
        }
    }

    /* ---------- Delete ---------- */

    function choose(items) {
        const boxes = items.map(({ link, isUnsure, hasChildren }) => {
            const box = el('input', { type: 'checkbox', checked: !isUnsure });
            box.sctItem = { id: link.id, name: nameOf(link) };
            const notes = [hasChildren && 'and everything inside it', isUnsure && 'not certain'].filter(Boolean);
            return el('label', {}, box, nameOf(link), el('small', {}, notes.length ? ` (${notes.join(', ')})` : ''));
        });
        const inputs = boxes.map(label => label.firstElementChild);
        const all = el('input', { type: 'checkbox' });
        const remove = button('', () => deleteItems(inputs.filter(box => box.checked).map(box => box.sctItem)), 'sctDanger');
        const update = () => {
            const chosen = inputs.filter(box => box.checked).length;
            all.checked = chosen === inputs.length;
            remove.disabled = !chosen;
            remove.textContent = `Delete ${count(chosen, 'item')}`;
        };
        all.addEventListener('change', () => {
            inputs.forEach(box => { box.checked = all.checked; });
            update();
        });
        const list = el('div', { className: 'sctList' }, el('label', {}, all, el('b', {}, 'Select all')), ...boxes);
        list.addEventListener('change', update);
        update();
        const warning = items.some(item => item.isUnsure)
            ? [el('p', {}, '“Not certain” items could be used by a disabled component on this page.')] : [];
        show('Delete unlinked items', [
            ...warning,
            el('p', {}, 'Other pages or languages could also use these. Sitecore asks you to confirm each one.'),
            list
        ], [remove, closeButton('Cancel')]);
    }

    // Uses Sitecore's own Delete, one at a time, so its confirmation, link
    // check and Recycle Bin all apply. An item is done when it leaves the tree.
    async function deleteItems(items) {
        const inTree = item => document.getElementById(item.id);
        let deleted = 0;
        let stopped = '';

        for (const [i, item] of items.entries()) {
            // Sitecore may still be redrawing the tree
            for (let tries = 0; tries < 15 && !inTree(item); tries++) await wait(200);
            if (!inTree(item)) {
                stopped = `Stopped: ${item.name} is no longer in the tree.`;
                break;
            }
            let answer = '';
            show(`Deleting ${i + 1} of ${items.length}: ${item.name}`,
                [el('p', {}, 'Answer Sitecore’s question to continue. If you chose Cancel there, click Skip.')],
                [button('Skip', () => { answer = 'skip'; }), button('Stop', () => { answer = 'stop'; })], true);
            const id = item.id.replace('Tree_Node_', '').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '{$1-$2-$3-$4-$5}');
            callPage('deleteItem', { id });
            while (!answer && inTree(item)) await wait(200);
            if (answer === 'stop') {
                stopped = 'Stopped.';
                break;
            }
            if (!answer) deleted++;
            await wait(500);
        }
        log('info', 'unlinkedItems', `Deleted ${deleted} of ${items.length} chosen items`);
        show(`${count(deleted, 'item')} deleted`, [
            ...(stopped ? [el('p', {}, stopped)] : []),
            ...(deleted ? [el('p', {}, "You can restore them from Sitecore's Recycle Bin.")] : [])
        ]);
    }

    /* ---------- Right-click menu ---------- */

    // The page a tree item belongs to: itself, or the parent of a Data folder
    function getPage(link) {
        if (nameOf(link).toLowerCase() === 'data') return parentOf(link);
        return SitecoreToolkit.getUnlinkedItems(link.id.replace('Tree_Node_', '')) ? link : null;
    }

    // Sitecore's own "Refresh" entry: { row, caption }. The menu has no reliable
    // ids, so it's found by its text: the row is the largest element that says
    // only "Refresh", next to rows with the other entries.
    function findRefresh() {
        const captions = [...document.querySelectorAll('td, div, span, a')].filter(element =>
            !element.firstElementChild && element.textContent.trim() === 'Refresh' && element.getClientRects().length);
        for (const caption of captions) {
            let row = caption;
            while (row.parentElement && row.parentElement.textContent.trim() === 'Refresh') row = row.parentElement;
            if (/Rename/.test(row.parentElement?.textContent) && /Duplicate/.test(row.parentElement.textContent)) {
                return { row, caption };
            }
        }
        return null;
    }

    function addMenuItem({ row, caption }, page) {
        const path = [];
        for (let node = caption; node !== row; node = node.parentElement) {
            path.unshift([...node.parentElement.children].indexOf(node));
        }
        const item = row.cloneNode(true);
        for (const element of [item, ...item.querySelectorAll('*')]) {
            [...element.attributes].filter(a => a.name === 'id' || a.name.startsWith('on'))
                .forEach(a => element.removeAttribute(a.name));
        }
        path.reduce((node, index) => node.children[index], item).textContent = 'Find unlinked items';
        item.querySelectorAll('img').forEach(img => {
            img.removeAttribute('srcset');
            img.src = chrome.runtime.getURL('images/unlinked.svg');
        });
        item.setAttribute(MENU_ITEM, '');

        const popup = (() => {
            let node = row.parentElement;
            while (node !== document.body && !/absolute|fixed/.test(getComputedStyle(node).position)) node = node.parentElement;
            return node === document.body ? null : node;
        })();
        // Sitecore's menu reacts to presses anywhere in it
        ['mousedown', 'mouseup'].forEach(type => item.addEventListener(type, event => event.stopPropagation()));
        item.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            callPage('closeMenus');
            if (popup?.isConnected) popup.style.display = 'none';
            find(page);
        });
        row.after(item);

        // Make room, and stay on the screen
        if (popup) {
            for (let node = item.parentElement; node !== popup.parentElement; node = node.parentElement) {
                if (node.style.height) node.style.height = 'auto';
            }
            const { top, bottom } = popup.getBoundingClientRect();
            const over = Math.min(bottom - innerHeight, top);
            if (over > 0) popup.style.top = `${popup.offsetTop - over}px`;
        }
    }

    let request = 0;

    async function onContextMenu(event) {
        const link = event.target.closest?.('[id^="Tree_Node_"]');
        const mine = ++request;
        if (!link || !isConnected()) return;
        const page = getPage(link);
        if (!page) return;

        // The menu comes from the server
        for (let tries = 0; tries < 50; tries++) {
            await wait(100);
            if (mine !== request) return;
            const refresh = findRefresh();
            if (!refresh) continue;
            if (!refresh.row.parentElement.querySelector(`[${MENU_ITEM}]`)) addMenuItem(refresh, page);
            return;
        }
        log('warn', 'unlinkedItems', "Couldn't find Sitecore's right-click menu");
    }

    editorFeature('enhanceDeviceEditor', {
        apply() {
            if (isContentEditor()) document.addEventListener('contextmenu', onContextMenu, true);
        },
        remove() {
            document.removeEventListener('contextmenu', onContextMenu, true);
            getPanel()?.remove();
        }
    });
})();
