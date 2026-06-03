// content.js
// This script runs in the page context (document_idle). It exposes message handlers to the popup via chrome.runtime.onMessage.

function scanForConsentBanners() {
  const keywords = [
    "cookie", "consent", "accept", "reject", "privacy", "gdpr", "we use cookies",
    "cookie-settings", "cookie-consent", "cookie-banner"
  ];
  const matches = [];
  // Check visible text nodes and common element attributes
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, null, false);
  while (walker.nextNode()) {
    const el = walker.currentNode;
    const text = (el.innerText || "").toLowerCase();
    const attrs = (el.className || "") + " " + (el.id || "") + " " + (el.getAttribute && el.getAttribute("role") || "");
    const attrText = (attrs || "").toLowerCase();

    for (const kw of keywords) {
      if (text.includes(kw) || attrText.includes(kw)) {
        matches.push({
          node: el.tagName,
          snippet: (el.innerText || "").trim().slice(0, 200),
          class: el.className || null,
          id: el.id || null
        });
        break;
      }
    }
  }
  return matches;
}

function scanForTrackersAndFingerprintLibs() {
  const found = { scripts: [], fingerprintLibs: [], trackers: [] };
  const scriptEls = Array.from(document.scripts || []);
  for (const s of scriptEls) {
    const src = s.src || "";
    const lower = src.toLowerCase();
    if (!src) continue;
    if (lower.includes("google-analytics") || lower.includes("gtag") || lower.includes("analytics.js")) {
      found.trackers.push({ type: "google-analytics", src });
    }
    if (lower.includes("doubleclick") || lower.includes("doubleclick.net")) {
      found.trackers.push({ type: "doubleclick", src });
    }
    if (lower.includes("facebook.net") || lower.includes("facebook") && lower.includes("sdk")) {
      found.trackers.push({ type: "facebook", src });
    }
    if (lower.includes("fingerprint") || lower.includes("fingerprintjs") || lower.includes("fingerprint2")) {
      found.fingerprintLibs.push(src);
    }
    found.scripts.push(src);
  }

  // Also heuristic check: presence of canvas usage or audio context creation (simple check)
  try {
    const canvases = document.getElementsByTagName("canvas");
    if (canvases.length) found.fingerprintLibs.push("canvas elements present");
  } catch (e) {}

  // check for WebGL usage
  try {
    const canv = document.createElement("canvas");
    const gl = canv.getContext("webgl") || canv.getContext("experimental-webgl");
    if (gl) found.fingerprintLibs.push("webgl available");
  } catch (e) {}

  return found;
}

async function geoLookup() {
  // Try ipapi.co which is free for simple usage. If blocked, will fail — handle gracefully.
  try {
    const resp = await fetch("https://ipapi.co/json/");
    if (!resp.ok) throw new Error("ipapi failed");
    const j = await resp.json();
    return { success: true, country: j.country_name, countryCode: j.country_code, ip: j.ip, raw: j };
  } catch (e) {
    // fallback - demo only
    return { success: false, error: "Geo lookup failed (CORS or blocked).", country: null };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.action === "scanConsent") {
    const consent = scanForConsentBanners();
    sendResponse({ success: true, consent });
  }

  if (message && message.action === "scanTrackers") {
    const found = scanForTrackersAndFingerprintLibs();
    sendResponse({ success: true, found });
  }

  if (message && message.action === "geoLookup") {
    geoLookup().then(res => sendResponse(res)).catch(err => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message && message.action === "fingerprintHeuristic") {
    // Return a few navigator and environment properties that help indicate fingerprinting surface
    const fp = {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      languages: navigator.languages,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: navigator.deviceMemory || null,
      webdriver: navigator.webdriver || false
    };
    sendResponse({ success: true, fp });
  }

  // Indicate that we'll send a response asynchronously if needed
  return true;
});
