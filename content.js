// content.js
// This function will be called when the popup sends a message
async function runAutomation(itemCodes, tabId) {
    const itemCodeList = itemCodes.split(',').map(code => code.trim()).filter(code => code.length > 0);
    if (itemCodeList.length === 0) {
        console.log("No valid item codes found. Script aborted.");
        return;
    }

    const delay = ms => new Promise(res => setTimeout(res, ms));

    const waitForPageLoad = () => {
        return new Promise(resolve => {
            if (document.readyState === 'complete') {
                resolve();
            } else {
                window.addEventListener('load', resolve, { once: true });
            }
        });
    };

    const xpathExpression = "//a[contains(@class, 'scContentTreeNodeActive')]/span[text()='ProductCard']/parent::a";
    const iterator = document.evaluate(xpathExpression, document, null, XPathResult.ANY_TYPE, null);
    const targetElement = iterator.iterateNext();

    if (!targetElement) {
        console.error("The element with class 'scContentTreeNodeActive' and text 'ProductCard' was not found.");
        return;
    }

    for (const itemCode of itemCodeList) {
        console.log(`Processing item code: ${itemCode}`);

        const contextMenuEvent = new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            view: window,
            button: 2,
            buttons: 2
        });
        targetElement.dispatchEvent(contextMenuEvent);
        console.log(`Right-click event dispatched on element: ${targetElement.id}`);

        await delay(300);

        const xpathExpressionMenu = `//td[text()='Insert']`;
        const iteratorMenu = document.evaluate(xpathExpressionMenu, document, null, XPathResult.ANY_TYPE, null);
        const insertTextElement = iteratorMenu.iterateNext();

        if (insertTextElement) {
            const insertElement = insertTextElement.closest('tr');
            if (insertElement) {
                insertElement.click();
                console.log(`Successfully clicked the menu option with text: Insert`);

                await delay(500);

                const subMenuXpath = `//td[text()='ProductCardItem']`;
                const subMenuIterator = document.evaluate(subMenuXpath, document, null, XPathResult.ANY_TYPE, null);
                const subMenuTextElement = subMenuIterator.iterateNext();

                if (subMenuTextElement) {
                    const subMenuElement = subMenuTextElement.closest('tr');
                    if (subMenuElement) {
                        subMenuElement.click();
                        console.log(`Successfully clicked the submenu option with text: ProductCardItem`);

                        await delay(300);

                        console.log("Polling for the popup iframe (max 5 seconds)...");
                        let iframe = null;
                        let attempts = 0;
                        const maxAttempts = 50;
                        while (!iframe && attempts < maxAttempts) {
                            iframe = document.querySelector('iframe');
                            if (!iframe) {
                                await delay(100);
                                attempts++;
                            }
                        }

                        if (iframe) {
                            console.log(`Iframe found after ${attempts * 100}ms.`);
                            
                            // Inject the script into the iframe
                            chrome.scripting.executeScript({
                                target: { tabId: tabId, frameIds: [iframe.id] },
                                files: ['iframe_script.js']
                            }, () => {
                                // Now, send the message, but with a slight delay
                                // to ensure the listener is ready.
                                setTimeout(() => {
                                    chrome.tabs.sendMessage(tabId, {
                                        action: 'fillForm',
                                        itemCode: itemCode
                                    }, { frameId: iframe.id });
                                }, 50);
                            });
                        } else {
                            console.error("Iframe was not found after polling. Skipping to next item.");
                            continue;
                        }

                        await waitForPageLoad();
                        console.log('Page finished loading. Proceeding to next item.');
                    } else {
                        console.error('Could not find the parent <tr> for the submenu option.');
                    }
                } else {
                    console.error(`Submenu option with text "ProductCardItem" not found.`);
                }
            } else {
                console.error('Could not find the parent <tr> for the "Insert" menu option.');
            }
        } else {
            console.error(`Menu option with text "Insert" not found.`);
        }
    }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'startAutomation') {
        runAutomation(message.itemCodes, message.tabId);
    }
});