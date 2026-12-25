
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

  let currentUser = null;
  let episodes = [];
  let currentView = "sagas";
  let selectedSaga = null;
  let selectedSeason = null;
  let dashboardRefreshStarted = false;
  let selectedChartEpisode = null;

  const ratingSummaries = new Map();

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
      min-height: 85px;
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

    .episode-rating-line {
      display: block;
      color: #e8c47a !important;
      font-size: 10px !important;
      margin-top: 6px;
    }

    .library-empty {
      color: #b9a9ca;
      text-align: center;
      padding: 25px 10px;
    }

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

    /* COMIC READER */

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

    /* RATING POPUP */

    .astrion-rating-overlay {
      position: fixed;
      inset: 0;
      z-index: 100002;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
      background: rgba(4,3,12,.88);
      backdrop-filter: blur(9px);
    }

    .astrion-rating-card {
      width: min(100%, 440px);
      max-height: 90vh;
      overflow-y: auto;
      text-align: center;
      padding: 25px 20px;
      border: 1px solid rgba(194,151,255,.55);
      border-radius: 22px;
      background: linear-gradient(145deg,#251638,#100d1d);
      box-shadow: 0 20px 80px rgba(0,0,0,.65);
    }

    .astrion-rating-mascots {
      display: block;
      width: 100%;
      max-width: 280px;
      height: 145px;
      object-fit: contain;
      margin: 0 auto 12px;
    }

    .astrion-rating-card h2 {
      color: #f1dcff;
      font-size: 21px;
      margin-bottom: 9px;
    }

    .astrion-rating-card p {
      color: #c5b4d8;
      font-size: 13px;
      line-height: 1.6;
    }

    .astrion-rating-stars {
      display: flex;
      justify-content: center;
      gap: 8px;
      margin: 22px 0 14px;
    }

    .astrion-rating-star {
      border: 0;
      background: transparent;
      color: #6e607d;
      font-size: 39px;
      line-height: 1;
      padding: 3px;
      cursor: pointer;
      transition: transform .15s, color .15s;
    }

    .astrion-rating-star.active {
      color: #f1c75c;
    }

    .astrion-rating-star:active {
      transform: scale(1.2);
    }

    .astrion-rating-message {
      min-height: 25px;
      margin: 8px 0 14px;
      color: #e8c47a !important;
      font-size: 13px !important;
    }

    .astrion-rating-close {
      border: 1px solid #8060a8;
      border-radius: 9px;
      padding: 10px 20px;
      color: white;
      background: #211735;
      cursor: pointer;
    }

    .astrion-rating-star:disabled {
      opacity: .5;
      cursor: wait;
    }

    /* RATING GRAPH */

    .rating-chart-scroll {
      width: 100%;
      overflow-x: auto;
      overflow-y: hidden;
      border: 1px solid rgba(181,140,255,.2);
      border-radius: 13px;
      background: rgba(12,9,23,.7);
      -webkit-overflow-scrolling: touch;
    }

    #rating-chart-canvas {
      display: block;
      max-width: none;
      height: 300px;
      cursor: crosshair;
      touch-action: pan-x pan-y;
    }

    .rating-chart-hint {
      color: #a998bc;
      font-size: 11px;
      margin: 9px 2px 16px;
    }

    .rating-chart-detail {
      margin: 15px 0 22px;
      padding: 17px;
      border: 1px solid #70528f;
      border-radius: 13px;
      background: rgba(25,17,42,.8);
    }

    .rating-chart-detail h3 {
      color: #e0ccff;
      font-size: 15px;
      margin: 0 0 9px;
    }

    .rating-chart-detail p {
      color: #c2b4d4;
      font-size: 12px;
      margin: 6px 0;
    }

    .rating-chart-score {
      color: #f1c75c !important;
      font-size: 22px !important;
      font-weight: 800;
    }

    /* NEW FULL RATINGS BUTTON */

    #view-full-ratings {
      display: block;
      width: 100%;
      max-width: 420px;
      margin: 18px auto 25px;
      padding: 16px 18px;
      text-align: center;
      text-decoration: none;
      color: #fff;
      background: linear-gradient(135deg,#8b55d8,#5933a5);
      border: 1px solid #bd91ff;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 1px;
      box-shadow: 0 5px 20px rgba(139,85,216,.25);
      cursor: pointer;
      transition: transform .2s, box-shadow .2s;
    }

    #view-full-ratings:active {
      transform: scale(.97);
    }

    #view-full-ratings:hover {
      box-shadow: 0 7px 25px rgba(139,85,216,.4);
    }

    .rating-dashboard-row {
      display: grid;
      grid-template-columns: 1.7fr .8fr .7fr .8fr .5fr;
      gap: 10px;
      align-items: center;
      padding: 13px 12px;
      border-bottom: 1px solid rgba(181,140,255,.18);
      color: #e2d9ee;
      font-size: 12px;
    }

    .rating-dashboard-row > span {
      min-width: 0;
      overflow-wrap: anywhere;
    }

    .rating-dashboard-row .rating-score {
      color: #f1c75c;
      font-weight: 800;
    }

    .rating-dashboard-controls {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin: 18px 0;
    }

    .rating-dashboard-controls input,
    .rating-dashboard-controls select {
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding: 13px;
      border: 1px solid #70528f;
      border-radius: 10px;
      background: #171225;
      color: white;
      font-size: 13px;
    }

    .rating-dashboard-pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 15px;
      margin: 18px 0;
    }

    .rating-dashboard-pagination button {
      border: 1px solid #8963b8;
      border-radius: 9px;
      padding: 10px 15px;
      background: #291b40;
      color: white;
      cursor: pointer;
    }

    .rating-dashboard-pagination button:disabled {
      opacity: .4;
      cursor: not-allowed;
    }

    #rating-dashboard-page,
    #rating-dashboard-count,
    #rating-dashboard-status {
      color: #b9a9ca;
      font-size: 12px;
      line-height: 1.6;
      margin: 9px 0;
    }

    @media(max-width:600px) {
      .rating-dashboard-row {
        grid-template-columns: 1.5fr .7fr .6fr .8fr .5fr;
        gap: 5px;
        padding: 11px 5px;
        font-size: 10px;
      }

      .rating-dashboard-controls {
        grid-template-columns: 1fr;
      }

      #rating-chart-canvas {
        height: 260px;
      }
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
  // AUTHENTICATION
  // =====================================

  async function ensureAnonymousUser() {
    try {
      const { data: sessionData, error: sessionError } =
        await db.auth.getSession();

      if (sessionError) throw sessionError;

      if (sessionData.session?.user) {
        currentUser = sessionData.session.user;
        return currentUser;
      }

      const { data, error } = await db.auth.signInAnonymously();

      if (error) throw error;

      currentUser = data.user || data.session?.user || null;
      return currentUser;

    } catch (error) {
      console.error("ASTRION anonymous sign-in error:", error);
      currentUser = null;
      return null;
    }
  }

  await ensureAnonymousUser();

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
  // RATING HELPERS
  // =====================================

  function getRatingSummary(episode) {
    return ratingSummaries.get(String(episode.id)) || {
      average_rating: null,
      total_ratings: 0
    };
  }

  function formatRating(episode) {
    const summary = getRatingSummary(episode);
    const count = Number(summary.total_ratings) || 0;
    const average = Number(summary.average_rating);

    if (!count || !Number.isFinite(average)) {
      return "☆ No ratings";
    }

    return `★ ${average.toFixed(1)} · ${count} rating${count === 1 ? "" : "s"}`;
  }

  async function loadEpisodeRatings() {
    if (!episodes.length) return;

    const { data, error } = await db
      .from("episode_rating_summary")
      .select("episode_id,average_rating,total_ratings");

    if (error) {
      console.warn("Could not load episode ratings:", error);
      return;
    }

    ratingSummaries.clear();

    (data || []).forEach(item => {
      ratingSummaries.set(String(item.episode_id), {
        average_rating: item.average_rating,
        total_ratings: item.total_ratings
      });
    });
  }

  async function loadOverallRating() {
    const averageElement = document.getElementById(
      "overall-rating-value"
    );

    const starsElement = document.getElementById(
      "overall-rating-stars"
    );

    const countElement = document.getElementById(
      "overall-rating-count"
    );

    if (!averageElement || !starsElement || !countElement) {
      return;
    }

    const { data, error } = await db
      .from("astrion_rating_summary")
      .select("average_rating,total_ratings,rated_episodes")
      .maybeSingle();

    if (error) {
      console.warn("Could not load overall rating:", error);
      countElement.textContent = "Rating information unavailable.";
      return;
    }

    const count = Number(data?.total_ratings) || 0;
    const average = Number(data?.average_rating);

    if (!count || !Number.isFinite(average)) {
      averageElement.textContent = "—";
      starsElement.textContent = "☆☆☆☆☆";
      countElement.textContent = "Be the first to rate ASTRION!";
      return;
    }

    averageElement.textContent = average.toFixed(1);

    const rounded = Math.max(0, Math.min(5, Math.round(average)));

    starsElement.textContent =
      "★".repeat(rounded) + "☆".repeat(5 - rounded);

    countElement.textContent =
      `${count} rating${count === 1 ? "" : "s"} across ${Number(data.rated_episodes) || 0} rated episode(s)`;
  }

  // =====================================
  // FULL RATINGS PAGE BUTTON
  // =====================================

  function createFullRatingsButton() {
    const detail = document.getElementById(
      "rating-chart-detail"
    );

    if (!detail) {
      console.warn("ASTRION rating detail area not found.");
      return;
    }

    // Remove the old selected-episode information.
    detail.innerHTML = "";
    detail.style.display = "block";

    detail.style.margin = "18px 0 25px";
    detail.style.padding = "0";
    detail.style.background = "transparent";
    detail.style.border = "0";
    detail.style.boxShadow = "none";

    const button = document.createElement("a");

    button.id = "view-full-ratings";
    button.href = "ratings.html";
    button.textContent = "VIEW ALL EPISODE RATINGS  →";

    detail.appendChild(button);
  }

  // =====================================
  // RATING GRAPH FILTERS
  // =====================================

  function getDashboardEpisodes() {
    const search = (
      document.getElementById("rating-dashboard-search")?.value || ""
    ).trim().toLowerCase();

    const saga = document.getElementById(
      "rating-dashboard-saga"
    )?.value || "all";

    return [...episodes]
      .filter(ep => {
        const sagaNumber = Number(ep.saga_number) || 1;

        const searchable = [
          ep.episode_number,
          ep.title || "",
          sagaNumber,
          ep.arc_number
        ].join(" ").toLowerCase();

        const matchesSearch =
          !search || searchable.includes(search);

        const matchesSaga =
          saga === "all" || sagaNumber === Number(saga);

        return matchesSearch && matchesSaga;
      })
      .sort((a, b) =>
        Number(a.episode_number) - Number(b.episode_number)
      );
  }

  // =====================================
  // GRAPH DETAILS
  // =====================================

  function showChartEpisode(episode) {
    if (!episode) return;

    selectedChartEpisode = episode;

    const title = document.getElementById(
      "rating-chart-episode-title"
    );

    const score = document.getElementById(
      "rating-chart-episode-score"
    );

    const votes = document.getElementById(
      "rating-chart-episode-votes"
    );

    const summary = getRatingSummary(episode);
    const count = Number(summary.total_ratings) || 0;
    const average = Number(summary.average_rating);

    if (title) {
      title.textContent =
        `EP ${episode.episode_number} — ${episode.title || "Untitled"}`;
    }

    if (score) {
      score.textContent =
        count && Number.isFinite(average)
          ? `${average.toFixed(2)} / 5`
          : "Not rated";
    }

    if (votes) {
      votes.textContent =
        `${count} vote${count === 1 ? "" : "s"} · Saga ${Number(episode.saga_number) || 1} · Arc ${episode.arc_number ?? "—"}`;
    }
  }

  // =====================================
  // DRAW EPISODE RATING GRAPH
  // =====================================

  function drawRatingGraph(rows) {
    const canvas = document.getElementById(
      "rating-chart-canvas"
    );

    if (!canvas) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    const scroll = canvas.parentElement;

    const width = Math.max(
      850,
      rows.length * 27 + 100
    );

    const height = window.innerWidth <= 600 ? 260 : 300;

    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      2
    );

    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    canvas.width = Math.floor(width * pixelRatio);
    canvas.height = Math.floor(height * pixelRatio);

    context.setTransform(
      pixelRatio, 0, 0,
      pixelRatio, 0, 0
    );

    context.clearRect(0, 0, width, height);

    const left = 48;
    const right = 25;
    const top = 24;
    const bottom = 65;

    const graphWidth = width - left - right;
    const graphHeight = height - top - bottom;

    const xPosition = index =>
      rows.length <= 1
        ? left + graphWidth / 2
        : left + (index / (rows.length - 1)) * graphWidth;

    const yPosition = rating =>
      top + graphHeight - (rating / 5) * graphHeight;

    context.fillStyle = "#0c0917";
    context.fillRect(0, 0, width, height);

    context.font = "11px Arial";
    context.textAlign = "right";
    context.textBaseline = "middle";

    for (let rating = 0; rating <= 5; rating++) {
      const y = yPosition(rating);

      context.strokeStyle = "rgba(190,160,230,.16)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(left, y);
      context.lineTo(width - right, y);
      context.stroke();

      context.fillStyle = "#b9a9ca";
      context.fillText(rating.toFixed(0), left - 12, y);
    }

    let previousSaga = null;
    const sagaCenters = new Map();

    rows.forEach((episode, index) => {
      const saga = Number(episode.saga_number) || 1;

      if (!sagaCenters.has(saga)) {
        sagaCenters.set(saga, {
          first: index,
          last: index
        });
      } else {
        sagaCenters.get(saga).last = index;
      }

      if (previousSaga !== null && saga !== previousSaga) {
        const x = xPosition(index) -
          graphWidth / Math.max(rows.length, 1) / 2;

        context.strokeStyle = "rgba(201,165,255,.55)";
        context.setLineDash([4, 5]);
        context.beginPath();
        context.moveTo(x, top);
        context.lineTo(x, top + graphHeight + 22);
        context.stroke();
        context.setLineDash([]);
      }

      previousSaga = saga;
    });

    context.textAlign = "center";
    context.textBaseline = "top";
    context.font = "bold 10px Arial";
    context.fillStyle = "#c9a5ff";

    sagaCenters.forEach((range, saga) => {
      const center = (
        xPosition(range.first) +
        xPosition(range.last)
      ) / 2;

      context.fillText(
        `SAGA ${String(saga).padStart(2, "0")}`,
        center,
        height - 33
      );
    });

    context.fillStyle = "#9f91b2";
    context.font = "9px Arial";

    const labelEvery = Math.max(
      1,
      Math.ceil(rows.length / 35)
    );

    rows.forEach((episode, index) => {
      if (
        index % labelEvery !== 0 &&
        index !== rows.length - 1
      ) return;

      context.fillText(
        String(episode.episode_number),
        xPosition(index),
        height - 17
      );
    });

    const ratedPoints = [];

    rows.forEach((episode, index) => {
      const summary = getRatingSummary(episode);
      const count = Number(summary.total_ratings) || 0;
      const average = Number(summary.average_rating);

      if (
        !count ||
        !Number.isFinite(average) ||
        average < 0 ||
        average > 5
      ) return;

      ratedPoints.push({
        episode,
        index,
        x: xPosition(index),
        y: yPosition(average),
        average,
        count
      });
    });

    if (ratedPoints.length > 1) {
      context.beginPath();

      ratedPoints.forEach((point, index) => {
        if (index === 0) {
          context.moveTo(point.x, point.y);
        } else {
          context.lineTo(point.x, point.y);
        }
      });

      context.strokeStyle = "#b78aff";
      context.lineWidth = 2;
      context.shadowColor = "rgba(183,138,255,.5)";
      context.shadowBlur = 7;
      context.stroke();
      context.shadowBlur = 0;
    }

    ratedPoints.forEach(point => {
      const isSelected =
        selectedChartEpisode &&
        String(selectedChartEpisode.id) ===
        String(point.episode.id);

      context.beginPath();
      context.arc(
        point.x,
        point.y,
        isSelected ? 6 : 4,
        0,
        Math.PI * 2
      );

      context.fillStyle = isSelected
        ? "#ffffff"
        : "#e8c47a";

      context.fill();

      context.strokeStyle = "#b78aff";
      context.lineWidth = 1.5;
      context.stroke();
    });

    if (ratedPoints.length === 0) {
      context.fillStyle = "#b9a9ca";
      context.font = "14px Arial";
      context.textAlign = "center";
      context.fillText(
        "No rated episodes in this selection yet.",
        width / 2,
        top + graphHeight / 2
      );
    }

    canvas._astrionPoints = ratedPoints;
    canvas._astrionRows = rows;

    // Do not automatically select Episode 1.
    // The detail area is now the full ratings page button.
    if (
      selectedChartEpisode &&
      !rows.some(ep =>
        String(ep.id) === String(selectedChartEpisode.id)
      )
    ) {
      selectedChartEpisode = null;
    }

    if (scroll && scroll.scrollLeft === 0 && rows.length > 30) {
      // Keep graph at its starting position after filtering.
    }
  }

  // =====================================
  // GRAPH INTERACTION
  // =====================================

  function connectChartInteraction() {
    const canvas = document.getElementById(
      "rating-chart-canvas"
    );

    if (!canvas || canvas.dataset.connected) return;

    function selectNearestPoint(event) {
      const points = canvas._astrionPoints || [];
      if (!points.length) return;

      const rect = canvas.getBoundingClientRect();

      const clientX = event.clientX ?? event.touches?.[0]?.clientX;
      const clientY = event.clientY ?? event.touches?.[0]?.clientY;

      if (clientX === undefined || clientY === undefined) return;

      const x = clientX - rect.left;
      const y = clientY - rect.top;

      let nearest = null;
      let nearestDistance = Infinity;

      points.forEach(point => {
        const dx = point.x - x;
        const dy = point.y - y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = point;
        }
      });

      if (nearest && nearestDistance < 28) {
        showChartEpisode(nearest.episode);
        drawRatingGraph(getDashboardEpisodes());
      }
    }

    canvas.addEventListener("click", selectNearestPoint);
    canvas.dataset.connected = "true";
  }

  // =====================================
  // HIGHEST AND LOWEST RATINGS
  // =====================================

  function updateRatingHighlights(rows) {
    const rated = rows
      .map(episode => {
        const summary = getRatingSummary(episode);

        return {
          episode,
          average: Number(summary.average_rating),
          votes: Number(summary.total_ratings) || 0
        };
      })
      .filter(item =>
        item.votes > 0 &&
        Number.isFinite(item.average)
      );

    const highestValue = document.getElementById(
      "rating-highest-value"
    );

    const highestTitle = document.getElementById(
      "rating-highest-title"
    );

    const lowestValue = document.getElementById(
      "rating-lowest-value"
    );

    const lowestTitle = document.getElementById(
      "rating-lowest-title"
    );

    if (!rated.length) {
      if (highestValue) highestValue.textContent = "—";
      if (highestTitle) highestTitle.textContent = "No rated episodes yet";
      if (lowestValue) lowestValue.textContent = "—";
      if (lowestTitle) lowestTitle.textContent = "No rated episodes yet";
      return;
    }

    const highest = [...rated].sort(
      (a, b) => b.average - a.average ||
        b.votes - a.votes
    )[0];

    const lowest = [...rated].sort(
      (a, b) => a.average - b.average ||
        b.votes - a.votes
    )[0];

    if (highestValue) {
      highestValue.textContent = `${highest.average.toFixed(2)} / 5`;
    }

    if (highestTitle) {
      highestTitle.textContent =
        `EP ${highest.episode.episode_number} — ${highest.episode.title || "Untitled"}`;
    }

    if (lowestValue) {
      lowestValue.textContent = `${lowest.average.toFixed(2)} / 5`;
    }

    if (lowestTitle) {
      lowestTitle.textContent =
        `EP ${lowest.episode.episode_number} — ${lowest.episode.title || "Untitled"}`;
    }
  }

  // =====================================
  // COMPATIBILITY TABLE
  // =====================================

  function renderRatingDashboardTable(rows) {
    const body = document.getElementById(
      "rating-dashboard-body"
    );

    if (!body) return;

    body.innerHTML = "";

    rows.forEach(episode => {
      const summary = getRatingSummary(episode);
      const votes = Number(summary.total_ratings) || 0;
      const average = Number(summary.average_rating);

      const values = [
        `EP ${episode.episode_number} — ${episode.title || "Untitled"}`,
        `Saga ${Number(episode.saga_number) || 1}`,
        `Arc ${episode.arc_number ?? "—"}`,
        votes && Number.isFinite(average)
          ? `★ ${average.toFixed(1)} / 5`
          : "Not rated",
        String(votes)
      ];

      const isTable = body.tagName === "TBODY";
      const row = document.createElement(isTable ? "tr" : "div");

      row.className = "rating-dashboard-row";

      values.forEach((value, index) => {
        const cell = document.createElement(
          isTable ? "td" : "span"
        );

        cell.textContent = value;

        if (index === 3) {
          cell.className = "rating-score";
        }

        row.appendChild(cell);
      });

      body.appendChild(row);
    });
  }

  // =====================================
  // RENDER DASHBOARD
  // =====================================

  function renderRatingDashboard() {
    const rows = getDashboardEpisodes();

    const count = document.getElementById(
      "rating-dashboard-count"
    );

    const status = document.getElementById(
      "rating-dashboard-status"
    );

    if (count) {
      count.textContent =
        `${rows.length} published episode(s) · ${rows.filter(ep => Number(getRatingSummary(ep).total_ratings) > 0).length} rated episode(s)`;
    }

    if (status) {
      status.textContent = rows.length
        ? "Graph shows real community ratings. Select a point to view episode details."
        : "No episodes match your search.";
    }

    updateRatingHighlights(rows);
    drawRatingGraph(rows);
    renderRatingDashboardTable(rows);
  }

  // =====================================
  // CONNECT DASHBOARD
  // =====================================

  function connectRatingDashboard() {
    const search = document.getElementById(
      "rating-dashboard-search"
    );

    const saga = document.getElementById(
      "rating-dashboard-saga"
    );

    if (saga && !saga.dataset.connected) {
      saga.innerHTML = "";

      const allOption = document.createElement("option");
      allOption.value = "all";
      allOption.textContent = "All sagas";
      saga.appendChild(allOption);

      const sagas = [...new Set(
        episodes.map(ep => Number(ep.saga_number) || 1)
      )].sort((a, b) => a - b);

      sagas.forEach(number => {
        const option = document.createElement("option");
        option.value = String(number);
        option.textContent = `Saga ${number}`;
        saga.appendChild(option);
      });

      saga.dataset.connected = "true";
    }

    if (search && !search.dataset.connected) {
      search.addEventListener("input", () => {
        selectedChartEpisode = null;
        renderRatingDashboard();
      });

      search.dataset.connected = "true";
    }

    if (saga && !saga.dataset.connectedListener) {
      saga.addEventListener("change", () => {
        selectedChartEpisode = null;
        renderRatingDashboard();
      });

      saga.dataset.connectedListener = "true";
    }

    connectChartInteraction();

    // Build the ratings page button instead of showing Episode 1.
    createFullRatingsButton();

    renderRatingDashboard();

    if (!dashboardRefreshStarted) {
      dashboardRefreshStarted = true;

      window.setInterval(async () => {
        if (document.visibilityState !== "visible") return;

        await loadEpisodeRatings();
        await loadOverallRating();

        renderRatingDashboard();

        if (
          currentView === "episodes" &&
          selectedSaga !== null
        ) {
          const heading = library.querySelector(
            ".library-heading"
          );

          const currentArc = Number(
            heading?.textContent?.replace(/\D/g, "")
          );

          if (currentArc) {
            renderEpisodes(
              selectedSaga,
              selectedSeason,
              currentArc
            );
          }
        }
      }, 30000);
    }
  }

  // =====================================
  // SUBMIT EPISODE RATING
  // =====================================

  async function submitEpisodeRating(
    episode,
    rating,
    messageElement,
    starButtons
  ) {
    if (!currentUser) {
      const user = await ensureAnonymousUser();

      if (!user) {
        messageElement.textContent =
          "Rating is temporarily unavailable. Please try again.";
        return;
      }
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return;
    }

    starButtons.forEach(button => {
      button.disabled = true;
    });

    messageElement.textContent = "Saving your rating...";

    const { error } = await db.rpc("submit_episode_rating", {
      p_episode_id: episode.id,
      p_rating: rating
    });

    if (error) {
      console.error("Rating submission error:", error);

      messageElement.textContent =
        "Could not save your rating. Please try again.";

      starButtons.forEach(button => {
        button.disabled = false;
      });

      return;
    }

    try {
      localStorage.setItem(
        `astrion_my_rating_${episode.id}`,
        String(rating)
      );
    } catch (error) {
      console.warn("Could not save local rating display:", error);
    }

    messageElement.textContent =
      "Thank you for rating ASTRION! ✨";

    starButtons.forEach((button, index) => {
      button.classList.toggle("active", index < rating);
    });

    await loadEpisodeRatings();
    await loadOverallRating();

    renderRatingDashboard();

    if (currentView === "episodes" && selectedSaga !== null) {
      const heading = library.querySelector(".library-heading");

      const arc = Number(
        heading?.textContent?.replace(/\D/g, "")
      );

      if (arc) {
        renderEpisodes(
          selectedSaga,
          selectedSeason,
          arc
        );
      }
    }
  }

  // =====================================
  // RATING POPUP
  // =====================================

  function openRatingPopup(episode) {
    if (!episode || !episode.id) return;

    const existing = document.querySelector(
      ".astrion-rating-overlay"
    );

    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.className = "astrion-rating-overlay";

    const card = document.createElement("div");
    card.className = "astrion-rating-card";

    const mascot = document.createElement("img");
    mascot.className = "astrion-rating-mascots";
    mascot.src = "astrion-mascots.png";
    mascot.alt = "Chibi Sora and Floryn";

    mascot.onerror = () => {
      mascot.style.display = "none";
    };

    const heading = document.createElement("h2");
    heading.textContent = "How was this episode?";

    const description = document.createElement("p");
    description.textContent =
      `Share your rating for ASTRION Episode ${episode.episode_number}.`;

    const stars = document.createElement("div");
    stars.className = "astrion-rating-stars";

    const message = document.createElement("p");
    message.className = "astrion-rating-message";

    let previousRating = 0;

    try {
      previousRating = Number(
        localStorage.getItem(`astrion_my_rating_${episode.id}`)
      ) || 0;
    } catch {
      previousRating = 0;
    }

    const starButtons = [];

    for (let i = 1; i <= 5; i++) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "astrion-rating-star";
      button.textContent = "★";
      button.setAttribute("aria-label", `${i} out of 5 stars`);

      if (i <= previousRating) {
        button.classList.add("active");
      }

      button.addEventListener("click", () => {
        submitEpisodeRating(
          episode,
          i,
          message,
          starButtons
        );
      });

      starButtons.push(button);
      stars.appendChild(button);
    }

    const closeButton = document.createElement("button");
    closeButton.className = "astrion-rating-close";
    closeButton.textContent = "CLOSE";

    closeButton.addEventListener("click", () => {
      overlay.remove();
    });

    card.append(
      mascot,
      heading,
      description,
      stars,
      message,
      closeButton
    );

    overlay.appendChild(card);

    overlay.addEventListener("click", event => {
      if (event.target === overlay) {
        overlay.remove();
      }
    });

    document.body.appendChild(overlay);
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
    let completionObserver = null;
    let closed = false;
    let ratingPromptShown = false;
    let renderQueue = Promise.resolve();

    function closeReader() {
      closed = true;

      if (observer) observer.disconnect();
      if (completionObserver) completionObserver.disconnect();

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

      if (placeholders.length > 0) {
        await renderPage(placeholders[0]);
      }

      if (closed) return;

      status.remove();

      // EPISODE NAVIGATION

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

      // EPISODE COMPLETION / RATING

      const completion = document.createElement("section");
      completion.className = "astrion-episode-completion";

      completion.style.cssText = `
        max-width: 850px;
        margin: 15px auto 35px;
        padding: 25px 18px;
        text-align: center;
        border-top: 1px solid #49385e;
      `;

      const completionTitle = document.createElement("h2");
      completionTitle.textContent = "You reached the end! ✨";

      completionTitle.style.cssText = `
        color: #e8c47a;
        font-size: 20px;
        margin-bottom: 10px;
      `;

      const completionText = document.createElement("p");
      completionText.textContent =
        "Enjoyed this episode? Share your rating with the ASTRION community.";

      completionText.style.cssText = `
        color: #c2b4d4;
        font-size: 13px;
        line-height: 1.6;
        margin-bottom: 18px;
      `;

      const rateButton = document.createElement("button");
      rateButton.type = "button";
      rateButton.textContent = "RATE THIS EPISODE ★";

      rateButton.style.cssText = `
        border: 1px solid #a77bd8;
        border-radius: 10px;
        padding: 13px 22px;
        background: #291b40;
        color: white;
        font-weight: 800;
        cursor: pointer;
      `;

      function showRating() {
        if (ratingPromptShown || closed) return;

        ratingPromptShown = true;
        openRatingPopup(episode);
      }

      rateButton.addEventListener("click", showRating);

      completion.append(
        completionTitle,
        completionText,
        rateButton
      );

      pages.appendChild(completion);

      if ("IntersectionObserver" in window) {
        completionObserver = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (
              entry.isIntersecting &&
              !ratingPromptShown &&
              !closed
            ) {
              showRating();
            }
          });
        }, {
          root: pages,
          rootMargin: "0px",
          threshold: 0.15
        });

        completionObserver.observe(completion);
      }

      // PROGRESSIVE PAGE LOADING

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
        .filter(ep => (Number(ep.saga_number) || 1) === saga)
        .map(ep => Number(ep.season_number) || 1)
    )].sort((a, b) => a - b);
  }

  function getArcs(saga, season) {
    return [...new Set(
      episodes
        .filter(ep =>
          (Number(ep.saga_number) || 1) === saga &&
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
  // RECENTLY READ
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
    selectedSaga = saga;
    selectedSeason = season;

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

      const rating = document.createElement("span");
      rating.className = "episode-rating-line";
      rating.textContent = formatRating(episode);

      button.append(number, label, rating);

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
        `ARC ${episode.arc_number} · ` +
        formatRating(episode);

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
  // INITIALIZE PUBLIC DASHBOARD
  // =====================================

  function connectCommunity() {
    loadOverallRating();
    connectRatingDashboard();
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

      connectCommunity();
      return;
    }

    await loadEpisodeRatings();

    connectCommunity();
    connectEpisodeSearch();
    renderSagas();

  } catch (error) {
    console.error("ASTRION episode loading error:", error);

    library.textContent =
      "EPISODE ERROR: " + (error.message || String(error));
  }
});
