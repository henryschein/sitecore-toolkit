// fields.js
// Small additions to fields: character counter, right-to-left text, and copy
// buttons in Translate mode.
(() => {
    const { editorFeature, el, insertBar, messageBar, callPage } = SitecoreToolkit;
    const TEXT_FIELDS = 'input.scContentControl:not([type="hidden"]), textarea.scContentControl, ' +
        'textarea.scContentControlMemo, input.scContentControlMemo';

    /* ---------- Character counter ---------- */

    const counterOf = field => field.parentElement.querySelector(`.sctCount[data-for="${CSS.escape(field.id)}"]`);

    function updateCount(field) {
        const counter = counterOf(field);
        const text = `${field.value.length} ${field.value.length === 1 ? 'char' : 'chars'}`;
        if (counter && counter.textContent !== text) counter.textContent = text;
    }

    const onInput = event => {
        if (event.target.matches?.('[data-sct-counted]')) updateCount(event.target);
    };

    editorFeature('characterCounter', {
        apply() {
            document.addEventListener('input', onInput);
            document.querySelectorAll(TEXT_FIELDS).forEach(field => {
                if (!field.id) return;
                if (!counterOf(field)) {
                    const counter = el('div', { className: 'sctCount' });
                    counter.dataset.for = field.id;
                    field.dataset.sctCounted = '';
                    field.parentElement.classList.add('sctCountParent');
                    field.after(counter);
                }
                updateCount(field);
            });
        },
        remove() {
            document.removeEventListener('input', onInput);
            document.querySelectorAll('.sctCount').forEach(counter => counter.remove());
            document.querySelectorAll('.sctCountParent').forEach(e => e.classList.remove('sctCountParent'));
            document.querySelectorAll('[data-sct-counted]').forEach(field => delete field.dataset.sctCounted);
        }
    });

    /* ---------- Right-to-left ---------- */

    function setRtl(on) {
        document.documentElement.classList.toggle('sctRtl', on);
        // Rich text previews are small pages of their own
        document.querySelectorAll('iframe.scContentControlHtml').forEach(frame => {
            const update = () => {
                const content = frame.contentDocument?.getElementById('ContentWrapper');
                const rtl = document.documentElement.classList.contains('sctRtl') ? 'rtl' : '';
                if (content && content.style.direction !== rtl) content.style.direction = rtl;
            };
            if (!frame.dataset.sctRtl) {
                frame.dataset.sctRtl = '1';
                frame.addEventListener('load', update);
            }
            update();
        });
    }

    editorFeature('rightToLeft', {
        apply: item => setRtl(/^(ar|he|fa|ur|sd)(-|$)/.test(item?.language || '')),
        remove: () => setRtl(false)
    });

    /* ---------- Translate mode ---------- */

    const TRANSLATE_BAR = 'sctTranslate';
    const COPYABLE = 'input.scContentControl, textarea.scContentControl, textarea.scContentControlMemo, ' +
        'input.scContentControlImage, select.scCombobox';
    const languageOf = field => (field?.getAttribute('onfocus') || '').match(/lang=([\w-]+)/i)?.[1].toUpperCase();

    // Translate mode shows two languages side by side: [target] [gap] [source]
    function getPairs() {
        return [...document.querySelectorAll('.scEditorFieldMarkerInputCell > table')].flatMap(table => {
            const cells = table.rows[0]?.cells || [];
            if (cells.length < 3) return [];
            const target = cells[0].querySelector(COPYABLE);
            const source = cells[cells.length - 1].querySelector(COPYABLE);
            const [to, from] = [languageOf(target), languageOf(source)];
            return to && from && to !== from ? [{ target, source, to, from, gap: cells[1] }] : [];
        });
    }

    function copy({ target, source }) {
        target.value = source.value;
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
        callPage('markModified');
    }

    function copyAll() {
        const pairs = getPairs();
        const overwritten = pairs.filter(p => p.target.value.trim() && p.target.value !== p.source.value).length;
        const question = `This replaces the text in ${overwritten} ${overwritten === 1 ? 'field' : 'fields'}. Continue?`;
        if (!overwritten || confirm(question)) pairs.forEach(copy);
    }

    editorFeature('translateCopy', {
        apply() {
            const pairs = getPairs();
            for (const pair of pairs) {
                if (pair.gap.querySelector('.sctCopy')) continue;
                const button = el('button', {
                    type: 'button', className: 'sctCopy', title: `Copy ${pair.from} to ${pair.to}`
                }, '←');
                button.addEventListener('click', () => copy(pair));
                pair.gap.append(button);
            }

            const bar = document.getElementById(TRANSLATE_BAR);
            if (!pairs.length) bar?.remove();
            else if (!bar) {
                const { from, to } = pairs[0];
                const button = el('button', { type: 'button' }, `Copy all text fields from ${from} to ${to}`);
                button.addEventListener('click', copyAll);
                insertBar(messageBar(TRANSLATE_BAR, 'scInformation', 'translate',
                    el('div', { className: 'scMessageBarTitle' }, 'Translate mode'), button));
            }
        },
        remove() {
            document.getElementById(TRANSLATE_BAR)?.remove();
            document.querySelectorAll('.sctCopy').forEach(button => button.remove());
        }
    });
})();
