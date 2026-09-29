chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'injectIframeScript') {
        const { tabId, iframeId, itemCode } = message;

        // The background script has permission to use chrome.scripting
        chrome.scripting.executeScript({
            target: { tabId: tabId, frameIds: [iframeId] },
            files: ['iframe_script.js']
        }, () => {
            // Send the message to the injected script once it's loaded
            setTimeout(() => {
                chrome.tabs.sendMessage(tabId, {
                    action: 'fillForm',
                    itemCode: itemCode
                }, { frameId: iframeId });
            }, 50);
        });

        // Acknowledge the message to avoid "Receiving end does not exist"
        sendResponse({ status: "success" });
    }
});