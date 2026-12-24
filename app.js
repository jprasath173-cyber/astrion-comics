"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  const episodeList = document.getElementById("episode-list");
  if (!episodeList) return;

  const config = window.ASTRION_CONFIG;

  if (!config || !window.supabase) {
    episodeList.textContent = "Unable to connect to ASTRION servers.";
    return;
  }

  const db = window.supabase.createClient(
    config.SUPABASE_URL,
    config.SUPABASE_KEY
  );

  const HISTORY_KEY = "astrion_recently_read";
  const MAX_RECENT = 5;

  episodeList.textContent = "Loading ASTRION library...";

  // =====================================
  // STYLES
  // =====================================

  const styles = document.createElement("style");

  styles.textContent = `
    .astrion-library {
      color: white;
      width: 100%;
    }

    .astrion-library button {
      font-family: inherit;
    }

    .library-heading {
      font-size: 23px;
      font-weight: 800;
      margin: 12px 0 6px;
      color: #d7baff;
    }

    .library-subtitle {
      color: #c2b4d4;
      font-size: 13px;
      margin-bottom: 22px;
    }

    .library-back {
      background: #211735;
      color: #d8c4ff;
      border: 1px solid #63458c;
      border-radius: 9px;
      padding: 10px 16px;
      margin-bottom: 18px;
      cursor: pointer;
    }

    .library-folder {
      background: rgba(20,13,36,.55);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      border: 1px solid #70528f;
      border-radius: 15px;
      padding: 18px;
      margin-bottom: 14px;
      cursor: pointer;
      color: white;
      width: 100%;
      text-align: left;
      transition: .2s;
    }

    .library-folder:active,
    .episode-number-box:active {
      transform: scale(.97);
    }

    .library-folder h3 {
      margin: 0 0 7px;
      font-size: 17px;
      color: #e0ccff;
    }

    .library-folder p {
      margin: 0;
      color: #c2b4d4;
      font-size: 12px;
    }

    .library-folder .folder-icon {
      font-size: 25px;
      margin-bottom: 10px;
      display: block;
    }

    .episode-number-grid {
      display: grid;
      grid-template-columns: repeat(4,minmax(0,1fr));
      gap: 10px;
      margin-top: 15px;
    }

    .episode-number-box {
      min-width: 0;
      min-height: 75px;
      background: rgba(20,13,36,.55);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      border: 1px solid #70528f;
      border-radius: 12px;
      color: white;
      cursor: pointer;
      padding: 9px 3px;
      text-align: center;
    }

    .episode-number-box strong {
      display: block;
      color: #d7baff;
      font-size: 20px;
    }

    .episode-number-box span {
      display: block;
      color: #c2b4d4;
      font-size: 9px;
      margin-top: 5px;
      overflow-wrap: anywhere;
    }

    .library-empty {
      color: #b9a9ca;
      text-align: center;
      padding: 25px 10px;
    }

    /* EPISODE SEARCH */

    .astrion-search {
      margin: 18px 0 22px;
    }

    .astrion-search input {
      width: 100%;
      padding: 15px 17px;
      border-radius: 12px;
      border: 1px solid #70528f;
      background: rgba(20,13,36,.85);
      color: white;
      font-size: 15px;
      outline: none;
    }

    .astrion-search input:focus {
      border-color: #c9a5ff;
      box-shadow: 0 0 0 2px rgba(201,165,255,.12);
    }

    .astrion-search input::placeholder {
      color: #a998bc;
    }

    #episode-search-status {
      color: #b9a9ca;
      font-size: 12px;
      margin: 9px 3px 0;
    }

    .episode-search-result {
      width: 100%;
      display: block;
      padding: 16px;
      margin: 10px 0;
      text-align: left;
      background: rgba(35,23,55,.85);
      color: white;
      border: 1px solid #70528f;
      border-radius: 12px;
      cursor: pointer;
    }

    .episode-search-result:active {
      transform: scale(.98);
    }

    .episode-search-result strong {
      display: block;
      color: #e0ccff;
      font-size: 15px;
    }

    .episode-search-result span {
      display: block;
      margin-top: 8px;
      color: #b9a9ca;
      font-size: 11px;
    }

    .recent-section {
      margin: 22px 0 28px;
    }

    .recent-card {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 15px;
      margin-bottom: 10px;
      text-align: left;
      color: white;
      background: rgba(20,13,36,.65);
      border: 1px solid #70528f;
      border-radius: 13px;
      cursor: pointer;
    }

    .recent-number {
      min-width: 55px;
      height: 55px;
      display: grid;
      place-items: center;
      border-radius: 10px;
      background: #281b40;
      color: #d7baff;
      font-weight: 800;
      font-size: 17px;
    }

    .recent-details {
      min-width: 0;
    }

    .recent-details strong {
      display: block;
      font-size: 14px;
      overflow-wrap: anywhere;
    }

    .recent-details span {
      display: block;
      color: #b9a9ca;
      font-size: 11px;
      margin-top: 5px;
    }

    .astrion-reader {
      position: fixed;
      inset: 0;
      z-index: 99999;
      background: #090713;
      color: white;
      display: flex;
      flex-direction: column;
    }

    .astrion-reader-header {
      min-height: 58px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 16px;
      background: #171225;
      border-bottom: 1px solid #49385e;
    }

    .astrion-reader-title {
      font-weight: bold;
      font-size: 13px;
      overflow-wrap: anywhere;
    }

    .astrion-reader-close {
      background: #8754d5;
      color: white;
      border: 0;
      border-radius: 8px;
      padding: 10px 16px;
      font-weight: bold;
      cursor: pointer;
      flex-shrink: 0;
    }

    .astrion-reader-pages {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      text-align: center;
      padding: 12px 0;
      overscroll-behavior: contain;
    }

    .astrion-reader-pages canvas {
      display: block;
      width: 100%;
      max-width: 850px;
      height: auto;
      margin: 0 auto 12px;
      background: white;
    }

    .astrion-page-placeholder {
      width: 100%;
      max-width: 850px;
      aspect-ratio: .707;
      margin: 0 auto 12px;
      background: #171225;
      border: 1px solid #49385e;
    }

    .astrion-reader-status {
      padding: 20px;
      color: #c9a5ff;
    }

    .reader-navigation {
      max-width: 850px;
      margin: 25px auto 15px;
      padding: 20px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-top: 1px solid #49385e;
      width: 100%;
      box-sizing: border-box;
    }

    .reader-navigation button {
      flex: 1;
      min-width: 0;
      padding: 14px 8px;
      border: 1px solid #8054ae;
      border-radius: 10px;
      background: #211735;
      color: white;
      font-size: 12px;
      font-weight: bold;
      cursor: pointer;
    }

    .reader-navigation button:disabled {
      opacity: .35;
      cursor: not-allowed;
    }

    .reader-navigation-label {
      color: #c9a5ff;
      font-size: 10px;
      max-width: 90px;
      overflow-wrap: anywhere;
    }

    @media(max-width:380px) {
      .episode-number-grid {
        grid-template-columns: repeat(3,minmax(0,1fr));
      }

      .reader-navigation button {
        font-size: 10px;
      }
    }
  `;

  document.head.appendChild(styles);

  // =====================================
  // RECENTLY READ STORAGE
  // =====================================

  function getHistory() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(HISTORY_KEY) || "[]"
      );

      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveHistory(episode) {
    const key = String(
      episode.id ?? episode.episode_number
    );

    let history = getHistory();

    history = history.filter(
      item => String(item.key) !== key
    );

    history.unshift({
      key,
      episode_number: Number(episode.episode_number)
    });

    history = history.slice(0, MAX_RECENT);

    try {
      localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(history)
      );
    } catch (error) {
      console.warn("Could not save reading history:", error);
    }
  }

  // =====================================
  // IMAGE OPTIMIZATION
  // =====================================

  function optimizeImages(root = document) {
    const images = [];

    if (root instanceof HTMLImageElement) {
      images.push(root);
    }

    if (root.querySelectorAll) {
      images.push(...root.querySelectorAll("img"));
    }

    images.forEach(img => {
      if (img.dataset.astrionOptimized) return;

      img.dataset.astrionOptimized = "true";
      img.decoding = "async";

      const important = img.closest(
        ".anime-banner, .folder-art"
      );

      if (important) {
        img.loading = "eager";
        img.fetchPriority = "high";
      } else {
        img.loading = "lazy";
        img.fetchPriority = "low";
      }
    });
  }

  optimizeImages();

  const imageObserver = new MutationObserver(records => {
    records.forEach(record => {
      record.addedNodes.forEach(node => {
        if (node.nodeType === 1) {
          optimizeImages(node);
        }
      });
    });
  });

  imageObserver.observe(document.body, {
    childList: true,
    subtree: true
  });

  // =====================================
  // LOAD PDF.JS
  // =====================================

  function loadPDFLibrary() {
    return new Promise((resolve, reject) => {
      if (window.pdfjsLib) {
        resolve();
        return;
      }

      const existing = document.querySelector(
        'script[data-astrion-pdf]'
      );

      if (existing) {
        if (existing.dataset.loaded === "true") {
          resolve();
          return;
        }

        existing.addEventListener("load", resolve, {
          once: true
        });

        existing.addEventListener("error", reject, {
          once: true
        });

        return;
      }

      const script = document.createElement("script");

      script.dataset.astrionPdf = "true";
      script.src =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";

      script.onload = () => {
        script.dataset.loaded = "true";
        resolve();
      };

      script.onerror = () =>
        reject(new Error("PDF reader library could not load."));

      document.head.appendChild(script);
    });
  }

  // =====================================
  // LIBRARY VARIABLES
  // =====================================

  const library = document.createElement("div");
  library.className = "astrion-library";

  episodeList.innerHTML = "";
  episodeList.appendChild(library);

  let episodes = [];
  let currentView = "sagas";
  let selectedSaga = null;
  let selectedSeason = null;

  // =====================================
  // EPISODE ORDER
  // =====================================

  function getOrderedEpisodes() {
    return [...episodes].sort((a, b) =>
      Number(a.episode_number) -
      Number(b.episode_number)
    );
  }

  function getEpisodeIndex(episode) {
    return getOrderedEpisodes().findIndex(ep =>
      String(ep.id ?? ep.episode_number) ===
      String(episode.id ?? episode.episode_number)
    );
  }

  // =====================================
  // OPEN EPISODE
  // =====================================

  function openEpisode(episode) {
    if (!episode || !episode.pdf_path) {
      alert("Comic PDF is not available yet.");
      return;
    }

    const { data, error } = db.storage
      .from("astrion-episodes")
      .getPublicUrl(episode.pdf_path);

    if (error || !data || !data.publicUrl) {
      alert("Could not find this comic PDF.");
      return;
    }

    saveHistory(episode);

    openReader(episode, data.publicUrl);
  }

  // =====================================
  // COMIC READER
  // =====================================

  async function openReader(episode, pdfUrl) {
    const orderedEpisodes = getOrderedEpisodes();
    const episodeIndex = getEpisodeIndex(episode);

    const previousEpisode =
      episodeIndex > 0
        ? orderedEpisodes[episodeIndex - 1]
        : null;

    const nextEpisode =
      episodeIndex >= 0 &&
      episodeIndex < orderedEpisodes.length - 1
        ? orderedEpisodes[episodeIndex + 1]
        : null;

    const reader = document.createElement("div");
    reader.className = "astrion-reader";

    const header = document.createElement("div");
    header.className = "astrion-reader-header";

    const heading = document.createElement("div");
    heading.className = "astrion-reader-title";
    heading.textContent =
      `EP ${String(episode.episode_number).padStart(3,"0")} — ${episode.title}`;

    const close = document.createElement("button");
    close.className = "astrion-reader-close";
    close.textContent = "CLOSE";

    const pages = document.createElement("div");
    pages.className = "astrion-reader-pages";

    const status = document.createElement("p");
    status.className = "astrion-reader-status";
    status.textContent = "Loading comic...";

    pages.appendChild(status);
    header.append(heading, close);
    reader.append(header, pages);

    document.body.appendChild(reader);
    document.body.style.overflow = "hidden";

    let observer = null;
    let closed = false;
    let renderQueue = Promise.resolve();

    function closeReader() {
      closed = true;

      if (observer) observer.disconnect();

      reader.remove();
      document.body.style.overflow = "";

      if (currentView === "sagas") {
        renderSagas();
      }
    }

    close.addEventListener("click", closeReader);

    try {
      await loadPDFLibrary();

      if (closed) return;

      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

      const pdf = await window.pdfjsLib
        .getDocument(pdfUrl).promise;

      if (closed) return;

      pages.innerHTML = "";

      const placeholders = [];

      for (
        let pageNumber = 1;
        pageNumber <= pdf.numPages;
        pageNumber++
      ) {
        const placeholder = document.createElement("div");

        placeholder.className = "astrion-page-placeholder";
        placeholder.dataset.page = pageNumber;

        pages.appendChild(placeholder);
        placeholders.push(placeholder);
      }

      // =====================================
      // RENDER PDF PAGES
      // =====================================

      async function renderPage(placeholder) {
        if (closed || !placeholder.isConnected) return;

        if (placeholder.dataset.loading === "true") return;

        placeholder.dataset.loading = "true";

        try {
          const pageNumber = Number(
            placeholder.dataset.page
          );

          const page = await pdf.getPage(pageNumber);

          if (closed || !placeholder.isConnected) {
            page.cleanup();
            return;
          }

          const baseViewport = page.getViewport({
            scale: 1
          });

          const availableWidth = Math.max(
            250,
            pages.clientWidth - 12
          );

          const scale = Math.min(
            availableWidth / baseViewport.width,
            1.5
          );

          const viewport = page.getViewport({ scale });

          const pixelRatio = Math.min(
            window.devicePixelRatio || 1,
            1.5
          );

          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");

          canvas.width = Math.floor(
            viewport.width * pixelRatio
          );

          canvas.height = Math.floor(
            viewport.height * pixelRatio
          );

          canvas.style.width = "100%";
          canvas.style.height = "auto";

          await page.render({
            canvasContext: context,
            viewport,
            transform: [
              pixelRatio, 0, 0,
              pixelRatio, 0, 0
            ]
          }).promise;

          if (closed || !placeholder.isConnected) {
            canvas.width = 0;
            canvas.height = 0;
            page.cleanup();
            return;
          }

          placeholder.replaceWith(canvas);
          page.cleanup();

        } catch (error) {
          console.error("ASTRION page error:", error);

          if (!closed && placeholder.isConnected) {
            placeholder.textContent =
              "Unable to load this page.";

            placeholder.style.color = "#c9a5ff";
            placeholder.style.padding = "20px";
            placeholder.style.aspectRatio = "auto";
          }
        }
      }

      // First page loads immediately.
      if (placeholders.length > 0) {
        await renderPage(placeholders[0]);
      }

      if (closed) return;

      status.remove();

      // =====================================
      // PREVIOUS / NEXT NAVIGATION
      // =====================================

      const navigation = document.createElement("div");
      navigation.className = "reader-navigation";

      const previousButton = document.createElement("button");
      previousButton.textContent = "← PREVIOUS";
      previousButton.disabled = !previousEpisode;

      const navigationLabel = document.createElement("div");
      navigationLabel.className = "reader-navigation-label";
      navigationLabel.textContent =
        `EP ${episode.episode_number}`;

      const nextButton = document.createElement("button");
      nextButton.textContent = "NEXT →";
      nextButton.disabled = !nextEpisode;

      previousButton.addEventListener("click", () => {
        if (!previousEpisode) return;

        closeReader();
        openEpisode(previousEpisode);
      });

      nextButton.addEventListener("click", () => {
        if (!nextEpisode) return;

        closeReader();
        openEpisode(nextEpisode);
      });

      navigation.append(
        previousButton,
        navigationLabel,
        nextButton
      );

      pages.appendChild(navigation);

      // =====================================
      // PROGRESSIVE PAGE LOADING
      // =====================================

      if ("IntersectionObserver" in window) {
        observer = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) return;

            const placeholder = entry.target;

            observer.unobserve(placeholder);

            renderQueue = renderQueue.then(() =>
              renderPage(placeholder)
            );
          });
        }, {
          root: pages,
          rootMargin: "900px 0px",
          threshold: 0.01
        });

        placeholders.slice(1).forEach(placeholder => {
          observer.observe(placeholder);
        });

      } else {
        for (const placeholder of placeholders.slice(1)) {
          if (closed) break;

          await renderPage(placeholder);
        }
      }

    } catch (error) {
      console.error("ASTRION reader error:", error);

      if (!closed) {
        pages.innerHTML = "";

        const message = document.createElement("p");
        message.className = "astrion-reader-status";
        message.textContent =
          "Could not open this comic. Please check your internet connection.";

        pages.appendChild(message);
      }
    }
  }

  // =====================================
  // LIBRARY HELPERS
  // =====================================

  function createFolder(icon, title, subtitle, onClick) {
    const button = document.createElement("button");
    button.className = "library-folder";

    const iconElement = document.createElement("span");
    iconElement.className = "folder-icon";
    iconElement.textContent = icon;

    const heading = document.createElement("h3");
    heading.textContent = title;

    const description = document.createElement("p");
    description.textContent = subtitle;

    button.append(iconElement, heading, description);
    button.addEventListener("click", onClick);

    return button;
  }

  function createHeading(title, subtitle) {
    const heading = document.createElement("h2");
    heading.className = "library-heading";
    heading.textContent = title;

    const description = document.createElement("p");
    description.className = "library-subtitle";
    description.textContent = subtitle;

    library.append(heading, description);
  }

  function getSeasons(saga) {
    return [...new Set(
      episodes
        .filter(ep => Number(ep.saga_number) === saga)
        .map(ep => Number(ep.season_number) || 1)
    )].sort((a, b) => a - b);
  }

  function getArcs(saga, season) {
    return [...new Set(
      episodes
        .filter(ep =>
          Number(ep.saga_number) === saga &&
          (Number(ep.season_number) || 1) === season
        )
        .map(ep => Number(ep.arc_number))
    )].sort((a, b) => a - b);
  }

  function showBackButton() {
    const back = document.createElement("button");
    back.className = "library-back";
    back.textContent = "← BACK";

    back.addEventListener("click", () => {
      if (currentView === "seasons") {
        renderSagas();
      } else if (currentView === "arcs") {
        renderSeasons(selectedSaga);
      } else if (currentView === "episodes") {
        renderArcs(selectedSaga, selectedSeason);
      }
    });

    library.appendChild(back);
  }

  // =====================================
  // RECENTLY READ SECTION
  // =====================================

  function renderRecentlyRead() {
    const history = getHistory();

    const recentEpisodes = history
      .map(item => episodes.find(ep =>
        String(ep.id ?? ep.episode_number) ===
        String(item.key)
      ))
      .filter(ep => ep && ep.pdf_path)
      .slice(0, MAX_RECENT);

    if (recentEpisodes.length === 0) return;

    const section = document.createElement("section");
    section.className = "recent-section";

    const heading = document.createElement("h2");
    heading.className = "library-heading";
    heading.textContent = "CONTINUE READING";

    const subtitle = document.createElement("p");
    subtitle.className = "library-subtitle";
    subtitle.textContent = "Pick up where you left off.";

    section.append(heading, subtitle);

    recentEpisodes.forEach(episode => {
      const button = document.createElement("button");
      button.className = "recent-card";

      const number = document.createElement("div");
      number.className = "recent-number";
      number.textContent =
        String(episode.episode_number).padStart(3, "0");

      const details = document.createElement("div");
      details.className = "recent-details";

      const title = document.createElement("strong");
      title.textContent = episode.title || "Untitled episode";

      const label = document.createElement("span");
      label.textContent =
        `EPISODE ${episode.episode_number} · CONTINUE READING`;

      details.append(title, label);
      button.append(number, details);

      button.addEventListener("click", () => {
        openEpisode(episode);
      });

      section.appendChild(button);
    });

    library.appendChild(section);
  }

  // =====================================
  // SHOW SAGAS
  // =====================================

  function renderSagas() {
    currentView = "sagas";
    library.innerHTML = "";

    createHeading(
      "ASTRION COMIC LIBRARY",
      "Choose a saga to explore the universe."
    );

    renderRecentlyRead();

    const sagas = [...new Set(
      episodes.map(ep => Number(ep.saga_number) || 1)
    )].sort((a, b) => a - b);

    sagas.forEach(saga => {
      const count = episodes.filter(
        ep => (Number(ep.saga_number) || 1) === saga
      ).length;

      library.appendChild(
        createFolder(
          "✦",
          `SAGA ${String(saga).padStart(2, "0")}`,
          `${count} published episodes`,
          () => {
            selectedSaga = saga;
            renderSeasons(saga);
          }
        )
      );
    });
  }

  // =====================================
  // SHOW SEASONS
  // =====================================

  function renderSeasons(saga) {
    currentView = "seasons";
    library.innerHTML = "";

    showBackButton();

    createHeading(
      `SAGA ${String(saga).padStart(2, "0")}`,
      "Choose a season."
    );

    getSeasons(saga).forEach(season => {
      const count = episodes.filter(ep =>
        (Number(ep.saga_number) || 1) === saga &&
        (Number(ep.season_number) || 1) === season
      ).length;

      library.appendChild(
        createFolder(
          "📁",
          `SEASON ${String(season).padStart(2, "0")}`,
          `${count} published episodes`,
          () => {
            selectedSeason = season;
            renderArcs(saga, season);
          }
        )
      );
    });
  }

  // =====================================
  // SHOW ARCS
  // =====================================

  function renderArcs(saga, season) {
    currentView = "arcs";
    library.innerHTML = "";

    showBackButton();

    createHeading(
      `SEASON ${String(season).padStart(2, "0")}`,
      "Choose an arc."
    );

    getArcs(saga, season).forEach(arc => {
      const count = episodes.filter(ep =>
        (Number(ep.saga_number) || 1) === saga &&
        (Number(ep.season_number) || 1) === season &&
        Number(ep.arc_number) === arc
      ).length;

      library.appendChild(
        createFolder(
          "📂",
          `ARC ${String(arc).padStart(2, "0")}`,
          `${count} published episodes`,
          () => renderEpisodes(saga, season, arc)
        )
      );
    });
  }

  // =====================================
  // SHOW EPISODES
  // =====================================

  function renderEpisodes(saga, season, arc) {
    currentView = "episodes";
    library.innerHTML = "";

    showBackButton();

    createHeading(
      `ARC ${String(arc).padStart(2, "0")}`,
      "Select an episode to open the comic."
    );

    const grid = document.createElement("div");
    grid.className = "episode-number-grid";

    const arcEpisodes = episodes
      .filter(ep =>
        (Number(ep.saga_number) || 1) === saga &&
        (Number(ep.season_number) || 1) === season &&
        Number(ep.arc_number) === arc
      )
      .sort((a, b) =>
        Number(a.episode_number) - Number(b.episode_number)
      );

    arcEpisodes.forEach(episode => {
      const button = document.createElement("button");
      button.className = "episode-number-box";

      const number = document.createElement("strong");
      number.textContent =
        String(episode.episode_number).padStart(3, "0");

      const label = document.createElement("span");
      label.textContent = "EPISODE";

      button.append(number, label);

      button.addEventListener("click", () => {
        openEpisode(episode);
      });

      grid.appendChild(button);
    });

    if (arcEpisodes.length === 0) {
      const empty = document.createElement("p");
      empty.className = "library-empty";
      empty.textContent =
        "No published episodes in this arc yet.";

      library.appendChild(empty);
    } else {
      library.appendChild(grid);
    }
  }

  // =====================================
  // GLOBAL EPISODE SEARCH
  // =====================================

  function renderSearchResults(query) {
    const status = document.getElementById(
      "episode-search-status"
    );

    library.innerHTML = "";
    currentView = "search";

    if (!/^\d+$/.test(query)) {
      if (status) {
        status.textContent =
          "Please enter a valid episode number.";
      }

      return;
    }

    const episodeNumber = Number(query);

    const matches = episodes
      .filter(ep =>
        Number(ep.episode_number) === episodeNumber
      )
      .sort((a, b) =>
        Number(a.saga_number) - Number(b.saga_number) ||
        Number(a.season_number) - Number(b.season_number) ||
        Number(a.arc_number) - Number(b.arc_number)
      );

    createHeading(
      "SEARCH RESULTS",
      `Results for episode ${episodeNumber}`
    );

    if (matches.length === 0) {
      if (status) {
        status.textContent =
          "No published episode found with that number.";
      }

      const empty = document.createElement("p");
      empty.className = "library-empty";
      empty.textContent =
        "This episode has not been published yet.";

      library.appendChild(empty);
      return;
    }

    if (status) {
      status.textContent =
        `${matches.length} matching episode(s) found.`;
    }

    matches.forEach(episode => {
      const button = document.createElement("button");
      button.className = "episode-search-result";

      const title = document.createElement("strong");
      title.textContent =
        `EP ${episode.episode_number} — ${episode.title || "Untitled"}`;

      const details = document.createElement("span");
      details.textContent =
        `SAGA ${episode.saga_number || 1} · ` +
        `SEASON ${episode.season_number || 1} · ` +
        `ARC ${episode.arc_number}`;

      button.append(title, details);

      button.addEventListener("click", () => {
        openEpisode(episode);
      });

      library.appendChild(button);
    });
  }

  function connectEpisodeSearch() {
    const searchInput = document.getElementById(
      "episode-search"
    );

    const status = document.getElementById(
      "episode-search-status"
    );

    if (!searchInput || !status) {
      console.warn("ASTRION episode search elements not found.");
      return;
    }

    searchInput.addEventListener("input", () => {
      const query = searchInput.value.trim();

      if (!query) {
        status.textContent =
          "Search across all published episodes.";

        renderSagas();
        return;
      }

      renderSearchResults(query);
    });
  }

  // =====================================
  // LOAD PUBLISHED EPISODES
  // =====================================

  try {
    const { data, error } = await db
      .from("episodes")
      .select("*")
      .eq("is_published", true)
      .order("episode_number", { ascending: true });

    if (error) throw error;

    episodes = data || [];

    if (episodes.length === 0) {
      library.innerHTML = `
        <div class="library-empty">
          <h3>Something legendary is coming.</h3>
          <p>ASTRION episodes are being prepared.</p>
        </div>
      `;

      return;
    }

    connectEpisodeSearch();
    renderSagas();

  } catch (error) {
    console.error("ASTRION episode loading error:", error);

    library.textContent =
      "EPISODE ERROR: " + (error.message || String(error));
  }
});
