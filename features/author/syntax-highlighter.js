// syntax-highlighter.js
// Code editor (CodeMirror) for HTML and Scriban. It sits on top of Sitecore's
// own text box and copies every change into it, so saving works as usual.
(() => {
    const { editorFeature, callPage } = SitecoreToolkit;
    const HIDDEN = 'sctCodeSource';
    const FILES = ['codemirror', 'xml', 'javascript', 'css', 'htmlmixed', 'xml-fold', 'closetag',
        'closebrackets', 'autorefresh'];
    const url = decodeURIComponent(location.href).toLowerCase();
    const isRichText = url.includes('/controls/rich text editor/');
    const isHtmlDialog = url.includes('.edithtml.aspx');

    const editors = new Map(); // textarea -> CodeMirror
    let loading = null;
    let enabled = false;

    // Only loaded on pages that need it. Order matters.
    const load = () => loading ??= (async () => {
        for (const file of FILES) await import(chrome.runtime.getURL(`vendor/codemirror/${file}.js`));
    })();

    // The text boxes that should be code editors right now
    function getSources(item) {
        if (isRichText) {
            // Only while the editor's HTML tab is selected
            const htmlTab = document.querySelector('.reEditorModes .reMode_html');
            const isOn = htmlTab?.classList.contains('reMode_selected');
            return isOn ? [...document.querySelectorAll('textarea.reTextArea')] : [];
        }
        if (isHtmlDialog) return [...document.querySelectorAll('textarea[id$="Html"]')];
        if (/\/experience accelerator\/(scriban|generic meta rendering\/html snippet)/.test(item?.template || '')) {
            return [...document.querySelectorAll('.scEditorPanel textarea.scContentControlMemo')];
        }
        return [];
    }

    function open(textarea) {
        const height = Math.max(textarea.offsetHeight, 300);
        const editor = CodeMirror(wrapper => textarea.after(wrapper), {
            value: textarea.value, mode: 'htmlmixed', lineNumbers: true, lineWrapping: true,
            autoCloseTags: true, autoCloseBrackets: true, autoRefresh: true
        });
        editor.setSize('100%', height);
        textarea.classList.add(HIDDEN);
        editor.on('change', (_, change) => {
            if (change.origin === 'setValue') return;
            textarea.value = editor.getValue();
            textarea.dispatchEvent(new Event('input', { bubbles: true }));
            textarea.dispatchEvent(new Event('change', { bubbles: true }));
            callPage('markModified');
        });
        editors.set(textarea, editor);
    }

    function close(textarea) {
        editors.get(textarea).getWrapperElement().remove();
        textarea.classList.remove(HIDDEN);
        editors.delete(textarea);
    }

    editorFeature('syntaxHighlighter', {
        apply(item) {
            enabled = true;
            const sources = getSources(item);
            [...editors.keys()].filter(t => !sources.includes(t) || !t.isConnected).forEach(close);
            if (!sources.length) return;

            load().then(() => {
                if (!enabled) return;
                for (const textarea of getSources(item)) {
                    const editor = editors.get(textarea);
                    if (!editor) open(textarea);
                    // Sitecore changed the text itself
                    else if (!editor.hasFocus() && editor.getValue('\n') !== textarea.value) {
                        editor.setValue(textarea.value);
                    }
                }
            }).catch(error => console.warn('[Sitecore Toolkit] Syntax highlighter:', error));
        },
        remove() {
            enabled = false;
            [...editors.keys()].forEach(close);
        }
    });
})();
