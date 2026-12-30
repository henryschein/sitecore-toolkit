// tabs.js
// Edits the list of hidden tabs (see shared/tabs.js). Changes are saved right away.
(() => {
    const { toId, merge, watch, save } = SitecoreToolkitTabs;
    const byId = id => document.getElementById(id);
    const list = byId('tab-list');
    const input = byId('tab-name');
    let settings = merge();
    let saving = 0;

    function say(text, isError = false) {
        byId('tab-message').textContent = text;
        byId('tab-message').classList.toggle('error', isError);
    }

    async function update(changes, text) {
        const before = settings;
        settings = { ...settings, ...changes };
        render();
        saving++;
        try {
            await save(settings);
            say(text);
        } catch (error) {
            settings = before;
            render();
            say(`Couldn't save: ${error.message}`, true);
        } finally {
            saving--;
        }
    }

    function setHidden(id, hide) {
        const tab = settings.tabs.find(t => t.id === id);
        update({ tabs: settings.tabs.map(t => (t.id === id ? { ...t, hide } : t)) },
            `${tab.name} is ${hide ? 'hidden' : 'always shown'}`);
    }

    function buildRow(tab) {
        const row = byId('tab-row').content.cloneNode(true).firstElementChild;
        row.dataset.id = tab.id;
        row.querySelector('.tab-title').textContent = tab.name;
        const toggle = row.querySelector('.switch');
        toggle.setAttribute('aria-label', `Hide ${tab.name}`);
        toggle.addEventListener('change', () => setHidden(tab.id, toggle.checked));
        const remove = row.querySelector('.remove');
        remove.hidden = !tab.custom;
        remove.setAttribute('aria-label', `Remove ${tab.name}`);
        remove.addEventListener('click', () => {
            update({ tabs: settings.tabs.filter(t => t.id !== tab.id) }, `${tab.name} removed from the list`);
            input.focus();
        });
        return row;
    }

    // Keeps existing rows, so a switch doesn't lose focus when it is used
    function render() {
        const tabs = [...settings.tabs].sort((a, b) => a.name.localeCompare(b.name));
        const rows = new Map([...list.children].map(row => [row.dataset.id, row]));
        if (tabs.map(t => t.id).join() !== [...rows.keys()].join()) {
            list.replaceChildren(...tabs.map(tab => rows.get(tab.id) || buildRow(tab)));
        }
        tabs.forEach((tab, i) => {
            list.children[i].querySelector('.switch').checked = tab.hide;
        });
        byId('tab-count').textContent = `${tabs.filter(t => t.hide).length} of ${tabs.length} hidden`;
        byId('sku-listing').checked = settings.skuListing;
    }

    byId('tab-form').addEventListener('submit', event => {
        event.preventDefault();
        const name = input.value.trim().replace(/\s+/g, ' ');
        const id = toId(name);
        if (!id) return say('Enter the name of a tab.', true);
        input.value = '';
        const existing = settings.tabs.find(tab => tab.id === id);
        if (existing?.hide) return say(`${existing.name} is already hidden`);
        if (existing) return setHidden(id, true);
        update({ tabs: [...settings.tabs, { id, name, hide: true, custom: true }] }, `${name} is hidden`);
    });

    byId('sku-listing').addEventListener('change', event => {
        update({ skuListing: event.target.checked }, 'Saved');
    });

    byId('tab-reset').addEventListener('click', () => {
        if (confirm('Go back to the original list? Tabs you added are removed.')) {
            update(merge(), 'Original list restored');
        }
    });

    // Suggests tabs seen in Sitecore that aren't on the list yet
    input.addEventListener('focus', async () => {
        const { knownTabs = {} } = await chrome.storage.local.get('knownTabs');
        const names = Object.entries(knownTabs)
            .filter(([id]) => !settings.tabs.some(tab => tab.id === id && tab.hide))
            .map(([, name]) => name).sort((a, b) => a.localeCompare(b));
        byId('known-tabs').replaceChildren(...names.map(name => new Option(name, name)));
    });

    watch(value => {
        if (saving) return; // our own change, already shown
        settings = value;
        render();
    });
})();
