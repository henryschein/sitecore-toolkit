// popup.js
const { FEATURES, defaults } = globalThis.SitecoreToolkit;

/* ---------- Feature checkboxes ---------- */

chrome.storage.sync.get(defaults, settings => {
    document.getElementById('features').append(...FEATURES.map(feature => {
        const label = document.createElement('label');
        label.className = 'menu-item';

        const text = document.createElement('span');
        const desc = document.createElement('span');
        desc.className = 'desc';
        desc.textContent = feature.description;
        text.append(feature.title, desc);

        const toggle = document.createElement('input');
        toggle.type = 'checkbox';
        toggle.id = feature.key;
        toggle.checked = settings[feature.key];
        toggle.addEventListener('change', () => {
            chrome.storage.sync.set({ [feature.key]: toggle.checked });
        });

        label.append(text, toggle);
        return label;
    }));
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
