document.addEventListener("DOMContentLoaded", () => {
  const episodeList = document.getElementById("episode-list");

  if (!episodeList) return;

  // No demo episodes. Real episodes will be added later.
  const episodes = [];

  if (episodes.length === 0) {
    episodeList.innerHTML = `
      <div class="empty-state">
        <span>✦</span>
        <h3>Something legendary is coming.</h3>
        <p>Our first ASTRION comic episodes are being prepared.</p>
      </div>
    `;
    return;
  }

  episodes.forEach(episode => {
    const card = document.createElement("article");
    card.className = "episode-card";

    const title = document.createElement("h3");
    title.textContent = episode.title;

    const description = document.createElement("p");
    description.textContent = episode.description || "";

    card.append(title, description);
    episodeList.appendChild(card);
  });
});
