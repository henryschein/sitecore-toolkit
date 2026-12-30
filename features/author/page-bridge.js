// page-bridge.js
// Runs in the page itself (world: MAIN) because extension scripts can't see
// Sitecore's scForm object. The other scripts ask for things with callPage().
(() => {
    const actions = {
        loadItem({ id, language, version }) {
            const args = [`id=${id}`];
            if (language) args.push(`language=${language}`);
            if (version) args.push(`version=${version}`);
            scForm.invoke(`item:load(${args.join(',')})`);
        },
        // Sitecore asks for confirmation itself
        deleteItem({ id }) {
            if (/^\{[0-9A-F-]{36}\}$/i.test(id)) scForm.invoke(`item:delete(id=${id})`);
        },
        closeMenus() {
            scForm.browser?.closePopups?.('sitecore-toolkit');
        },
        // For sections Sitecore hasn't sent to the browser yet
        openSection({ name }) {
            scForm.postRequest('', '', '', `ToggleSection("${name.replace(/["\\]/g, '')}","1")`);
        },
        // So Sitecore offers to save fields the toolkit filled in
        markModified() {
            scForm.setModified?.(true);
        }
    };

    document.addEventListener('sct-call', event => {
        if (typeof scForm === 'undefined') return;
        const { action, ...args } = JSON.parse(event.detail);
        try {
            actions[action]?.(args);
        } catch (error) {
            document.dispatchEvent(new CustomEvent('sct-error', { detail: `${action}: ${error}` }));
        }
    });
})();
