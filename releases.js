// Read public GitHub releases. No build step, API key or version pinned in the page.
(() => {
  const repository = "NhinQuanhLanCuoi9999/ac1-vi";
  const base = "https://github.com/" + repository + "/releases";
  const api = "https://api.github.com/repos/" + repository + "/releases";
  const cacheKey = repository + ":release-info:1";
  const ttl = 10 * 60 * 1000;
  const count = document.querySelector("#total");
  const links = document.querySelectorAll("[data-installer]");
  const filename = document.querySelector("[data-filename]");
  const defaultName = filename.textContent;
  const formatCount = new Intl.NumberFormat("vi-VN");
  const formatSize = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
  const isInstaller = asset => asset.state === "uploaded" && /\.exe$/i.test(asset.name);

  function readCache() {
    try { return JSON.parse(localStorage.getItem(cacheKey)) || {}; }
    catch { return {}; }
  }

  function renderRelease(info) {
    const name = info.name;
    const target = name ? base + "/latest/download/" + encodeURIComponent(name) : base + "/latest";
    for (const link of links) {
      link.href = target;
      const version = link.querySelector("[data-version]");
      version.textContent = info.tag;
      version.hidden = !info.tag;
    }
    filename.textContent = name || "bộ cài .exe";
    const size = document.querySelector("[data-size]");
    size.hidden = !info.bytes;
    size.textContent = info.bytes ? formatSize.format(info.bytes / 1048576) + " MB" : "";
  }

  function renderCount(total) {
    count.textContent = Number.isFinite(total) ? formatCount.format(total) : "—";
    count.parentElement.parentElement.title = Number.isFinite(total)
      ? "Tổng lượt tải bộ cài qua các phiên bản"
      : "Chưa lấy được số lượt tải. Xem các bản phát hành trên GitHub";
  }

  async function request(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, { signal: controller.signal, credentials: "omit" });
      if (!response.ok) throw new Error("GitHub " + response.status);
      return { data: await response.json(), links: response.headers.get("Link") || "" };
    } finally {
      clearTimeout(timer);
    }
  }

  // /latest respects GitHub's choice of the stable release, including manual promotions.
  function summarize(release) {
    const files = release.assets.filter(isInstaller);
    const file = files.find(asset => asset.name === defaultName)
      || files.find(asset => /setup|installer/i.test(asset.name)) || files[0];
    return { tag: release.tag_name, name: file?.name, bytes: file?.size };
  }

  async function history() {
    let total = 0;
    let firstStable;
    let page = 1;
    let next;
    do {
      const { data, links } = await request(api + "?per_page=100&page=" + page);
      for (const release of data) {
        if (release.draft) continue;
        if (!firstStable && !release.prerelease) firstStable = release;
        for (const asset of release.assets) {
          if (isInstaller(asset)) total += asset.download_count;
        }
      }
      next = links.includes('rel="next"');
      page++;
    } while (next);
    return { total, firstStable };
  }

  const saved = readCache();
  if (saved.release) renderRelease(saved.release);
  if (Number.isFinite(saved.total)) renderCount(saved.total);

  let loading = false;
  let checked = saved.checked || 0;
  async function refresh() {
    if (loading || Date.now() - checked < ttl || document.hidden) return;
    loading = true;
    const [latest, all] = await Promise.allSettled([
      request(api + "/latest").then(({data}) => {
        saved.release = summarize(data);
        renderRelease(saved.release);
      }),
      history().then(({ total, firstStable }) => {
        saved.total = total;
        renderCount(total);
        return firstStable;
      })
    ]);
    if (latest.status === "rejected" && all.value) {
      saved.release = summarize(all.value);
      renderRelease(saved.release);
    }
    if (all.status === "rejected") renderCount(saved.total);

    checked = Date.now();
    saved.checked = latest.status === "fulfilled" && all.status === "fulfilled" ? checked : 0;
    try { localStorage.setItem(cacheKey, JSON.stringify(saved)); } catch { /* Storage is optional. */ }
    loading = false;
  }

  refresh();
  window.addEventListener("online", () => { checked = 0; refresh(); });
  document.addEventListener("visibilitychange", refresh);
  setInterval(refresh, ttl);
})();
