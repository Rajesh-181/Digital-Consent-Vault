// background.js
chrome.runtime.onInstalled.addListener(() => {
  console.log("Privacy Manager installed");
});

// Clear cookies for a site (payload: { domain })
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "clearCookies") {
    // If domain provided, remove cookies for that domain. If not, remove all cookies (careful).
    const details = msg.domain ? { domain: msg.domain } : {};
    chrome.cookies.getAll(details, (cookies) => {
      let removed = 0;
      if (!cookies || cookies.length === 0) {
        sendResponse({ success: true, removed: 0, cookies: [] });
        return;
      }
      cookies.forEach((c) => {
        // Construct cookie removal URL
        const url = (c.secure ? "https://" : "http://") + (c.domain.startsWith(".") ? c.domain.slice(1) : c.domain) + c.path;
        chrome.cookies.remove({ url, name: c.name }, () => {
          removed++;
          if (removed === cookies.length) {
            sendResponse({ success: true, removed, cookies });
          }
        });
      });
    });
    // Will respond asynchronously
    return true;
  }

  if (msg.action === "getAllCookies") {
    chrome.cookies.getAll({}, (cookies) => {
      sendResponse({ success: true, cookies });
    });
    return true;
  }

  if (msg.action === "checkBreachHIBP") {
    const apiKey = msg.apiKey;
    const account = msg.account; // email
    if (!apiKey || !account) {
      sendResponse({ success: false, error: "Missing API key or account" });
      return;
    }
    // HIBP V3 API call (requires API key). Note: CORS and rate limits apply.
    fetch(`https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(account)}?truncateResponse=false`, {
      headers: {
        "hibp-api-key": apiKey,
        "Accept": "application/json"
      }
    })
      .then(resp => {
        if (resp.status === 404) return []; // no breaches
        if (!resp.ok) throw new Error(`Status ${resp.status}`);
        return resp.json();
      })
      .then(data => sendResponse({ success: true, breaches: data }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }
});
