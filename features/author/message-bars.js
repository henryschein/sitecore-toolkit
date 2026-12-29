// message-bars.js
// Replaces the generic warning icon with one that fits the message.
(() => {
    const { editorFeature } = SitecoreToolkit;
    const ICONS = [
        [/does not have a version/i, 'translate'],
        [/not in the final workflow step/i, 'workflow'],
        [/controlled by unicorn/i, 'unicorn'],
        [/ lock|elevated unlock|because it is protected|do not have write access/i, 'lock']
    ];

    editorFeature('messageBarIcons', {
        apply() {
            document.querySelectorAll('.scMessageBar.scWarning').forEach(bar => {
                const icon = bar.querySelector('.scMessageBarIcon');
                const title = bar.querySelector('.scMessageBarTitle')?.textContent || '';
                const match = ICONS.find(([pattern]) => pattern.test(title));
                if (!icon || !match || 'sctIcon' in icon.dataset) return;
                icon.dataset.sctIcon = icon.style.backgroundImage;
                icon.style.backgroundImage = `url(${chrome.runtime.getURL(`images/${match[1]}.svg`)})`;
            });
        },
        remove() {
            document.querySelectorAll('[data-sct-icon]').forEach(icon => {
                icon.style.backgroundImage = icon.dataset.sctIcon;
                delete icon.dataset.sctIcon;
            });
        }
    });
})();
