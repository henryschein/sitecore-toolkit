// language-flags.js
// Adds flags to the language menu, the editor tab and the publish window.
(() => {
    const { editorFeature, el } = SitecoreToolkit;

    const COUNTRIES = new Set(('argentina australia austria bahrain belarus belgium brazil bulgaria canada chile ' +
        'china colombia croatia czech_republic denmark egypt estonia finland france germany great_britain greece ' +
        'hong_kong hungary iceland india indonesia iran ireland israel italy japan jordan kuwait latvia lebanon ' +
        'lithuania luxembourg malaysia malta mexico morocco netherlands new_zealand norway oman pakistan peru ' +
        'philippines poland portugal qatar romania russia saudi_arabia serbia singapore slovakia slovenia ' +
        'south_africa south_korea spain sweden switzerland taiwan thailand tunisia turkey ukraine ' +
        'united_arab_emirates usa vietnam').split(' '));
    const ALIASES = {
        united_states: 'usa', united_kingdom: 'great_britain', czechia: 'czech_republic', korea: 'south_korea',
        'u.a.e.': 'united_arab_emirates', prc: 'china', simplified: 'china', traditional: 'taiwan',
        'hong_kong_s.a.r.': 'hong_kong', hong_kong_sar: 'hong_kong', türkiye: 'turkey'
    };
    // For languages without a country, such as "German"
    const LANGUAGES = {
        afrikaans: 'south_africa', arabic: 'saudi_arabia', bulgarian: 'bulgaria', chinese: 'china', croatian: 'croatia',
        czech: 'czech_republic', danish: 'denmark', dutch: 'netherlands', english: 'great_britain',
        estonian: 'estonia', finnish: 'finland', french: 'france', german: 'germany', greek: 'greece',
        hebrew: 'israel', hindi: 'india', hungarian: 'hungary', icelandic: 'iceland', indonesian: 'indonesia',
        italian: 'italy', japanese: 'japan', korean: 'south_korea', latvian: 'latvia', lithuanian: 'lithuania',
        malay: 'malaysia', norwegian: 'norway', persian: 'iran', polish: 'poland', portuguese: 'portugal',
        romanian: 'romania', russian: 'russia', slovak: 'slovakia', slovenian: 'slovenia', spanish: 'spain',
        swedish: 'sweden', thai: 'thailand', turkish: 'turkey', ukrainian: 'ukraine', urdu: 'pakistan',
        vietnamese: 'vietnam'
    };

    // "English (United States) : English (United States)" -> the flag for usa
    function flagUrl(name) {
        const text = name.split(' :')[0].trim().toLowerCase();
        const country = text.match(/\(([^)]+)\)/)?.[1].split(',').pop().trim().replace(/\s+/g, '_');
        const file = country ? ALIASES[country] || country : LANGUAGES[text.split(/[\s,]/)[0]];
        return chrome.runtime.getURL(`images/flags/${COUNTRIES.has(file) ? file : 'generic'}.png`);
    }

    // Adds a flag at the start of the element, or updates the one it has
    function setFlag(target, name) {
        if (!target || !name) return;
        const url = flagUrl(name);
        let flag = target.querySelector(':scope > .sctFlag');
        if (!flag) {
            flag = el('img', { className: 'sctFlag', alt: '' });
            // Sitecore hides every image in the language menu. Set here because
            // this beats any stylesheet.
            const visible = { display: 'inline-block', visibility: 'visible', opacity: '1', width: '18px', height: 'auto' };
            Object.entries(visible).forEach(([name, value]) => flag.style.setProperty(name, value, 'important'));
            target.prepend(flag);
        }
        if (flag.src !== url) flag.src = url;
    }

    // Names in the language menu: "English (Canada) : English (Canada)" in bold,
    // with "0 versions." below. The menu's own markup differs between Sitecore versions.
    const getMenuNames = () => [...document.querySelectorAll('b')].filter(b =>
        (b.closest('#Languages') || / : /.test(b.textContent)) &&
        /\d+ versions?\b|fallback version/i.test(b.parentElement.parentElement?.textContent || ''));

    // Languages that have a version come first
    function sortLanguageMenu(menu) {
        const items = [...menu.querySelectorAll('.scMenuPanelItem, .scMenuPanelItemSelected')];
        if (!items.length || items[0].dataset.sctFlagged) return;

        const versionOf = item => [...item.querySelectorAll('div')].pop();
        const hasVersion = item => !/^\s*0\b/.test(versionOf(item)?.textContent || '0');

        for (const item of items) {
            item.dataset.sctFlagged = '1';
            if (hasVersion(item)) versionOf(item).classList.add('sctHasVersion');
        }
        const parent = items[0].parentElement;
        if (items.every(item => item.parentElement === parent)) {
            parent.append(...items.filter(hasVersion), ...items.filter(item => !hasVersion(item)));
        }
    }

    editorFeature('languageFlags', {
        apply() {
            const language = document.querySelector('.scEditorHeaderVersionsLanguage');
            if (language) {
                const name = language.title || language.textContent;
                setFlag(language, name);
                setFlag(document.querySelector('.scEditorTabHeaderActive'), name);
                document.querySelectorAll('.scEditorTabHeaderNormal > .sctFlag').forEach(flag => flag.remove());
            }

            const menu = document.getElementById('Languages');
            if (menu) {
                sortLanguageMenu(menu);
                menu.querySelectorAll(':scope > label').forEach(label => setFlag(label, label.textContent));
            }
            for (const name of getMenuNames()) {
                setFlag(name, name.textContent);
                // Some Sitecore versions have a small icon of their own
                name.closest('.scMenuPanelItem, .scMenuPanelItemSelected')
                    ?.querySelector('img:not(.sctFlag)')?.toggleAttribute('data-sct-replaced', true);
            }
            document.querySelectorAll('[data-sc-id="CheckBoxListLanguages"] td label > span')
                .forEach(label => setFlag(label, label.textContent));
        },
        remove() {
            document.querySelectorAll('.sctFlag').forEach(flag => flag.remove());
            document.querySelectorAll('.sctHasVersion').forEach(e => e.classList.remove('sctHasVersion'));
            document.querySelectorAll('[data-sct-flagged]').forEach(item => {
                delete item.dataset.sctFlagged;
            });
            document.querySelectorAll('[data-sct-replaced]').forEach(image => image.removeAttribute('data-sct-replaced'));
        }
    });
})();
