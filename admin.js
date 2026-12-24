// ==========================================
// ASTRION STUDIOS - ADMIN UPLOAD ENGINE
// ==========================================

const ADMIN_UID = "a9f8c288-7c30-4152-b671-8d0feb1a4338";
const BUCKET = "astrion-episodes";

const client = window.supabase.createClient(
  window.ASTRION_CONFIG.SUPABASE_URL,
  window.ASTRION_CONFIG.SUPABASE_KEY
);

pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const $ = id => document.getElementById(id);

let coverBlob = null;
let selectedPDF = null;
let isPublishing = false;

// ==========================================
// AUTHENTICATION
// ==========================================

function showAdmin(session) {
  const authorized =
    session && session.user.id === ADMIN_UID;

  $("login").hidden = !!authorized;
  $("dashboard").hidden = !authorized;

  if (authorized) {
    loadEpisodes();
  }
}

async function checkAdmin() {
  const { data, error } = await client.auth.getSession();

  if (error) {
    $("message").textContent = error.message;
    return;
  }

  showAdmin(data.session);
}

async function login() {
  const email = $("email").value.trim();
  const password = $("password").value;

  $("loginButton").disabled = true;

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    if (data.user.id !== ADMIN_UID) {
      await client.auth.signOut();
      throw new Error("This account is not authorized.");
    }

    showAdmin(data.session);
  } catch (error) {
    alert(error.message);
  } finally {
    $("loginButton").disabled = false;
  }
}

async function logout() {
  const { error } = await client.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  showAdmin(null);
}

client.auth.onAuthStateChange((event, session) => {
  showAdmin(session);
});

// ==========================================
// PDF SELECTION AND COVER EXTRACTION
// ==========================================

$("pdfFile").addEventListener("change", async event => {
  const file = event.target.files[0];

  selectedPDF = null;
  coverBlob = null;

  $("coverPreview").style.display = "none";
  $("message").textContent = "";

  if (!file) return;

  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    $("message").textContent = "Please select a PDF file.";
    event.target.value = "";
    return;
  }

  if (file.size > 50 * 1024 * 1024) {
    $("message").textContent =
      "PDF is too large. Maximum size is 50 MB.";
    event.target.value = "";
    return;
  }

  $("message").textContent = "Extracting first-page cover...";

  try {
    const bytes = await file.arrayBuffer();

    const pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(bytes)
    }).promise;

    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 1.5 });

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({
      canvasContext: context,
      viewport
    }).promise;

    coverBlob = await new Promise(resolve => {
      canvas.toBlob(resolve, "image/png");
    });

    if (!coverBlob) {
      throw new Error("Could not create cover image.");
    }

    selectedPDF = file;

    $("coverPreview").src = URL.createObjectURL(coverBlob);
    $("coverPreview").style.display = "block";

    $("message").textContent =
      "Cover extracted successfully! Ready to publish.";

  } catch (error) {
    selectedPDF = null;
    coverBlob = null;

    $("message").textContent =
      "PDF error: " + error.message;
  }
});

// ==========================================
// PUBLISH EPISODE
// ==========================================

async function publishEpisode() {
  if (isPublishing) return;

  const number = Number($("episodeNumber").value);
  const title = $("episodeTitle").value.trim();
  const saga = Number($("sagaNumber").value);
  const arc = Number($("arcNumber").value);

  if (!selectedPDF || !coverBlob) {
    alert("Please select a valid PDF first.");
    return;
  }

  if (
    !Number.isSafeInteger(number) || number < 1 ||
    !Number.isSafeInteger(saga) || saga < 1 ||
    !Number.isSafeInteger(arc) || arc < 1
  ) {
    alert("Enter valid episode, saga and arc numbers.");
    return;
  }

  if (!title) {
    alert("Please enter the episode title.");
    return;
  }

  const confirmed = confirm(
    "Publish Episode " + number + " — " + title + "?"
  );

  if (!confirmed) return;

  isPublishing = true;
  $("publishButton").disabled = true;
  $("message").textContent = "Checking admin access...";

  let pdfPath = null;
  let coverPath = null;

  try {
    const { data: sessionData, error: sessionError } =
      await client.auth.getSession();

    if (sessionError) throw sessionError;

    const session = sessionData.session;

    if (!session || session.user.id !== ADMIN_UID) {
      throw new Error("Admin login required.");
    }

    const safeTitle = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "episode";

    const folder = "episode-" + String(number).padStart(3, "0");

    pdfPath = folder + "/" + safeTitle + ".pdf";
    coverPath = folder + "/cover.png";

    $("message").textContent = "Uploading comic PDF...";

    const { error: pdfError } = await client.storage
      .from(BUCKET)
      .upload(pdfPath, selectedPDF, {
        contentType: "application/pdf",
        upsert: false
      });

    if (pdfError) throw pdfError;

    $("message").textContent = "Uploading cover image...";

    const { error: coverError } = await client.storage
      .from(BUCKET)
      .upload(coverPath, coverBlob, {
        contentType: "image/png",
        upsert: false
      });

    if (coverError) throw coverError;

    const { error: insertError } = await client
      .from("episodes")
      .insert({
        episode_number: number,
        title: title,
        saga_number: saga,
        arc_number: arc,
        pdf_path: pdfPath,
        cover_path: coverPath,
        is_published: true
      });

    if (insertError) throw insertError;

    $("message").textContent =
      "Episode published successfully!";

    alert("ASTRION Episode " + number + " published!");

    $("pdfFile").value = "";
    $("episodeNumber").value = "";
    $("episodeTitle").value = "";
    $("sagaNumber").value = "";
    $("arcNumber").value = "";

    $("coverPreview").style.display = "none";

    selectedPDF = null;
    coverBlob = null;

    loadEpisodes();

  } catch (error) {

    // Clean up files if publishing failed
    if (pdfPath) {
      await client.storage.from(BUCKET).remove([pdfPath]);
    }

    if (coverPath) {
      await client.storage.from(BUCKET).remove([coverPath]);
    }

    $("message").textContent =
      "Publishing failed: " + error.message;

  } finally {
    isPublishing = false;
    $("publishButton").disabled = false;
  }
}

// ==========================================
// EPISODE LIBRARY
// ==========================================

async function loadEpisodes() {
  const list = $("episodeList");

  list.textContent = "Loading episodes...";

  const { data, error } = await client
    .from("episodes")
    .select("*")
    .order("episode_number", { ascending: true });

  if (error) {
    list.textContent = "Could not load episodes: " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    list.textContent = "No episodes published yet.";
    return;
  }

  list.innerHTML = "";

  data.forEach(episode => {
    const item = document.createElement("div");
    item.className = "episode";

    const heading = document.createElement("strong");
    heading.textContent =
      "EP " + String(episode.episode_number).padStart(3, "0")
      + " — " + episode.title;

    const details = document.createElement("div");
    details.className = "muted";
    details.textContent =
      "Saga " + episode.saga_number +
      " • Arc " + episode.arc_number +
      " • " + (episode.is_published ? "Published" : "Draft");

    item.append(heading, details);
    list.appendChild(item);
  });
}

checkAdmin();
