"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  const episodeList = document.getElementById("episode-list");
  if (!episodeList) return;

  // SUPABASE CONNECTION
  const config = window.ASTRION_CONFIG;

  if (!config || !window.supabase) {
    episodeList.textContent = "Unable to connect to ASTRION servers.";
    return;
  }

  const db = window.supabase.createClient(
    config.SUPABASE_URL,
    config.SUPABASE_KEY
  );

  episodeList.textContent = "Loading ASTRION episodes...";

  // READER STYLES
  const styles = document.createElement("style");

  styles.textContent = `
    .episode-card {
      cursor: pointer;
    }

    .episode-cover {
      width: 100%;
      display: block;
      aspect-ratio: 3 / 4;
      object-fit: cover;
      border-radius: 12px;
      margin-bottom: 12px;
      background: #171225;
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
      padding: 10px 16px;
      background: #171225;
      border-bottom: 1px solid #49385e;
    }

    .astrion-reader-title {
      font-weight: bold;
      font-size: 14px;
    }

    .astrion-reader-close {
      background: #8754d5;
      color: white;
      border: 0;
      border-radius: 8px;
      padding: 10px 16px;
      font-weight: bold;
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

    .astrion-reader-status {
      padding: 20px;
      color: #c9a5ff;
    }
  `;

  document.head.appendChild(styles);

  // LOAD PDF.JS
  function loadPDFLibrary() {
    return new Promise((resolve, reject) => {
      if (window.pdfjsLib) {
        resolve();
        return;
      }

      const script = document.createElement("script");

      script.src =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";

      script.onload = resolve;
      script.onerror = () => reject(
        new Error("PDF reader library could not load.")
      );

      document.head.appendChild(script);
    });
  }

  // OPEN VERTICAL PDF READER
  async function openReader(episode, pdfUrl) {
    const reader = document.createElement("div");
    reader.className = "astrion-reader";

    const header = document.createElement("div");
    header.className = "astrion-reader-header";

    const heading = document.createElement("div");
    heading.className = "astrion-reader-title";
    heading.textContent =
      `EP ${String(episode.episode_number).padStart(3, "0")} — ${episode.title}`;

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

    function closeReader() {
      reader.remove();
      document.body.style.overflow = "";
    }

    close.addEventListener("click", closeReader);

    try {
      await loadPDFLibrary();

      pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

      const pdf = await pdfjsLib.getDocument(pdfUrl).promise;

      pages.innerHTML = "";

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        if (!reader.isConnected) return;

        const page = await pdf.getPage(pageNumber);

        const baseViewport = page.getViewport({ scale: 1 });

        const scale = Math.min(
          pages.clientWidth / baseViewport.width,
          2
        );

        const viewport = page.getViewport({ scale });

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(viewport.width * pixelRatio);
        canvas.height = Math.floor(viewport.height * pixelRatio);

        canvas.style.width = "100%";
        canvas.style.height = "auto";

        await page.render({
          canvasContext: context,
          viewport,
          transform: [pixelRatio, 0, 0, pixelRatio, 0, 0]
        }).promise;

        pages.appendChild(canvas);
      }

    } catch (error) {
      console.error("ASTRION reader error:", error);

      status.textContent =
        "Could not open this comic. Please check your internet connection.";

      pages.appendChild(status);
    }
  }

  // LOAD PUBLISHED EPISODES
  try {
    const { data, error } = await db
      .from("episodes")
      .select("*")
      .eq("is_published", true)
      .order("episode_number", { ascending: true });

    if (error) throw error;

    if (!data || data.length === 0) {
      episodeList.innerHTML = `
        <div class="empty-state">
          <span>✦</span>
          <h3>Something legendary is coming.</h3>
          <p>Our first ASTRION comic episodes are being prepared.</p>
        </div>
      `;
      return;
    }

    episodeList.innerHTML = "";

    data.forEach(episode => {
      const card = document.createElement("article");
      card.className = "episode-card";

      const title = document.createElement("h3");
      title.textContent =
        `EP ${String(episode.episode_number).padStart(3, "0")} — ${episode.title}`;

      const description = document.createElement("p");
      description.textContent =
        `Saga ${episode.saga_number} • Arc ${episode.arc_number}`;

      if (episode.cover_path) {
        const { data: coverData } = db.storage
          .from("astrion-episodes")
          .getPublicUrl(episode.cover_path);

        const cover = document.createElement("img");
        cover.className = "episode-cover";
        cover.src = coverData.publicUrl;
        cover.alt = episode.title;
        cover.loading = "lazy";

        card.appendChild(cover);
      }

      const readLabel = document.createElement("p");
      readLabel.textContent = "READ COMIC →";

      card.append(title, description, readLabel);

      card.addEventListener("click", () => {
        const { data: pdfData } = db.storage
          .from("astrion-episodes")
          .getPublicUrl(episode.pdf_path);

        openReader(episode, pdfData.publicUrl);
      });

      episodeList.appendChild(card);
    });

  } catch (error) {
    console.error("ASTRION episode loading error:", error);

    episodeList.textContent =
      "Unable to load episodes. Please refresh the page.";
  }
});
