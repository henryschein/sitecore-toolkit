// popup.js
const { FEATURES, defaults } = globalThis.SitecoreToolkit;

/* ---------- Feature switches ---------- */

function el(tag, className, ...children) {
    const element = document.createElement(tag);
    element.className = className;
    element.append(...children);
    return element;
}

function buildFeature(feature, isOn, onChange) {
    const toggle = el('input', 'switch');
    toggle.type = 'checkbox';
    toggle.setAttribute('role', 'switch');
    toggle.id = feature.key;
    toggle.checked = isOn;
    toggle.addEventListener('change', () => {
        chrome.storage.sync.set({ [feature.key]: toggle.checked });
        onChange();
    });

    const text = el('span', 'feature-text',
        el('span', 'feature-title', feature.title),
        el('span', 'feature-desc', feature.description));
    if (feature.setup) {
        const setup = el('button', 'btn-text', feature.setup);
        setup.type = 'button';
        setup.addEventListener('click', () => chrome.runtime.openOptionsPage());
        text.append(setup);
    }
    return el('label', 'feature', text, toggle);
}

chrome.storage.sync.get(defaults, settings => {
    const list = document.getElementById('features');
    const toggleOf = key => document.getElementById(key);

    const refresh = () => {
        // A feature that needs another one can't be used while that one is off
        FEATURES.filter(f => f.needs).forEach(f => {
            toggleOf(f.key).disabled = !toggleOf(f.needs).checked;
        });
        list.querySelectorAll('.group').forEach(group => {
            const toggles = [...group.querySelectorAll('.switch')];
            const on = toggles.filter(t => t.checked && !t.disabled).length;
            group.querySelector('.count').textContent = `${on} of ${toggles.length} on`;
        });
    };

    for (const name of new Set(FEATURES.map(f => f.group))) {
        list.append(el('section', 'group',
            el('h2', 'group-title', name, el('span', 'count')),
            el('div', 'card', ...FEATURES.filter(f => f.group === name)
                .map(f => buildFeature(f, settings[f.key], refresh)))));
    }
    refresh();
});

chrome.storage.local.get('authorToolboxIsOn', ({ authorToolboxIsOn }) => {
    document.getElementById('conflict').hidden = !authorToolboxIsOn;
});

/* ---------- Version and update notice ---------- */

const REPO = 'henryschein/sitecore-toolkit';
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const current = chrome.runtime.getManifest().version;

document.getElementById('version').textContent = `Version ${current}`;

function isNewer(candidate, installed) {
    const a = candidate.split('.').map(Number);
    const b = installed.split('.').map(Number);
    for (let i = 0; i < 3; i++) {
        if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
    }
    return false;
}

async function getLatestVersion() {
    const { updateCheck } = await chrome.storage.local.get('updateCheck');
    if (updateCheck && Date.now() - updateCheck.at < CHECK_EVERY_MS) return updateCheck.version;

    const response = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`);
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);

    const version = (await response.json()).tag_name.replace(/^v/, '');
    await chrome.storage.local.set({ updateCheck: { at: Date.now(), version } });
    return version;
}

getLatestVersion().then(latest => {
    if (!isNewer(latest, current)) return;
    const link = document.getElementById('update');
    link.href = `https://github.com/${REPO}/releases/latest`;
    link.textContent = `Version ${latest} is available. Get the update`;
    link.hidden = false;
}).catch(error => console.info('[Sitecore Toolkit] Update check skipped:', error.message));
