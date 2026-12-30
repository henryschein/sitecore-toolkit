// device-editor.js
// Improves Sitecore's Device Editor dialog: Top/Bottom buttons, the names of
// linked datasources, readable placeholders, and the selected rendering is kept
// in view. Runs in the top page only and reaches into the dialog's frame.
// Toggled from the popup menu.
(function () {
    'use strict';

    const TOP_ID = 'myTopButton';
    const BOTTOM_ID = 'myBottomButton';
    const REMOVE_DISABLED_ID = 'scTmRemoveDisabled';
    const ORIGINAL_NAME = 'data-sc-original-name';
    const ENHANCED = 'data-sc-enhanced';

    // label -> the nodes Sitecore had after the name, for restoring
    const originalNodes = new WeakMap();

    function findDeviceEditor(win = window.top, visited = new Set()) {
        if (visited.has(win)) {
            return null;
        }

        visited.add(win);

        try {
            if (
                win.location.href.includes('xmlcontrol=DeviceEditor') &&
                win.document.getElementById('MoveUp')
            ) {
                return win;
            }
        } catch (_) {}

        try {
            for (let i = 0; i < win.frames.length; i++) {
                try {
                    const found = findDeviceEditor(win.frames[i], visited);

                    if (found) {
                        return found;
                    }
                } catch (_) {}
            }
        } catch (_) {}

        return null;
    }

    /* =====================================================
     * DATASOURCE NAMES
     *
     * Loads the same page as Presentation > Preview, using
     * your existing Sitecore login (no API key), and reads
     * each component's datasource from it.
     *
     * Preview only knows the SAVED layout. It is slow, so it's
     * only loaded when asked, or once per page if "Get
     * datasources automatically" is on. It's then kept until you
     * click "Refresh datasources" or close the browser tab.
     * ===================================================== */

    const DEFAULT_SITE = 'HenryScheinUS';
    const DEFAULT_LANG = 'en-US';

    /*
     * page key -> {
     *   status    loading, ready or failed
     *   entries   what Preview returned
     *   lists     the rows with their entries, in every order the
     *             saved layout could have now. null: not matched yet
     *   usage     for the content tree
     *   finished  when it was loaded
     * }
     */
    const layouts = new Map();
    const STORE = 'sctDatasources';

    let autoLoad = false;

    function storeLayouts() {
        const kept = [...layouts]
            .filter(([, layout]) => layout.lists || layout.status === 'ready')
            .map(([key, { lists, entries, usage, finished }]) => [key, {
                status: 'ready',
                lists,
                entries: lists ? null : entries,
                usage,
                finished
            }]);

        try {
            sessionStorage.setItem(STORE, JSON.stringify(kept));
        } catch (_) {
            // Full or blocked: the names just load again after a refresh
        }
    }

    function restoreLayouts() {
        try {
            JSON.parse(sessionStorage.getItem(STORE) || '[]')
                .forEach(([key, layout]) => layouts.set(key, layout));
        } catch (_) {}
    }

    let session = null;

    // Switched on while a dialog was already open, so earlier
    // unsaved changes may have been missed.
    let startedLate = false;

    function hasOpenDialog(win = window.top) {
        try {
            for (let i = 0; i < win.frames.length; i++) {
                const frame = win.frames[i];

                try {
                    if (frame.location.href.includes('xmlcontrol=')) {
                        return true;
                    }
                } catch (_) {}

                if (hasOpenDialog(frame)) {
                    return true;
                }
            }
        } catch (_) {}

        return false;
    }

    function getPageContext(win) {
        const top = window.top.document;
        const params = new URLSearchParams(win.location.search);
        const guid = /\{?[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\}?/i;

        const id = (
            (top.getElementById('__CurrentItem')?.value || '').match(guid) ||
            (params.get('id') || '').match(guid) ||
            []
        )[0];

        if (!id) {
            return null;
        }

        return getPage(id, params.get('la'));
    }

    function getPage(id, language) {
        const top = window.top.document;
        const bare = id.replace(/[^0-9a-f]/gi, '').toUpperCase()
            .replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');

        /*
         * The site is the tree item directly above "Home".
         */
        let site = '';
        let foundHome = false;
        let node = top.getElementById(
            'Tree_Node_' + bare.replace(/-/g, '')
        );

        while (node && !site) {
            node = node.parentElement;

            const link = node && [...node.children].find(
                child => child.id?.startsWith('Tree_Node_')
            );

            if (link) {
                const text = link.textContent.trim();

                if (foundHome) {
                    site = text;
                } else if (text === 'Home') {
                    foundHome = true;
                }
            }
        }

        const la = language || '';
        const lang = /^[a-z]{2,3}(-[a-z0-9]+)*$/i.test(la)
            ? la
            : DEFAULT_LANG;

        site = site || DEFAULT_SITE;

        return {
            id: `{${bare}}`,
            site,
            lang,
            key: [bare, site, lang.toLowerCase()].join('|')
        };
    }

    const bareId = value =>
        String(value || '').replace(/[^0-9a-f]/gi, '').toLowerCase();

    function parseLayout(html) {
        const state = new DOMParser()
            .parseFromString(html, 'text/html')
            .getElementById('my-app-state');

        if (!state) {
            throw new Error('Preview returned no layout data');
        }

        let data;

        try {
            data = JSON.parse(state.textContent);
        } catch (_) {
            // Angular's own escaping for transferred state.
            const map = {
                '&a;': '&', '&q;': '"', '&s;': "'",
                '&l;': '<', '&g;': '>'
            };

            data = JSON.parse(
                state.textContent.replace(/&[aqslg];/g, m => map[m])
            );
        }

        const entries = [];

        (function walk(value, placeholder, parent) {
            if (!value || typeof value !== 'object') {
                return;
            }

            if (Array.isArray(value)) {
                value.forEach(item => walk(item, placeholder, parent));
                return;
            }

            if (value.componentName) {
                entries.push({
                    parent,
                    component: value.componentName,
                    dataSource: value.dataSource || '',
                    placeholder
                });
            }

            const owner = value.componentName
                ? bareId(value.uid)
                : parent;

            Object.keys(value).forEach(key => {
                if (key === 'placeholders') {
                    Object.entries(value[key] || {}).forEach(
                        ([name, items]) => walk(items, name, owner)
                    );
                } else if (key !== 'fields') {
                    walk(value[key], placeholder, owner);
                }
            });
        })(data, '', '');

        if (!entries.length) {
            throw new Error('No components found in Preview');
        }

        return entries;
    }

    function loadLayout(page) {
        const layout = layouts.get(page.key) ||
            { lists: null, usage: null, finished: 0 };

        if (layout.status === 'loading') {
            return layout.promise;
        }

        // Known names stay visible while they are refreshed.
        layouts.set(page.key, Object.assign(layout, {
            status: 'loading',
            step: 'Asking Sitecore to build the Preview page…',
            started: Date.now()
        }));

        const query = new URLSearchParams({
            sc_itemid: page.id,
            sc_mode: 'preview',
            sc_lang: page.lang,
            sc_site: page.site
        });

        // Never fails: look at the status afterwards
        layout.promise = (async () => {
            try {
                const response = await fetch(
                    '/?' + query,
                    { credentials: 'same-origin' }
                );

                if (!response.ok) {
                    throw new Error('Preview returned ' + response.status);
                }

                const html = await readWithProgress(
                    response,
                    megabytes => {
                        layout.step =
                            `Downloading page data… ${megabytes} MB`;
                    }
                );

                layout.step = 'Finding datasource names…';

                // Let the status line redraw before the heavy work.
                await wait(300);

                layout.entries = parseLayout(html);
                layout.lists = null;
                layout.status = 'ready';
                layout.finished = Date.now();

                // Until the Device Editor shows if any are disabled
                layout.usage = {
                    dataSources: layout.entries.map(entry => entry.dataSource),
                    isComplete: false
                };
                storeLayouts();
            } catch (error) {
                layout.status = 'failed';
                SitecoreToolkit.log(
                    'warn',
                    'enhanceDeviceEditor',
                    'Datasource names unavailable',
                    error
                );
            }
        })();

        return layout.promise;
    }

    // For author/unlinked-panel.js. Returns when they were loaded.
    SitecoreToolkit.loadDatasources = async (id, again) => {
        const page = getPage(
            id, document.getElementById('scLanguage')?.value
        );

        const known = layouts.get(page.key);

        if (again || known?.status !== 'ready' || !known.usage) {
            await loadLayout(page);
        }

        const layout = layouts.get(page.key);

        if (layout?.status !== 'ready') {
            throw new Error('Preview could not be loaded. Try again.');
        }

        markTree();

        return layout.finished;
    };

    async function readWithProgress(response, onProgress) {
        if (!response.body) {
            return response.text();
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        const parts = [];
        let bytes = 0;

        for (;;) {
            const { done, value } = await reader.read();

            if (done) {
                break;
            }

            bytes += value.length;
            parts.push(decoder.decode(value, { stream: true }));
            onProgress((bytes / 1048576).toFixed(1));
        }

        parts.push(decoder.decode());

        return parts.join('');
    }

    /*
     * Status line, bottom left of the Device Editor.
     */
    const STATUS_ID = 'scTmStatus';
    const DONE_MS = 4000;
    const REFRESH = 'Refresh datasources';

    // Progress of "Remove Disabled": { type, text, until }
    let notice = null;

    function getStatus() {
        if (notice && Date.now() < notice.until) {
            return notice;
        }

        const layout = layouts.get(session?.page?.key);

        if (!layout) {
            if (!session || session.broken) {
                return null;
            }

            return session.page
                ? { type: 'start', text: '', action: 'Get datasources' }
                : { type: 'error', text: "Couldn't tell which page this is" };
        }

        if (layout.status === 'loading') {
            return {
                type: 'loading',
                text: layout.step,
                detail:
                    Math.floor((Date.now() - layout.started) / 1000) +
                    's • ' +
                    (layout.lists
                        ? 'refreshing names, showing the last ones for now'
                        : 'usually 10–20s, you can keep working')
            };
        }

        if (layout.status === 'failed') {
            return {
                type: 'error',
                text: layout.lists
                    ? "Couldn't refresh the datasources"
                    : "Couldn't load datasource names",
                action: 'Retry'
            };
        }

        if (session.broken) {
            return {
                type: 'info',
                text: session.startedLate
                    ? 'Datasource names appear next time you open this'
                    : 'Unsaved changes: save, then refresh the datasources'
            };
        }

        if (session.outdated || session.slots?.some(slot => slot.unsure)) {
            return {
                type: 'info',
                text: session.outdated
                    ? 'The components changed since the names were loaded'
                    : 'Some datasources may have changed',
                action: REFRESH
            };
        }

        if (Date.now() - layout.finished < DONE_MS) {
            const count = (session.slots || []).filter(
                slot => slot.entry && getItemName(slot.entry.dataSource)
            ).length;

            return {
                type: 'done',
                text: count
                    ? `${count} datasource name${count === 1 ? '' : 's'} loaded`
                    : 'No datasource names found for these components'
            };
        }

        return {
            type: 'idle',
            text: '',
            detail: 'Names loaded ' + new Date(layout.finished)
                .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            action: REFRESH
        };
    }

    function updateStatus(d) {
        addStyles(d);

        let box = d.getElementById(STATUS_ID);
        const status = getStatus();

        if (!box) {
            if (!status) {
                return;
            }

            box = d.createElement('div');
            box.id = STATUS_ID;
            box.innerHTML =
                '<span class="scTmIcon"></span>' +
                '<span class="scTmText">' +
                '<span class="scTmStep" role="status"></span>' +
                '<span class="scTmDetail"></span>' +
                '</span>' +
                '<a href="#" class="scTmAction"></a>';

            box.querySelector('.scTmAction').addEventListener(
                'click',
                event => {
                    event.preventDefault();
                    event.stopPropagation();

                    if (session?.page) {
                        loadLayout(session.page);
                        updateStatus(d);
                    }
                }
            );

            d.body.appendChild(box);
        }

        box.hidden = !status;

        if (!status) {
            return;
        }

        // Only touch what changed, so the spinner never restarts.
        const set = (selector, text) => {
            const element = box.querySelector(selector);

            if (element.textContent !== text) {
                element.textContent = text;
            }
        };

        if (box.dataset.type !== status.type) {
            box.dataset.type = status.type;
        }

        set('.scTmStep', status.text);
        set('.scTmDetail', status.detail || '');
        set('.scTmIcon', { done: '✓', error: '!', info: 'i' }[status.type] || '');
        set('.scTmAction', status.action || '');
        box.querySelector('.scTmAction').hidden = !status.action;
    }

    function getItemName(dataSource) {
        const compact = bareId(dataSource);

        if (/^\{?[0-9a-f-]{32,36}\}?$/i.test(dataSource)) {
            // A bare ID: only nameable if it's loaded in the tree.
            return window.top.document
                .getElementById('Tree_Node_' + compact.toUpperCase())
                ?.textContent.trim() || '';
        }

        return dataSource
            .replace(/^local:/i, '')
            .split('/')
            .filter(Boolean)
            .pop() || '';
    }

    /*
     * Sitecore's rows don't carry the rendering's own ID, so
     * the list is recorded when the Device Editor opens (one
     * "slot" per row) and matched to Preview by order. Moves
     * and removes are applied to the slots so names follow.
     *
     * If the slots and the real list ever disagree, all names
     * are dropped: a generic name is better than a wrong one.
     *
     * The toolkit can't tell whether changes were saved or
     * canceled. So it keeps both lists, and next time uses the
     * one that has the same components in the same order.
     */
    const copyList = slots => slots.map(slot => ({ ...slot }));

    // Rows whose lists disagree about the datasource lose their name
    function pickSlots(lists, current) {
        const [first, ...others] = lists.filter(list =>
            list.length === current.length &&
            list.every((slot, i) =>
                slot.name === current[i].name &&
                slot.raw === current[i].raw
            )
        );

        return first?.map((slot, i) => {
            const rest = others.map(list => list[i])
                .filter(other => other !== slot);

            if (!rest.length) {
                return slot;
            }

            const agrees = rest.every(other =>
                slot.entry
                    ? slot.entry.dataSource === other.entry?.dataSource
                    : slot.disabled
            );

            return {
                ...slot,
                entry: agrees ? slot.entry : null,
                unsure: !agrees || [slot, ...rest].some(x => x.unsure)
            };
        });
    }

    function startSlots(current, layout) {
        // Reopened from the same Layout Details window
        if (session.saved && session.touched) {
            session.slots = pickSlots(
                [...session.history, session.saved], current
            ) || null;
            session.broken = !session.slots;
            return;
        }

        const known = layout?.lists && pickSlots(layout.lists, current);

        session.outdated = Boolean(layout?.lists && !known);
        session.slots = known
            ? known.map(slot => ({ ...slot, edited: false }))
            : current;
        session.saved = [...session.slots];
    }

    // All dialogs closed: remember what the layout could be now
    function endSession() {
        const key = session.page?.key;
        const layout = layouts.get(key);

        if (!layout) {
            return;
        }

        if (session.touched && (!layout.lists || layout.status === 'loading')) {
            // Preview may show the page from before or after the change
            layouts.delete(key);
        } else if (session.touched && (
            session.broken || session.outdated || !session.saved
        )) {
            layout.lists = [];
            layout.usage = null;
        } else if (session.touched) {
            const changed = [...session.history, session.slots]
                .filter(Boolean)
                .map(list => list.map(slot => ({
                    ...slot,
                    unsure: slot.unsure || slot.edited
                })));

            layout.lists = [copyList(session.saved), ...changed];

            if (layout.usage && changed.flat().some(slot => slot.unsure)) {
                layout.usage.isComplete = false;
            }
        } else if (layout.lists && session.saved && !session.outdated) {
            layout.lists = [copyList(session.saved)];
        }

        storeLayouts();
    }
    const SETTLE_MS = 3000;

    function assignEntries(slots, entries) {
        const groups = {};

        slots.forEach(slot => {
            slot.entry = null;
            slot.unsure = false;

            const place = getReadablePlaceholder(slot.raw);

            if (!slot.name || !place || place.disabled) {
                return;
            }

            const key = slot.name + '|' + slot.raw;

            (groups[key] = groups[key] || []).push(slot);
        });

        Object.values(groups).forEach(group => {
            const { name, raw } = group[0];
            const place = getReadablePlaceholder(raw).name;

            // The container's ID is part of the placeholder.
            const container = bareId(
                (raw.match(/\{[0-9a-f-]{36}\}/gi) || []).pop()
            );

            const matches = entries.filter(entry =>
                entry.component === name &&
                getReadablePlaceholder(entry.placeholder).name === place &&
                (!container || entry.parent === container)
            );

            if (matches.length === group.length) {
                group.forEach((slot, i) => {
                    slot.entry = matches[i];
                });
            }
        });
    }

    function getSlots(d, rows, names) {
        if (!session || session.broken) {
            return [];
        }

        const layout = layouts.get(session.page?.key);

        if (!session.slots) {
            startSlots(rows.map((row, index) => {
                const raw = getRawPlaceholder(row);

                return {
                    name: names[index],
                    raw,
                    disabled: Boolean(getReadablePlaceholder(raw).disabled),
                    entry: null,
                    edited: false,
                    unsure: false
                };
            }), layout);

            if (session.broken) {
                return [];
            }
        }

        // Just loaded: match it to the rows as they were saved
        if (layout?.status === 'ready' && !layout.lists) {
            assignEntries(session.saved, layout.entries);
            session.outdated = false;
            layout.lists = [copyList(session.saved)];

            // Preview leaves out disabled components, so what
            // those use is unknown.
            layout.usage = {
                dataSources: layout.entries.map(entry => entry.dataSource),
                isComplete: session.saved.every(slot => slot.entry)
            };
            storeLayouts();
        }

        const inSync =
            session.slots.length === rows.length &&
            session.slots.every((slot, i) => slot.name === names[i]) &&
            (
                session.expected === null ||
                session.expected === getSelectedRenderingIndex(d)
            );

        if (inSync) {
            session.expected = null;
            session.outOfSyncSince = 0;
            return session.slots;
        }

        // Sitecore may still be redrawing the list.
        session.outOfSyncSince = session.outOfSyncSince || Date.now();

        if (Date.now() - session.outOfSyncSince > SETTLE_MS) {
            session.broken = true;
            SitecoreToolkit.log(
                'info',
                'enhanceDeviceEditor',
                'List changed; datasource names ' +
                'will return after a refresh.'
            );
        }

        return [];
    }

    function watchChanges(d) {
        if (d.documentElement.hasAttribute('data-sc-watching')) {
            return;
        }

        d.documentElement.setAttribute('data-sc-watching', 'true');

        d.addEventListener('click', event => {
            const button = event.target.closest?.(
                'button, input[type="button"]'
            );

            // Top/Bottom work by clicking Move Up/Move Down.
            if (
                !button || !session ||
                [TOP_ID, BOTTOM_ID, REMOVE_DISABLED_ID].includes(button.id)
            ) {
                return;
            }

            const text = (button.textContent || button.value || '')
                .trim()
                .toLowerCase();

            if (text === 'ok' || text === 'cancel') {
                return;
            }

            session.touched = true;

            const slots = session.slots;

            if (!slots) {
                session.broken = true;
                return;
            }

            const index = session.expected ??
                getSelectedRenderingIndex(d);

            const step =
                button.id === 'MoveUp' ? -1 :
                button.id === 'MoveDown' ? 1 : 0;

            if (step) {
                const target = index + step;

                if (index >= 0 && target >= 0 && target < slots.length) {
                    [slots[index], slots[target]] =
                        [slots[target], slots[index]];
                    session.expected = target;
                }
            } else if (text === 'remove' && index >= 0) {
                slots.splice(index, 1);
                session.expected = null;
            } else if (slots[index]) {
                slots[index].edited = true;
            }
        }, true);

        d.addEventListener('dblclick', event => {
            const index = getRenderingRows(d).findIndex(
                row => row.contains(event.target)
            );

            if (session && index >= 0) {
                session.touched = true;

                if (session.slots?.[index]) {
                    session.slots[index].edited = true;
                }
            }
        }, true);
    }

    function updateSession(win) {
        if (!win) {
            if ((session || startedLate) && !hasOpenDialog()) {
                startedLate = false;

                if (session) {
                    endSession();
                }

                session = null;
            }

            return;
        }

        if (!session) {
            session = {
                page: getPageContext(win),
                touched: startedLate,
                startedLate,
                broken: startedLate,
                outdated: false,
                saved: null,
                history: []
            };

            const known = session.page && layouts.get(session.page.key);

            // At most the first time. After that, only when asked.
            if (
                autoLoad && session.page &&
                (!known || (known.status === 'failed' && !known.lists))
            ) {
                loadLayout(session.page);
            }
        }

        if (session.doc !== win.document) {
            // Device Editor (re)opened
            notice = null;

            if (session.slots) {
                session.history.push(session.slots);
            }

            Object.assign(session, {
                doc: win.document,
                slots: null,
                expected: null,
                outOfSyncSince: 0
            });
        }

        watchChanges(win.document);
    }

    const wait = ms =>
        new Promise(resolve => setTimeout(resolve, ms));

    function getRenderingRows(d) {
        const renderings = d.getElementById('Renderings');

        if (!renderings) {
            return [];
        }

        return [
            ...renderings.querySelectorAll(':scope > div > div[id^="R"]')
        ];
    }

    function getSelectedRenderingIndex(d) {
        const rows = getRenderingRows(d);

        for (let i = 0; i < rows.length; i++) {
            if (
                getComputedStyle(rows[i]).backgroundColor ===
                'rgb(208, 235, 246)'
            ) {
                return i;
            }
        }

        return -1;
    }

    function addStyles(d) {
        if (d.getElementById('scDeviceEditorStyles')) {
            return;
        }

        const style = d.createElement('style');
        style.id = 'scDeviceEditorStyles';

        style.textContent = `
            #Renderings .scTmInfo {
                display: block;
                margin-top: 2px;
                font-size: 11px;
                line-height: 15px;
            }

            #Renderings .scTmPlaceholder {
                color: #777;
            }

            #Renderings .scTmPosition {
                color: #999;
            }

            #Renderings .scTmDisabled {
                color: #a94442;
                font-weight: 600;
            }

            #Renderings .scTmComponentName {
                font-weight: 600;
            }

            #Renderings .scTmEmpty {
                display: inline-block;
                margin-left: 6px;
                padding: 0 7px;
                border-radius: 8px;
                font-size: 10px;
                font-weight: 600;
                line-height: 15px;
                color: #7a4b00;
                background: #ffe2ad;
            }

            #Renderings .scTmDisabledRow {
                opacity: 0.6;
            }

            #scTmStatus {
                position: fixed;
                left: 15px;
                bottom: 0;
                height: 55px;
                max-width: calc(100% - 230px);
                display: flex;
                align-items: center;
                gap: 10px;
                z-index: 10;
                font-size: 12px;
                line-height: 16px;
                color: #474747;
            }

            #scTmStatus[hidden],
            #scTmStatus [hidden] {
                display: none;
            }

            #scTmStatus .scTmStep,
            #scTmStatus .scTmDetail {
                display: block;
            }

            #scTmStatus .scTmStep {
                font-weight: 600;
            }

            #scTmStatus .scTmDetail {
                font-size: 11px;
                color: #707070;
            }

            #scTmStatus[data-type="start"] .scTmAction {
                padding: 7px 14px;
                border: 1px solid #2694c0;
                border-radius: 4px;
                font-weight: 600;
                text-decoration: none;
                background: #fff;
            }

            #scTmStatus[data-type="start"] .scTmAction:hover {
                color: #fff;
                background: #2694c0;
            }

            #scTmStatus[data-type="start"] .scTmIcon,
            #scTmStatus[data-type="idle"] .scTmIcon {
                display: none;
            }

            #scTmStatus .scTmAction {
                color: #2694c0;
                text-decoration: underline;
            }

            #scTmStatus .scTmIcon {
                box-sizing: border-box;
                flex: none;
                width: 18px;
                height: 18px;
                border-radius: 50%;
                font-weight: 700;
                line-height: 18px;
                text-align: center;
                color: #fff;
                background: #707070;
            }

            #scTmStatus[data-type="done"] .scTmIcon {
                background: #3c763d;
            }

            #scTmStatus[data-type="error"] .scTmIcon {
                background: #a94442;
            }

            #scTmStatus[data-type="loading"] .scTmIcon {
                background: none;
                border: 2px solid #c9dfe8;
                border-top-color: #2694c0;
                animation: scTmSpin 0.8s linear infinite;
            }

            @keyframes scTmSpin {
                to { transform: rotate(360deg); }
            }
        `;

        d.head.appendChild(style);
    }

    function getComponentName(row) {
        const label = row.querySelector('td[width="100%"] > div');
        const bold = label?.querySelector('b');

        if (!bold) {
            return '';
        }

        /*
         * Save the ORIGINAL name once.
         *
         * This prevents:
         * RichTextEditor
         * RichTextEditor #1
         * RichTextEditor #1 #1
         */
        if (!bold.hasAttribute(ORIGINAL_NAME)) {
            bold.setAttribute(
                ORIGINAL_NAME,
                bold.textContent.trim()
            );
        }

        return bold.getAttribute(ORIGINAL_NAME) || '';
    }

    function getRawPlaceholder(row) {
        const label =
            row.querySelector('td[width="100%"] > div');

        if (!label) {
            return '';
        }

        /*
         * Read the original Sitecore text BEFORE
         * we replace it.
         */
        if (!label.hasAttribute('data-sc-original-placeholder')) {

            const br = label.querySelector('br');

            let placeholder = '';

            if (br) {
                let node = br.nextSibling;

                while (node) {
                    if (node.nodeType === Node.TEXT_NODE) {
                        placeholder += node.textContent;
                    }

                    node = node.nextSibling;
                }
            }

            label.setAttribute(
                'data-sc-original-placeholder',
                placeholder.trim()
            );
        }

        return label.getAttribute(
            'data-sc-original-placeholder'
        ) || '';
    }

    function getReadablePlaceholder(value) {
        if (!value) {
            return '';
        }

        let result = value;

        /*
         * Detect disabled before removing suffix.
         */
        const disabled =
            /-disable$/i.test(result);

        /*
         * /jss-main/maincontent-{GUID}-0
         *
         * becomes:
         *
         * maincontent
         */
        result = result
            .replace(/^\/+/, '')
            .split('/')
            .pop()
            .replace(
                /-\{[0-9a-f-]{36}\}/i,
                ''
            )
            .replace(
                /-disable$/i,
                ''
            )
            .replace(
                /-\d+$/i,
                ''
            );

        return {
            name: result,
            disabled
        };
    }

    function enhanceRenderingList(d) {
        const rows = getRenderingRows(d);

        if (!rows.length) {
            return;
        }

        addStyles(d);

        /*
         * Get ORIGINAL component names first.
         */
        const names = rows.map(row =>
            getComponentName(row)
        );

        /*
         * Count original component names.
         */
        const totals = {};

        names.forEach(name => {
            if (name) {
                totals[name] =
                    (totals[name] || 0) + 1;
            }
        });

        const seen = {};

        const layout = layouts.get(session?.page?.key);

        const slots = getSlots(d, rows, names);

        rows.forEach((row, index) => {
            const label =
                row.querySelector(
                    'td[width="100%"] > div'
                );

            const bold =
                label?.querySelector('b');

            if (!label || !bold) {
                return;
            }

            const originalName =
                getComponentName(row);

            seen[originalName] =
                (seen[originalName] || 0) + 1;

            const entry = slots[index]?.entry;

            const itemName = entry
                ? getItemName(entry.dataSource)
                : '';

            /*
             * Prefer the linked item's name. Otherwise use the
             * ORIGINAL component name.
             */
            const displayName =
                itemName ? itemName : totals[originalName] > 1
                    ? `${originalName} #${seen[originalName]}`
                    : originalName;

            /*
             * Save original placeholder BEFORE modifying DOM.
             */
            const rawPlaceholder =
                getRawPlaceholder(row);

            const placeholder =
                getReadablePlaceholder(
                    rawPlaceholder
                );

            /*
             * Only rebuild the label once.
             */
            if (!label.hasAttribute(ENHANCED)) {

                /*
                 * Remove everything after the <b>.
                 */
                const removed = [];

                while (bold.nextSibling) {
                    removed.push(bold.nextSibling);
                    bold.nextSibling.remove();
                }

                originalNodes.set(label, removed);

                /*
                 * Component name.
                 */
                bold.classList.add(
                    'scTmComponentName'
                );

                bold.textContent =
                    displayName;

                /*
                 * Second line.
                 */
                const br =
                    d.createElement('br');

                const info =
                    d.createElement('span');

                info.className =
                    'scTmInfo';

                label.appendChild(br);
                label.appendChild(info);

                label.setAttribute(
                    ENHANCED,
                    'true'
                );
            } else {

                /*
                 * Don't blindly append another #number.
                 */
                bold.textContent =
                    displayName;
            }

            const info =
                label.querySelector(
                    '.scTmInfo'
                );

            if (!info) {
                return;
            }

            /*
             * "Empty" pill: Preview has this component and it
             * has no datasource. Unknown is not the same as empty.
             */
            const isEmpty = Boolean(entry) && !entry.dataSource.trim();
            let pill = label.querySelector('.scTmEmpty');

            if (isEmpty && !pill) {
                pill = d.createElement('span');
                pill.className = 'scTmEmpty';
                pill.textContent = 'Empty';
                pill.title = 'No datasource linked';
                bold.after(pill);
            } else if (!isEmpty) {
                pill?.remove();
            }

            /*
             * Build second line.
             */
            info.innerHTML = '';

            label.title = itemName ? entry.dataSource : '';

            const notes = [];

            if (itemName) {
                notes.push(originalName);

                if (slots[index].edited || slots[index].unsure) {
                    notes.push('last saved name');
                }
            } else if (isEmpty && (slots[index].edited || slots[index].unsure)) {
                notes.push('empty when last saved');
            } else if (
                layout?.status === 'loading' &&
                !layout.lists &&
                !session.broken
            ) {
                notes.push('loading name…');
            }

            if (notes.length) {
                const note = d.createElement('span');

                note.className = 'scTmPlaceholder';
                note.textContent = notes.join(' • ') + ' • ';

                info.appendChild(note);
            }

            if (placeholder.disabled) {

                const disabled =
                    d.createElement('span');

                disabled.className =
                    'scTmDisabled';

                disabled.textContent =
                    'DISABLED';

                const position =
                    d.createElement('span');

                position.className =
                    'scTmPosition';

                position.textContent =
                    ` • Position ${index + 1}`;

                info.appendChild(disabled);
                info.appendChild(position);

                row.classList.add(
                    'scTmDisabledRow'
                );

            } else {

                const placeholderName =
                    d.createElement('span');

                placeholderName.className =
                    'scTmPlaceholder';

                placeholderName.textContent =
                    placeholder.name ||
                    'main content';

                const position =
                    d.createElement('span');

                position.className =
                    'scTmPosition';

                position.textContent =
                    ` • Position ${index + 1}`;

                info.appendChild(
                    placeholderName
                );

                info.appendChild(position);

                row.classList.remove(
                    'scTmDisabledRow'
                );
            }
        });
    }

    /*
     * Keep the highlighted rendering visible.
     *
     * Sitecore rebuilds the list (and jumps to the top)
     * after a remove or move. When that happens, the
     * selected row is a NEW element, so we scroll to it.
     *
     * If the selected row is the same element as last
     * time, we do nothing, so manual scrolling isn't
     * fought.
     */
    let lastSelectedRow = null;

    function keepSelectedVisible(d) {
        const rows = getRenderingRows(d);
        const index = getSelectedRenderingIndex(d);

        if (index < 0) {
            lastSelectedRow = null;
            return;
        }

        const row = rows[index];

        if (row === lastSelectedRow) {
            return;
        }

        lastSelectedRow = row;

        /*
         * 'nearest' does nothing if the row is
         * already on screen.
         */
        row.scrollIntoView({ block: 'nearest' });
    }

    function makeButton(d, id, text) {
        const button =
            d.createElement('button');

        button.id = id;
        button.type = 'button';
        button.className = 'scButton';
        button.textContent = text;
        button.style.marginBottom = '6px';

        return button;
    }

    function installButtons(deviceEditorWindow) {

        const d =
            deviceEditorWindow.document;

        const up =
            d.getElementById('MoveUp');

        const down =
            d.getElementById('MoveDown');

        if (!up || !down) {
            return;
        }

        const container =
            up.parentElement;

        if (!container) {
            return;
        }

        /*
         * TOP
         */
        if (!d.getElementById(TOP_ID)) {

            const top =
                makeButton(
                    d,
                    TOP_ID,
                    'Top'
                );

            top.addEventListener(
                'click',
                async event => {

                    event.preventDefault();
                    event.stopPropagation();

                    const currentIndex =
                        getSelectedRenderingIndex(d);

                    if (currentIndex < 0) {
                        return;
                    }

                    const movesNeeded =
                        currentIndex;

                    if (!movesNeeded) {
                        return;
                    }

                    top.disabled = true;

                    try {

                        for (
                            let i = 0;
                            i < movesNeeded;
                            i++
                        ) {

                            const button =
                                d.getElementById(
                                    'MoveUp'
                                );

                            if (
                                !button ||
                                button.disabled
                            ) {
                                break;
                            }

                            button.click();

                            await wait(2);
                        }

                    } finally {

                        top.disabled = false;

                    }
                }
            );

            container.insertBefore(
                top,
                up
            );
        }

        /*
         * BOTTOM
         */
        if (!d.getElementById(BOTTOM_ID)) {

            const bottom =
                makeButton(
                    d,
                    BOTTOM_ID,
                    'Bottom'
                );

            bottom.addEventListener(
                'click',
                async event => {

                    event.preventDefault();
                    event.stopPropagation();

                    const rows =
                        getRenderingRows(d);

                    const currentIndex =
                        getSelectedRenderingIndex(d);

                    if (currentIndex < 0) {
                        return;
                    }

                    const movesNeeded =
                        rows.length -
                        1 -
                        currentIndex;

                    if (movesNeeded <= 0) {
                        return;
                    }

                    bottom.disabled = true;

                    try {

                        for (
                            let i = 0;
                            i < movesNeeded;
                            i++
                        ) {

                            const button =
                                d.getElementById(
                                    'MoveDown'
                                );

                            if (
                                !button ||
                                button.disabled
                            ) {
                                break;
                            }

                            button.click();

                            await wait(2);
                        }

                    } finally {

                        bottom.disabled = false;

                    }
                }
            );

            down.after(bottom);
        }
    }

    /*
     * REMOVE DISABLED
     *
     * Selects each disabled component and clicks Sitecore's own
     * Remove button, checking the list after every step. Nothing
     * is saved until you click OK in the Device Editor.
     */
    const STEP_MS = 15000;

    const readRows = d => getRenderingRows(d).map(row => {
        const raw = getRawPlaceholder(row);

        return {
            row,
            text: getComponentName(row) + '|' + raw,
            disabled: Boolean(getReadablePlaceholder(raw).disabled)
        };
    });

    // "Remove" is also a button in the hidden Placeholder Settings tab
    const findRemoveButton = d =>
        [...d.querySelectorAll('button, input[type="button"]')].find(
            button => button.getClientRects().length &&
                /^remove$/i.test((button.textContent || button.value).trim())
        );

    async function until(check) {
        const end = Date.now() + STEP_MS;

        while (!check()) {
            if (Date.now() > end) {
                throw new Error('Sitecore took too long to answer');
            }

            // Slow answers aren't a sign of an unexpected change
            if (session) {
                session.outOfSyncSince = 0;
            }

            await wait(30);
        }
    }

    async function removeLastDisabled(d) {
        const before = readRows(d);
        const index = before.map(item => item.disabled).lastIndexOf(true);
        const { row } = before[index];

        if (getSelectedRenderingIndex(d) !== index) {
            (row.matches('[onclick]') ? row : row.querySelector('[onclick]') || row).click();
            await until(() => getSelectedRenderingIndex(d) === index);
        }

        const selected = readRows(d);

        if (selected.map(item => item.text).join() !== before.map(item => item.text).join()) {
            throw new Error('The list changed');
        }

        const button = findRemoveButton(d);

        if (!button || button.disabled) {
            throw new Error('Remove is not available');
        }

        button.click();

        const expected = before.filter((_, i) => i !== index)
            .map(item => item.text).join();

        await until(() => {
            const now = readRows(d);

            return now.length === before.length - 1 &&
                now.map(item => item.text).join() === expected;
        });
    }

    async function removeDisabled(d) {
        const names = readRows(d).filter(item => item.disabled)
            .map(item => item.text.split('|')[0]);
        const total = names.length;

        if (!total) {
            return;
        }

        const summary = [...new Set(names)].map(name => {
            const count = names.filter(other => other === name).length;

            return '• ' + name + (count > 1 ? ` (${count})` : '');
        });

        if (!d.defaultView.confirm(
            `Remove ${total} disabled component${total === 1 ? '' : 's'}?\n\n` +
            summary.join('\n') +
            '\n\nTheir content items are not deleted. Nothing is saved ' +
            'until you click OK in this window. To undo, click Cancel.'
        )) {
            return;
        }

        // Clicks on other rows would change what gets removed
        const shield = d.createElement('div');
        shield.style.cssText = 'position:fixed;inset:0;z-index:9;cursor:wait';
        d.body.appendChild(shield);

        let done = 0;

        try {
            for (; done < total; done++) {
                notice = {
                    type: 'loading',
                    text: `Removing ${done + 1} of ${total}…`,
                    until: Infinity
                };
                updateStatus(d);
                await removeLastDisabled(d);
            }

            notice = {
                type: 'done',
                text: `${total} removed. Click OK to keep the change`,
                until: Date.now() + 8000
            };
        } catch (error) {
            notice = {
                type: 'error',
                text: `Stopped after removing ${done} of ${total}`,
                until: Date.now() + 8000
            };
            SitecoreToolkit.log(
                'error',
                'enhanceDeviceEditor',
                `Remove Disabled stopped after ${done} of ${total}`,
                error
            );
        } finally {
            shield.remove();
        }
    }

    function updateRemoveDisabled(d) {
        const bottom = d.getElementById(BOTTOM_ID);
        let button = d.getElementById(REMOVE_DISABLED_ID);

        if (!button && bottom) {
            button = makeButton(d, REMOVE_DISABLED_ID, 'Remove Disabled');
            button.title = 'Removes every disabled component from the list';
            button.addEventListener('click', async event => {
                event.preventDefault();
                event.stopPropagation();
                button.disabled = true;

                try {
                    await removeDisabled(d);
                } finally {
                    button.disabled = false;
                }
            });
            bottom.after(button);
        }

        const display = readRows(d).some(item => item.disabled) ? '' : 'none';

        if (button && button.style.display !== display) {
            button.style.display = display;
        }
    }

    // "Not linked" pills in the content tree
    function markTree() {
        const pages = {};

        // The same page in several languages counts as one
        layouts.forEach(({ usage }, key) => {
            if (!usage) {
                return;
            }

            const [id] = key.split('|');
            const page = pages[id] = pages[id] ||
                { id, dataSources: [], isComplete: true };

            page.dataSources.push(...usage.dataSources);
            page.isComplete = page.isComplete && usage.isComplete;
        });

        SitecoreToolkit.markUnlinkedItems(Object.values(pages));
    }

    function enhance() {

        const deviceEditor =
            findDeviceEditor();

        updateSession(deviceEditor);
        markTree();

        if (!deviceEditor) {
            return;
        }

        installButtons(
            deviceEditor
        );
        updateRemoveDisabled(
            deviceEditor.document
        );

        enhanceRenderingList(
            deviceEditor.document
        );

        updateStatus(
            deviceEditor.document
        );

        keepSelectedVisible(
            deviceEditor.document
        );
    }

    /*
     * Put the dialog back the way Sitecore made it.
     */
    function restore(d) {
        [TOP_ID, BOTTOM_ID, REMOVE_DISABLED_ID, STATUS_ID, 'scDeviceEditorStyles'].forEach(
            id => d.getElementById(id)?.remove()
        );

        getRenderingRows(d).forEach(row => {
            const label = row.querySelector(`[${ENHANCED}]`);
            const bold = label?.querySelector('b');

            if (!bold) {
                return;
            }

            while (bold.nextSibling) {
                bold.nextSibling.remove();
            }

            bold.textContent = bold.getAttribute(ORIGINAL_NAME);
            bold.classList.remove('scTmComponentName');
            bold.removeAttribute(ORIGINAL_NAME);
            label.append(...(originalNodes.get(label) || []));
            label.removeAttribute(ENHANCED);
            label.removeAttribute('data-sc-original-placeholder');
            label.removeAttribute('title');
            row.classList.remove('scTmDisabledRow');
        });
    }

    /*
     * Check periodically because Sitecore
     * creates the Device Editor dynamically.
     *
     * 250ms so the jump back to the selected
     * row feels near-instant.
     *
     * No MutationObserver, intentionally.
     */
    let timer = null;
    let wasDisabled = false;

    restoreLayouts();

    SitecoreToolkit.watchFeature('autoLoadDatasources', value => {
        autoLoad = value;
    });

    SitecoreToolkit.watchFeature('enhanceDeviceEditor', enabled => {
        if (enabled && !timer) {
            startedLate = wasDisabled && hasOpenDialog();
            timer = setInterval(enhance, 250);
            enhance();
        } else if (!enabled) {
            wasDisabled = true;
            clearInterval(timer);
            timer = null;
            session = null;
            lastSelectedRow = null;
            layouts.clear();
            storeLayouts();
            markTree();

            const deviceEditor = findDeviceEditor();

            if (deviceEditor) {
                restore(deviceEditor.document);
            }
        }
    });
})();
