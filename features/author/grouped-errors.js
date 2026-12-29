// grouped-errors.js
// Lists the item's validation errors in one bar. Clicking one goes to its field.
(() => {
    const { editorFeature, el, insertBar, messageBar } = SitecoreToolkit;
    const BAR = 'sctErrors';

    const getBar = () => document.getElementById(BAR);
    const getMarkers = () => [...document.querySelectorAll('.scValidationMarkerIcon')]
        .filter(icon => icon.title && !/bullet_square_yellow/.test(icon.getAttribute('src')));

    function goToField(text) {
        const marker = getMarkers().find(icon => icon.title === text);
        if (!marker) return;

        const fieldId = (marker.getAttribute('onclick') || '').match(/\('([^']+)'/)?.[1];
        const field = fieldId && document.querySelector(`[id^="${CSS.escape(fieldId)}"]`);
        const caption = field?.closest('.scEditorSectionPanel')?.previousElementSibling;
        const tab = caption && document.querySelector(`#scEditorTabs li[data-id="${CSS.escape(caption.id)}"]`);

        tab?.click();
        marker.click();
        field?.scrollIntoView({ block: 'center' });
    }

    editorFeature('groupedErrors', {
        apply() {
            const errors = [...new Set(getMarkers().map(icon => icon.title))];
            const signature = JSON.stringify(errors);
            if ((getBar()?.dataset.errors || '[]') === signature) return;

            getBar()?.remove();
            if (!errors.length) return;
            const bar = messageBar(BAR, 'scError', 'error',
                el('ul', { className: 'scMessageBarOptions' }, ...errors.map(text => {
                    const link = el('a', { href: '#', className: 'scMessageBarOption' }, text);
                    link.addEventListener('click', event => {
                        event.preventDefault();
                        goToField(text);
                    });
                    return el('li', { className: 'scMessageBarOptionBullet' }, link);
                })));
            bar.dataset.errors = signature;
            insertBar(bar);
        },
        remove: () => getBar()?.remove()
    });
})();
