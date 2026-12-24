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

  episodeList.textContent = "Loading ASTRION library...";

  // =====================================
  // ASTRION LIBRARY AND READER STYLES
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

    @media(max-width:380px) {
      .episode-number-grid {
        grid-template-columns: repeat(3,minmax(0,1fr));
      }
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
  `;

  document.head.appendChild(styles);

  // =====================================
  // IMAGE LOADING OPTIMIZATION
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
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
        return;
      }

      const script = document.createElement("script");

      script.dataset.astrionPdf = "true";
      script.src =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";

      script.onload = resolve;
      script.onerror = () =>
        reject(new Error("PDF reader library could not load."));

      document.head.appendChild(script);
    });
  }

  // =====================================
  // COMIC READER
  // =====================================

  async function openReader(episode, pdfUrl) {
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
    }

    close.addEventListener("click", closeReader);

    try {
      await loadPDFLibrary();

      if (closed) return;

      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

      const pdf = await window.pdfjsLib.getDocument(pdfUrl).promise;

      if (closed) return;

      pages.innerHTML = "";

      const placeholders = [];

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const placeholder = document.createElement("div");

        placeholder.className = "astrion-page-placeholder";
        placeholder.dataset.page = pageNumber;

        pages.appendChild(placeholder);
        placeholders.push(placeholder);
      }

      async function renderPage(placeholder) {
        if (closed || !placeholder.isConnected) return;
        if (placeholder.dataset.loading === "true") return;

        placeholder.dataset.loading = "true";

        try {
          const pageNumber = Number(placeholder.dataset.page);
          const page = await pdf.getPage(pageNumber);

          if (closed || !placeholder.isConnected) {
            page.cleanup();
            return;
          }

          const baseViewport = page.getViewport({ scale: 1 });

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

          canvas.width = Math.floor(viewport.width * pixelRatio);
          canvas.height = Math.floor(viewport.height * pixelRatio);

          canvas.style.width = "100%";
          canvas.style.height = "auto";

          await page.render({
            canvasContext: context,
            viewport,
            transform: [
              pixelRatio, 0, 0, pixelRatio, 0, 0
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
            placeholder.textContent = "Unable to load this page.";
            placeholder.style.color = "#c9a5ff";
            placeholder.style.padding = "20px";
            placeholder.style.aspectRatio = "auto";
          }
        }
      }

      // Render first page immediately.
      if (placeholders.length > 0) {
        await renderPage(placeholders[0]);
      }

      if (closed) return;

      status.remove();

      // Render nearby pages as the reader scrolls.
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
  // CREATE LIBRARY
  // =====================================

  const library = document.createElement("div");
  library.className = "astrion-library";

  episodeList.innerHTML = "";
  episodeList.appendChild(library);

  let episodes = [];
  let currentView = "sagas";
  let selectedSaga = null;
  let selectedSeason = null;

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
    )].sort((a,b) => a-b);
  }

  function getArcs(saga, season) {
    return [...new Set(
      episodes
        .filter(ep =>
          Number(ep.saga_number) === saga &&
          (Number(ep.season_number) || 1) === season
        )
        .map(ep => Number(ep.arc_number))
    )].sort((a,b) => a-b);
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
  // SHOW SAGAS
  // =====================================

  function renderSagas() {
    currentView = "sagas";
    library.innerHTML = "";

    createHeading(
      "ASTRION COMIC LIBRARY",
      "Choose a saga to explore the universe."
    );

    const sagas = [...new Set(
      episodes.map(ep => Number(ep.saga_number) || 1)
    )].sort((a,b) => a-b);

    sagas.forEach(saga => {
      const count = episodes.filter(
        ep => (Number(ep.saga_number) || 1) === saga
      ).length;

      library.appendChild(
        createFolder(
          "✦",
          `SAGA ${String(saga).padStart(2,"0")}`,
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
      `SAGA ${String(saga).padStart(2,"0")}`,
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
          `SEASON ${String(season).padStart(2,"0")}`,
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
      `SEASON ${String(season).padStart(2,"0")}`,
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
          `ARC ${String(arc).padStart(2,"0")}`,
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
      `ARC ${String(arc).padStart(2,"0")}`,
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
      .sort((a,b) =>
        Number(a.episode_number) - Number(b.episode_number)
      );

    arcEpisodes.forEach(episode => {
      const button = document.createElement("button");
      button.className = "episode-number-box";

      const number = document.createElement("strong");
      number.textContent =
        String(episode.episode_number).padStart(3,"0");

      const label = document.createElement("span");
      label.textContent = "EPISODE";

      button.append(number,label);

      button.addEventListener("click", () => {
        if (!episode.pdf_path) {
          alert("Comic PDF is not available yet.");
          return;
        }

        const { data } = db.storage
          .from("astrion-episodes")
          .getPublicUrl(episode.pdf_path);

        openReader(episode,data.publicUrl);
      });

      grid.appendChild(button);
    });

    if (arcEpisodes.length === 0) {
      const empty = document.createElement("p");
      empty.className = "library-empty";
      empty.textContent = "No published episodes in this arc yet.";
      library.appendChild(empty);
    } else {
      library.appendChild(grid);
    }
  }

  // =====================================
  // LOAD PUBLISHED EPISODES
  // =====================================

  try {
    const { data, error } = await db
      .from("episodes")
      .select("*")
      .eq("is_published",true)
      .order("episode_number",{ascending:true});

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

    renderSagas();

  } catch (error) {
    console.error("ASTRION episode loading error:",error);

    library.textContent =
      "Unable to load episodes. Please refresh the page.";
  }
});
