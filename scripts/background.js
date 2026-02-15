chrome.runtime.onInstalled.addListener(() => {
    chrome.actions.setBadgeText({
        text: "OFF"
    });
});

chrome.tabs.onUpdated.addListener((tabId, info) => {
    if (!(chrome.storage.local.enabled)) return;

    chrome.scripting.executeScript({
    target: { tabId },
    func: AddPageListeners
    });
});