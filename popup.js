// popup.js
const output = (obj) => {
  const el = document.getElementById("output");
  el.innerText = typeof obj === "string" ? obj : JSON.stringify(obj, null, 2);
};

function getActiveTab() {
  return new Promise((res, rej) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs || !tabs[0]) rej("No active tab");
      else res(tabs[0]);
    });
  });
}

async function sendToContent(action, body = {}) {
  try {
    const tab = await getActiveTab();
    return new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(tab.id, { action, ...body }, (response) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError.message);
        } else {
          resolve(response);
        }
      });
    });
  } catch (e) {
    throw e;
  }
}

// Cookies
document.getElementById("btnCookiesLoad").addEventListener("click", async () => {
  output("Loading cookies...");
  try {
    chrome.runtime.sendMessage({ action: "getAllCookies" }, (resp) => {
      if (!resp) {
        output("No response from background. Check extension permissions.");
        return;
      }
      const simple = resp.cookies.map(c => ({ domain: c.domain, name: c.name, path: c.path, secure: c.secure }));
      output({ total: simple.length, cookies: simple });
    });
  } catch (e) {
    output("Error: " + e);
  }
});

// Clear all cookies (be careful: this removes all cookies visible to extension)
document.getElementById("btnCookiesClearAll").addEventListener("click", () => {
  if (!confirm("Clear ALL cookies accessible to the browser? This may log you out of sites.")) return;
  output("Clearing cookies...");
  chrome.runtime.sendMessage({ action: "clearCookies" }, (resp) => {
    if (!resp) {
      output("No response from background.");
      return;
    }
    output({ success: resp.success, removed: resp.removed });
  });
});

// Consent scan
document.getElementById("btnConsent").addEventListener("click", async () => {
  output("Scanning page for consent banners...");
  try {
    const resp = await sendToContent("scanConsent");
    output(resp);
  } catch (e) {
    output("Failed to contact content script (ensure the page is not chrome:// or new tab). Error: " + e);
  }
});

// Fingerprint heuristics
document.getElementById("btnFingerprint").addEventListener("click", async () => {
  output("Running fingerprint heuristics...");
  try {
    const respFP = await sendToContent("fingerprintHeuristic");
    const respScan = await sendToContent("scanTrackers");
    output({ fp: respFP.fp, libsAndHeuristics: respScan.found });
  } catch (e) {
    output("Error contacting content script: " + e);
  }
});

// Trackers
document.getElementById("btnTrackers").addEventListener("click", async () => {
  output("Scanning for known trackers and fingerprint libs...");
  try {
    const resp = await sendToContent("scanTrackers");
    output(resp.found);
  } catch (e) {
    output("Failed: " + e);
  }
});

// Geo Lookup (country)
document.getElementById("btnGeo").addEventListener("click", async () => {
  output("Performing geo lookup...");
  try {
    const resp = await sendToContent("geoLookup");
    output(resp);
  } catch (e) {
    output("Geo lookup failed: " + e);
  }
});

// Breach check (demo + HIBP optional)
document.getElementById("btnBreach").addEventListener("click", async () => {
  const email = document.getElementById("hibpEmail").value.trim();
  const hibpKey = document.getElementById("hibpKey").value.trim();

  if (!email) {
    output("Enter an email to check breaches (demo).");
    return;
  }

  // If API key provided, call background route to the HIBP API (requires valid HIBP key).
  if (hibpKey) {
    output("Checking HaveIBeenPwned (using provided API key) ...");
    chrome.runtime.sendMessage({ action: "checkBreachHIBP", apiKey: hibpKey, account: email }, (resp) => {
      if (!resp) {
        output("No response from background");
        return;
      }
      if (resp.success) {
        if (Array.isArray(resp.breaches) && resp.breaches.length) output({ breaches: resp.breaches });
        else output("No breaches found for this account.");
      } else {
        output({ success: false, error: resp.error });
      }
    });
  } else {
    // Demo fallback: we can't call HIBP without an API key reliably due to CORS and rate limits.
    output("No HIBP key provided. Demo mode: we'll simulate and show instructions to use real API.\n\nIf you want real checks, get an HIBP API key and paste into the HIBP API key field, then click Breach.");
  }
});
