// iframe_script.js
chrome.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
    if (message.action === 'fillForm') {
        const itemCode = message.itemCode;
        const delay = ms => new Promise(res => setTimeout(res, ms));
        
        console.log("iframe script: Looking for popup dialog and fields...");
        
        // Polling for the popup inside the iframe
        let popup = null;
        let attempts = 0;
        const maxAttempts = 50;
        while (!popup && attempts < maxAttempts) {
            // Find the dialog role element from inside the iframe
            popup = document.querySelector('div[role="dialog"]');
            if (!popup) {
                await delay(100);
                attempts++;
            }
        }

        if (popup) {
            console.log(`iframe script: Popup found after ${attempts * 100}ms.`);
            const inputField = document.getElementById('Value');
            const okButton = document.getElementById('OK');

            if (inputField && okButton) {
                inputField.value = itemCode;
                okButton.click();
                console.log(`iframe script: Populated and clicked OK for item code: ${itemCode}`);
            } else {
                console.error("iframe script: Popup input field or OK button not found within the iframe.");
            }
        } else {
            console.error("iframe script: Popup dialog not found after polling.");
        }
    }
});