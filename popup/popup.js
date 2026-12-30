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
        const setup = el('button', 'btn-text', feature.setup.text);
        setup.type = 'button';
        setup.addEventListener('click', () => chrome.tabs.create({
            url: chrome.runtime.getURL(`options/options.html#${feature.setup.section}`)
        }));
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

/* ---------- Log file ---------- */

// 2026-12-29 14:05:09, in local time
const formatTime = at => new Date(at - new Date(at).getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', ' ');

function formatEntry(entry) {
    const lines = [
        `${formatTime(entry.at)}  ${entry.level.toUpperCase().padEnd(5)}  ${entry.source}: ${entry.text}` +
            (entry.count > 1 ? ` (${entry.count} times so far)` : ''),
        [`v${entry.version}`, entry.tab && `tab ${entry.tab}`, entry.page].filter(Boolean).join(', '),
        entry.item && `Item: ${entry.item}`,
        ...(entry.stack ? entry.stack.split('\n').map(line => line.trim()) : [])
    ];
    return lines.filter(Boolean).join('\n    ');
}

async function getLogText() {
    const { log = [], authorToolboxIsOn } = await chrome.storage.local.get(['log', 'authorToolboxIsOn']);
    const settings = await chrome.storage.sync.get(defaults);
    const off = FEATURES.filter(f => !settings[f.key]).map(f => f.title);
    return [
        'Sitecore Toolkit log',
        `Version: ${current}`,
        `Saved: ${formatTime(Date.now())} (${Intl.DateTimeFormat().resolvedOptions().timeZone})`,
        `Browser: ${navigator.userAgent}`,
        `Features off: ${off.join(', ') || 'none'}`,
        `Sitecore Author Toolbox: ${authorToolboxIsOn ? 'on' : 'off'}`,
        `Errors and warnings: ${log.filter(entry => entry.level !== 'info').length}`,
        '',
        ...(log.length ? log.map(formatEntry) : ['Nothing logged yet.']),
        ''
    ].join('\n');
}

document.getElementById('log').addEventListener('click', async () => {
    const url = URL.createObjectURL(new Blob([await getLogText()], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `sitecore-toolkit-log-${formatTime(Date.now()).slice(0, 10)}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
});
