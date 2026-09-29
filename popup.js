// popup.js
document.getElementById('startButton').addEventListener('click', async () => {
    const itemCodes = document.getElementById('itemCodesInput').value;
    if (!itemCodes.trim()) {
        alert('Please enter at least one item code.');
        return;
    }

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // The popup script now handles the entire automation flow
    chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
    }, () => {
        chrome.tabs.sendMessage(tab.id, {
            action: 'startAutomation',
            itemCodes: itemCodes,
            tabId: tab.id
        });
    });
});