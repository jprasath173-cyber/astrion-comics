const SUPABASE_URL = window.ASTRION_CONFIG.SUPABASE_URL;
const SUPABASE_KEY = window.ASTRION_CONFIG.SUPABASE_KEY;

const ADMIN_UID = "a9f8c288-7c30-4152-b671-8d0feb1a4338";
const BUCKET = "astrion-episodes";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const $ = (id) => document.getElementById(id);

let selectedPDF = null;
let previewCoverBlob = null;

function message(text) {
  alert(text);
}

// ---------- LOGIN ----------

async function login() {
  const email = $("email").value.trim();
  const password = $("password").value;

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    message("Login failed: " + error.message);
    return;
  }

  if (data.user.id !== ADMIN_UID) {
    await db.auth.signOut();
    message("Access denied. This account is not the admin.");
    return;
  }

  showAdmin();
}

async function logout() {
  await db.auth.signOut();
  location.reload();
}

function showAdmin() {
  $("login").style.display = "none";
  $("dashboard").style.display = "block";
  loadEpisodes();
}

// ---------- AUTH SESSION ----------

db.auth.getSession().then(({ data }) => {
  const user = data.session?.user;

  if (user && user.id === ADMIN_UID) {
    showAdmin();
  } else {
    $("login").style.display = "block";
    $("dashboard").style.display = "none";
  }
});

// ---------- PDF SELECTION ----------

$("pdfFile").addEventListener("change", async (event) => {
  selectedPDF = event.target.files[0];
  previewCoverBlob = null;

  if (!selectedPDF) return;

  if (!selectedPDF.name.toLowerCase().endsWith(".pdf")) {
    message("Please select a PDF file.");
    selectedPDF = null;
    return;
  }

  if (selectedPDF.size > 50 * 1024 * 1024) {
    message("PDF must be smaller than 50 MB.");
    selectedPDF = null;
    return;
  }

  try {
    if (!window.pdfjsLib) {
      throw new Error("PDF preview library unavailable.");
    }

    const buffer = await selectedPDF.arrayBuffer();

    const pdf = await pdfjsLib.getDocument({
      data: new Uint8Array(buffer)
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

    previewCoverBlob = await new Promise(resolve =>
      canvas.toBlob(resolve, "image/png")
    );

    if (previewCoverBlob) {
      $("coverPreview").src = URL.createObjectURL(previewCoverBlob);
      $("coverPreview").style.display = "block";
    }
  } catch (error) {
    console.warn("Cover preview unavailable:", error);
    message("PDF selected. Cover preview is unavailable, but upload can continue.");
  }
});

// ---------- PUBLISH EPISODE ----------

async function publishEpisode() {
  const button = $("publishButton");

  if (button.disabled) return;

  const episodeNumber = Number($("episodeNumber").value);
  const title = $("episodeTitle").value.trim();
  const sagaNumber = Number($("sagaNumber").value);
  const arcNumber = Number($("arcNumber").value);

  if (!selectedPDF) {
    message("Please select a PDF first.");
    return;
  }

  if (
    !Number.isInteger(episodeNumber) || episodeNumber < 1 ||
    !title ||
    !Number.isInteger(sagaNumber) || sagaNumber < 1 ||
    !Number.isInteger(arcNumber) || arcNumber < 1
  ) {
    message("Please enter a valid episode number, title, saga and arc.");
    return;
  }

  button.disabled = true;
  button.textContent = "Publishing...";

  const uploadedPaths = [];

  try {
    const { data: userData } = await db.auth.getUser();

    if (userData.user?.id !== ADMIN_UID) {
      throw new Error("Admin session expired. Please log in again.");
    }

    // Check duplicate episode number BEFORE uploading anything.
    const { data: existing, error: checkError } = await db
      .from("episodes")
      .select("id")
      .eq("episode_number", episodeNumber)
      .limit(1);

    if (checkError) throw checkError;

    if (existing && existing.length > 0) {
      throw new Error("This episode number already exists. Choose another number.");
    }

    // Unique paths prevent overwriting previous files.
    const unique = crypto.randomUUID();
    const pdfPath = `episode-${episodeNumber}/${unique}.pdf`;
    const coverPath = `episode-${episodeNumber}/${unique}.png`;

    // Upload PDF.
    const { error: pdfError } = await db.storage
      .from(BUCKET)
      .upload(pdfPath, selectedPDF, {
        contentType: "application/pdf",
        upsert: false
      });

    if (pdfError) throw pdfError;
    uploadedPaths.push(pdfPath);

    // Upload cover if preview extraction succeeded.
    let finalCoverPath = null;

    if (previewCoverBlob) {
      const { error: coverError } = await db.storage
        .from(BUCKET)
        .upload(coverPath, previewCoverBlob, {
          contentType: "image/png",
          upsert: false
        });

      if (coverError) throw coverError;

      uploadedPaths.push(coverPath);
      finalCoverPath = coverPath;
    }

    // Insert database record.
    const { error: insertError } = await db
      .from("episodes")
      .insert({
        episode_number: episodeNumber,
        title,
        saga_number: sagaNumber,
        arc_number: arcNumber,
        pdf_path: pdfPath,
        cover_path: finalCoverPath,
        is_published: true
      });

    if (insertError) throw insertError;

    message("Episode published successfully!");

    $("pdfFile").value = "";
    $("episodeNumber").value = "";
    $("episodeTitle").value = "";
    $("sagaNumber").value = "";
    $("arcNumber").value = "";

    selectedPDF = null;
    previewCoverBlob = null;

    $("coverPreview").removeAttribute("src");
    $("coverPreview").style.display = "none";

    await loadEpisodes();

  } catch (error) {
    console.error(error);

    // Remove ONLY files uploaded successfully in this attempt.
    for (const path of uploadedPaths) {
      const { error: cleanupError } = await db.storage
        .from(BUCKET)
        .remove([path]);

      if (cleanupError) {
        console.error("Cleanup failed:", path, cleanupError);
      }
    }

    message("Publishing failed: " + error.message);

  } finally {
    button.disabled = false;
    button.textContent = "Publish Episode";
  }
}

// ---------- EPISODE LIBRARY ----------

async function loadEpisodes() {
  const list = $("episodeList");

  const { data, error } = await db
    .from("episodes")
    .select("*")
    .order("episode_number", { ascending: true });

  if (error) {
    list.textContent = "Could not load episodes: " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    list.textContent = "No episodes uploaded yet.";
    return;
  }

  list.innerHTML = "";

  data.forEach(episode => {
    const item = document.createElement("div");
    item.style.padding = "14px";
    item.style.marginBottom = "10px";
    item.style.border = "1px solid #554078";
    item.style.borderRadius = "12px";

    const heading = document.createElement("strong");
    heading.textContent =
      `EP ${String(episode.episode_number).padStart(3, "0")} — ${episode.title}`;

    const details = document.createElement("p");
    details.textContent =
      `Saga ${episode.saga_number} • Arc ${episode.arc_number} • ${
        episode.is_published ? "Published" : "Draft"
      }`;

    item.append(heading, details);
    list.appendChild(item);
  });
}

// ---------- BUTTON EVENTS ----------

$("loginButton").addEventListener("click", login);
$("logoutButton").addEventListener("click", logout);
$("publishButton").addEventListener("click", publishEpisode);
$("refreshButton").addEventListener("click", loadEpisodes);
