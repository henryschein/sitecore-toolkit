// search-box.js
// Search box in the top bar of the Content Editor, using Sitecore's own search.
(() => {
    const { editorFeature, isContentEditor, el, callPage, GUID } = SitecoreToolkit;
    const BOX = 'sctSearch';
    const CATEGORIES = ['content', 'media library', 'direct hit'];

    // Sitecore returns a table; the first cell holds the category when it changes
    function parse(html) {
        const page = new DOMParser().parseFromString(html, 'text/html');
        const results = [];
        let category = '';
        for (const row of page.querySelectorAll('.scSearchResultsTable > tbody > tr')) {
            if (row.cells.length === 2) category = row.cells[0].textContent.trim();
            const link = row.cells[row.cells.length - 1]?.querySelector('a');
            const href = decodeURIComponent(link?.getAttribute('href') || '');
            const id = href.match(GUID)?.[0];
            if (!id || !CATEGORIES.includes(category.toLowerCase())) continue;
            results.push({
                category, id,
                name: link.textContent.trim(),
                path: link.title,
                language: href.match(/lang(?:_eq_|=)([\w-]+?)(?=&|_|$)/)?.[1] || '',
                version: href.match(/ver(?:_eq_|=)(\d+)/)?.[1] || ''
            });
        }
        return results;
    }

    function build() {
        const input = el('input', {
            type: 'search', placeholder: 'Search for content or media', autocomplete: 'off',
            className: 'scIgnoreModified'
        });
        const list = el('div', { className: 'sctResults', hidden: true });
        const box = el('div', { id: BOX }, input, list);
        let timer = null;
        let request = null;

        const show = (...content) => {
            list.replaceChildren(...content);
            list.hidden = false;
        };
        const open = result => {
            list.hidden = true;
            callPage('loadItem', result);
        };

        function render(results, query) {
            if (!results.length) return show(el('p', {}, `No results for “${query}”`));
            let category = '';
            show(...results.flatMap(result => {
                const button = el('button', { type: 'button', title: result.path },
                    el('b', {}, result.name), el('span', {}, result.path));
                button.addEventListener('click', () => open(result));
                if (result.category === category) return [button];
                category = result.category;
                return [el('h4', {}, category), button];
            }));
        }

        async function search() {
            const query = input.value.trim();
            request?.abort();
            if (query.length < 2) {
                list.hidden = true;
                return;
            }
            request = new AbortController();
            const { signal } = request;
            show(el('p', {}, 'Searching…'));
            try {
                const response = await fetch(
                    `/sitecore/shell/applications/search/instant/instantsearch.aspx?q=${encodeURIComponent(query)}&v=1`,
                    { credentials: 'same-origin', signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]) });
                if (!response.ok) throw new Error(`Sitecore returned ${response.status}`);
                render(parse(await response.text()), query);
            } catch (error) {
                if (signal.aborted) return;
                SitecoreToolkit.log('warn', 'searchBox', 'Search failed', error);
                show(el('p', {}, 'Search failed. You may need to sign in to Sitecore again.'));
            }
        }

        input.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(search, 400);
        });
        input.addEventListener('focus', () => {
            if (input.value.trim().length >= 2 && list.childElementCount) list.hidden = false;
        });
        box.addEventListener('focusout', event => {
            if (!box.contains(event.relatedTarget)) list.hidden = true;
        });
        // Keeps focus in the box while clicking or scrolling the list
        list.addEventListener('mousedown', event => event.preventDefault());

        box.addEventListener('keydown', event => {
            // Sitecore has its own page-wide shortcuts
            event.stopPropagation();
            const stops = [input, ...list.querySelectorAll('button')];
            const index = stops.indexOf(document.activeElement);
            if (event.key === 'ArrowDown') stops[index + 1]?.focus();
            else if (event.key === 'ArrowUp') stops[index - 1]?.focus();
            else if (event.key === 'Escape') list.hidden = true;
            else if (event.key === 'Enter' && index <= 0) {
                clearTimeout(timer);
                search();
            } else return;
            event.preventDefault();
        });
        return box;
    }

    editorFeature('searchBox', {
        apply() {
            if (!isContentEditor() || document.getElementById(BOX)) return;
            document.querySelector('.sc-globalHeader')?.prepend(build());
        },
        remove: () => document.getElementById(BOX)?.remove()
    });
})();
