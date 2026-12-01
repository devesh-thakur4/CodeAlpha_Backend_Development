/**
 * ShortLink Application Logic
 * Connects the redesigned UI to the Express.js + Supabase backend routes.
 */
(function () {
  'use strict';

  const apiStatusBadge = document.getElementById('apiStatusBadge');
  const apiStatusText = document.getElementById('apiStatusText');

  const shortenForm = document.getElementById('shortenForm');
  const longUrlInput = document.getElementById('longUrlInput');
  const pasteBtn = document.getElementById('pasteBtn');
  const submitBtn = document.getElementById('submitBtn');
  const formFeedback = document.getElementById('formFeedback');

  const resultCard = document.getElementById('resultCard');
  const resultCodeTag = document.getElementById('resultCodeTag');
  const shortUrlDisplay = document.getElementById('shortUrlDisplay');
  const origUrlDisplay = document.getElementById('origUrlDisplay');
  const copyShortBtn = document.getElementById('copyShortBtn');
  const copyBtnText = document.getElementById('copyBtnText');
  const openLinkBtn = document.getElementById('openLinkBtn');
  const viewStatsBtn = document.getElementById('viewStatsBtn');
  const downloadQrBtn = document.getElementById('downloadQrBtn');
  const qrCodeWrapper = document.getElementById('qrCodeWrapper');

  const recentCountBadge = document.getElementById('recentCountBadge');
  const linksList = document.getElementById('linksList');
  const emptyState = document.getElementById('emptyState');
  const clearRecentBtn = document.getElementById('clearRecentBtn');
  const refreshRecentBtn = document.getElementById('refreshRecentBtn');
  const recentTabActions = document.getElementById('recentTabActions');

  const lookupForm = document.getElementById('lookupForm');
  const lookupInput = document.getElementById('lookupInput');
  const lookupStatus = document.getElementById('lookupStatus');
  const statClicksCount = document.getElementById('statClicksCount');
  const statShortCode = document.getElementById('statShortCode');
  const statCreatedAt = document.getElementById('statCreatedAt');
  const statRelativeTime = document.getElementById('statRelativeTime');
  const statDestUrl = document.getElementById('statDestUrl');
  const statDestLink = document.getElementById('statDestLink');
  const statJsonPreview = document.getElementById('statJsonPreview');

  const STORAGE_KEY = 'shortlink_recent_urls';
  let recentLinks = [];
  let currentActiveUrl = '';
  let currentActiveCode = '';

  function setStatusMessage(el, msg, isError = false) {
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('is-error', Boolean(isError && msg));
  }

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      return true;
    } catch {
      return false;
    }
  }

  function renderQrPreview(url) {
    if (!qrCodeWrapper) return;
    qrCodeWrapper.innerHTML = '';

    if (typeof QRCode !== 'undefined') {
      try {
        new QRCode(qrCodeWrapper, {
          text: url,
          width: 112,
          height: 112,
          colorDark: '#26251e',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.H
        });
        return;
      } catch {
        // Fall through to compact offline SVG badge
      }
    }

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '96');
    svg.setAttribute('height', '96');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `QR code preview for ${url}`);
    svg.innerHTML = '<rect x="2" y="2" width="8" height="8" fill="#26251e"/><rect x="4" y="4" width="4" height="4" fill="#ffffff"/><rect x="14" y="2" width="8" height="8" fill="#26251e"/><rect x="16" y="4" width="4" height="4" fill="#ffffff"/><rect x="2" y="14" width="8" height="8" fill="#26251e"/><rect x="4" y="16" width="4" height="4" fill="#ffffff"/><rect x="14" y="14" width="3" height="3" fill="#26251e"/><rect x="19" y="14" width="3" height="3" fill="#26251e"/><rect x="14" y="19" width="8" height="3" fill="#26251e"/>';
    qrCodeWrapper.appendChild(svg);
  }

  function showResult(data) {
    currentActiveUrl = data.shortUrl;
    currentActiveCode = data.shortCode;

    resultCodeTag.textContent = `Code: ${data.shortCode}`;
    shortUrlDisplay.textContent = data.shortUrl;
    shortUrlDisplay.href = data.shortUrl;
    origUrlDisplay.textContent = data.longUrl;
    origUrlDisplay.title = data.longUrl;
    openLinkBtn.href = data.shortUrl;
    copyBtnText.textContent = 'Get link';

    renderQrPreview(data.shortUrl);
    resultCard.hidden = false;
  }

  async function checkBackendHealth() {
    try {
      const res = await fetch('/health');
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.configured === false) {
          apiStatusBadge.classList.remove('online');
          apiStatusBadge.classList.add('offline');
          apiStatusText.textContent = 'Supabase key needed';
          return;
        }
        apiStatusBadge.classList.remove('offline');
        apiStatusBadge.classList.add('online');
        apiStatusText.textContent = 'Supabase connected';
      } else {
        apiStatusBadge.classList.remove('online');
        apiStatusBadge.classList.add('offline');
        apiStatusText.textContent = 'API unavailable';
      }
    } catch {
      apiStatusBadge.classList.remove('online');
      apiStatusBadge.classList.add('offline');
      apiStatusText.textContent = 'API disconnected';
    }
  }

  async function loadRecentLinks() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      recentLinks = saved ? JSON.parse(saved) : [];
    } catch {
      recentLinks = [];
    }

    if (recentLinks.length === 0) {
      try {
        const res = await fetch('/api/recent');
        if (res.ok) {
          const serverLinks = await res.json();
          if (Array.isArray(serverLinks) && serverLinks.length > 0) {
            recentLinks = serverLinks;
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(recentLinks)); } catch {}
          }
        }
      } catch {
        // Ignore offline initial sync failure
      }
    }

    renderRecentLinks();
  }

  function saveRecentLink(linkData) {
    recentLinks = recentLinks.filter((item) => item.shortCode !== linkData.shortCode);
    recentLinks.unshift({
      shortCode: linkData.shortCode,
      shortUrl: linkData.shortUrl,
      longUrl: linkData.longUrl,
      clicks: linkData.clicks || 0,
      createdAt: linkData.createdAt || new Date().toISOString()
    });
    if (recentLinks.length > 25) recentLinks.pop();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recentLinks));
    } catch {}
    renderRecentLinks();
  }

  function renderRecentLinks() {
    recentCountBadge.textContent = String(recentLinks.length);

    linksList.querySelectorAll('.link-row').forEach((row) => row.remove());

    if (recentLinks.length === 0) {
      emptyState.hidden = false;
      recentTabActions.hidden = true;
      return;
    }

    emptyState.hidden = true;
    recentTabActions.hidden = false;

    recentLinks.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'link-row';
      const createdDate = new Date(item.createdAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });

      const info = document.createElement('div');
      info.className = 'link-info';

      const topLine = document.createElement('div');
      topLine.className = 'link-top-line';

      const shortLink = document.createElement('a');
      shortLink.href = item.shortUrl;
      shortLink.target = '_blank';
      shortLink.rel = 'noopener noreferrer';
      shortLink.className = 'link-short-url';
      shortLink.textContent = item.shortUrl;

      const dateSpan = document.createElement('span');
      dateSpan.className = 'link-date';
      dateSpan.textContent = createdDate;

      topLine.append(shortLink, dateSpan);

      const longDiv = document.createElement('div');
      longDiv.className = 'link-long-url';
      longDiv.title = item.longUrl;
      longDiv.textContent = item.longUrl;

      info.append(topLine, longDiv);

      const metrics = document.createElement('div');
      metrics.className = 'link-metrics';

      const clicksNum = document.createElement('span');
      clicksNum.className = 'clicks-num';
      clicksNum.title = 'Total visits recorded';
      clicksNum.textContent = `${item.clicks || 0} clicks`;

      const actions = document.createElement('div');
      actions.className = 'link-row-actions';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'row-icon-btn';
      copyBtn.title = 'Copy short link';
      copyBtn.setAttribute('aria-label', `Copy short link ${item.shortCode}`);
      copyBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
      copyBtn.addEventListener('click', async () => {
        const ok = await copyToClipboard(item.shortUrl);
        setStatusMessage(formFeedback, ok ? `Copied ${item.shortUrl}` : 'Could not access clipboard.', !ok);
      });

      const qrBtn = document.createElement('button');
      qrBtn.type = 'button';
      qrBtn.className = 'row-icon-btn';
      qrBtn.title = 'Show QR code in workbench';
      qrBtn.setAttribute('aria-label', `Show QR code for ${item.shortCode}`);
      qrBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>';
      qrBtn.addEventListener('click', () => {
        showResult(item);
        setStatusMessage(formFeedback, `Loaded ${item.shortCode} and its QR preview.`);
      });

      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className = 'row-icon-btn';
      inspectBtn.title = 'Inspect full stats';
      inspectBtn.setAttribute('aria-label', `Inspect stats for ${item.shortCode}`);
      inspectBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>';
      inspectBtn.addEventListener('click', () => {
        lookupInput.value = item.shortCode;
        fetchAndDisplayStats(item.shortCode);
        document.getElementById('inspector')?.scrollIntoView({ behavior: 'auto' });
      });

      actions.append(copyBtn, qrBtn, inspectBtn);
      metrics.append(clicksNum, actions);
      row.append(info, metrics);
      linksList.appendChild(row);
    });
  }

  shortenForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    longUrlInput.removeAttribute('aria-invalid');
    setStatusMessage(formFeedback, '');

    const longUrl = longUrlInput.value.trim();
    if (!longUrl) {
      longUrlInput.setAttribute('aria-invalid', 'true');
      setStatusMessage(formFeedback, 'Enter an http or https URL to shorten.', true);
      longUrlInput.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating...';

    try {
      const response = await fetch('/api/shorten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ longUrl })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Provide a valid http(s) URL.');
      }

      showResult(data);
      saveRecentLink({
        shortCode: data.shortCode,
        shortUrl: data.shortUrl,
        longUrl: data.longUrl,
        clicks: 0
      });
      setStatusMessage(formFeedback, `Short URL ready: ${data.shortUrl}`);
    } catch (err) {
      longUrlInput.setAttribute('aria-invalid', 'true');
      setStatusMessage(formFeedback, err.message || 'Could not shorten that URL.', true);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Add short link';
    }
  });

  pasteBtn.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        longUrlInput.value = text.trim();
        longUrlInput.removeAttribute('aria-invalid');
        setStatusMessage(formFeedback, 'Pasted URL from clipboard.');
      }
    } catch {
      longUrlInput.focus();
    }
  });

  copyShortBtn.addEventListener('click', async () => {
    if (!currentActiveUrl) return;
    const ok = await copyToClipboard(currentActiveUrl);
    if (ok) {
      copyBtnText.textContent = 'Copied';
      setStatusMessage(formFeedback, `Copied ${currentActiveUrl}`);
      setTimeout(() => { copyBtnText.textContent = 'Get link'; }, 1800);
    } else {
      setStatusMessage(formFeedback, 'Could not access clipboard.', true);
    }
  });

  viewStatsBtn.addEventListener('click', () => {
    if (!currentActiveCode) return;
    lookupInput.value = currentActiveCode;
    fetchAndDisplayStats(currentActiveCode);
    document.getElementById('inspector')?.scrollIntoView({ behavior: 'auto' });
  });

  downloadQrBtn.addEventListener('click', () => {
    const canvas = qrCodeWrapper.querySelector('canvas');
    const img = qrCodeWrapper.querySelector('img');
    if (canvas) {
      const link = document.createElement('a');
      link.download = `qr-${currentActiveCode || 'link'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      setStatusMessage(formFeedback, `Downloaded qr-${currentActiveCode || 'link'}.png`);
    } else if (img && img.src) {
      const link = document.createElement('a');
      link.download = `qr-${currentActiveCode || 'link'}.png`;
      link.href = img.src;
      link.click();
      setStatusMessage(formFeedback, `Downloaded qr-${currentActiveCode || 'link'}.png`);
    }
  });

  lookupForm.addEventListener('submit', (e) => {
    e.preventDefault();
    lookupInput.removeAttribute('aria-invalid');
    const val = lookupInput.value.trim();
    if (!val) {
      lookupInput.setAttribute('aria-invalid', 'true');
      setStatusMessage(lookupStatus, 'Enter a 7-character code or full short URL.', true);
      lookupInput.focus();
      return;
    }

    let code = val;
    try {
      if (val.startsWith('http://') || val.startsWith('https://')) {
        const u = new URL(val);
        const parts = u.pathname.split('/').filter(Boolean);
        code = parts[parts.length - 1] || val;
      }
    } catch {}

    fetchAndDisplayStats(code);
  });

  async function fetchAndDisplayStats(code) {
    setStatusMessage(lookupStatus, 'Fetching stats...');

    try {
      const res = await fetch(`/api/stats/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Short URL not found.');
      }

      statClicksCount.textContent = String(data.clicks ?? 0);
      statShortCode.textContent = data.shortCode;

      const created = new Date(data.createdAt);
      statCreatedAt.textContent = isNaN(created) ? 'Unknown' : created.toLocaleDateString();
      statRelativeTime.textContent = isNaN(created) ? '' : getRelativeTime(created);

      statDestUrl.textContent = data.longUrl;
      statDestLink.href = data.longUrl;
      statDestLink.hidden = false;
      if (statJsonPreview) {
        statJsonPreview.textContent = JSON.stringify(data, null, 2);
      }

      const match = recentLinks.find((l) => l.shortCode === data.shortCode);
      if (match) {
        match.clicks = data.clicks;
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(recentLinks)); } catch {}
        renderRecentLinks();
      }

      setStatusMessage(lookupStatus, `Loaded stats for ${data.shortCode}.`);
    } catch (err) {
      lookupInput.setAttribute('aria-invalid', 'true');
      setStatusMessage(lookupStatus, err.message || 'Could not fetch stats.', true);
    }
  }

  function getRelativeTime(date) {
    const diffSeconds = Math.round((new Date() - date) / 1000);
    if (diffSeconds < 60) return 'Just now';
    const diffMinutes = Math.round(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.round(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.round(diffHours / 24);
    return `${diffDays}d ago`;
  }

  refreshRecentBtn.addEventListener('click', async () => {
    if (recentLinks.length === 0) return;
    refreshRecentBtn.disabled = true;
    setStatusMessage(formFeedback, 'Refreshing click counts...');

    let updatedCount = 0;
    await Promise.all(
      recentLinks.map(async (item) => {
        try {
          const res = await fetch(`/api/stats/${encodeURIComponent(item.shortCode)}`);
          if (res.ok) {
            const data = await res.json();
            item.clicks = data.clicks;
            updatedCount++;
          }
        } catch {}
      })
    );

    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(recentLinks)); } catch {}
    renderRecentLinks();
    refreshRecentBtn.disabled = false;
    setStatusMessage(formFeedback, `Updated clicks for ${updatedCount} links.`);
  });

  clearRecentBtn.addEventListener('click', () => {
    recentLinks = [];
    localStorage.removeItem(STORAGE_KEY);
    renderRecentLinks();
    setStatusMessage(formFeedback, 'Cleared saved browser link history.');
  });

  loadRecentLinks();
  checkBackendHealth();
  setInterval(checkBackendHealth, 30000);
})();
