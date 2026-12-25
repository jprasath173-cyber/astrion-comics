"use strict";

// ======================================
// ASTRION STUDIOS - ADMIN CONTROL CENTER
// ======================================

const ADMIN_UID = "a9f8c288-7c30-4152-b671-8d0feb1a4338";
const BUCKET = "astrion-episodes";
const REQUEST_TIMEOUT = 120000;

const $ = (id) => document.getElementById(id);

let db = null;
let selectedPDF = null;
let previewCoverBlob = null;
let publishing = false;

// ======================================
// FETCH WITH TIMEOUT
// ======================================

async function timedFetch(input, init = {}) {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT);

  if (init.signal) {
    if (init.signal.aborted) {
      controller.abort();
    } else {
      init.signal.addEventListener(
        "abort",
        () => controller.abort(),
        { once: true }
      );
    }
  }

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(
        "Request timed out after 120 seconds. Check Supabase before retrying."
      );
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// ======================================
// MESSAGE SYSTEM
// ======================================

function message(text) {
  const box = $("message");

  if (box) box.textContent = text;

  console.log("ASTRION:", text);
}

// ======================================
// INITIALIZE
// ======================================

function initialize() {
  try {
    if (!window.ASTRION_CONFIG) {
      throw new Error("config.js was not loaded.");
    }

    const url = window.ASTRION_CONFIG.SUPABASE_URL;
    const key = window.ASTRION_CONFIG.SUPABASE_KEY;

    if (!url || !key) {
      throw new Error("Supabase URL or publishable key is missing.");
    }

    if (!window.supabase || !window.supabase.createClient) {
      throw new Error("Supabase library failed to load.");
    }

    db = window.supabase.createClient(url, key, {
      global: {
        fetch: timedFetch
      }
    });

    $("loginButton").addEventListener("click", login);
    $("logoutButton").addEventListener("click", logout);
    $("publishButton").addEventListener("click", publishEpisode);
    $("refreshButton").addEventListener("click", loadEpisodes);
    $("pdfFile").addEventListener("change", handlePDF);

    $("refreshCommentsButton").addEventListener(
      "click",
      loadCommunityComments
    );

    checkSession();

  } catch (error) {
    console.error(error);
    message("Startup error: " + error.message);

    $("login").hidden = false;
    $("dashboard").hidden = true;
  }
}

// ======================================
// LOGIN
// ======================================

async function login() {
  const email = $("email").value.trim();
  const password = $("password").value;

  if (!email || !password) {
    message("Enter your email and password.");
    return;
  }

  const button = $("loginButton");

  button.disabled = true;
  button.textContent = "SIGNING IN...";

  try {
    const { data, error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    if (data.user?.id !== ADMIN_UID) {
      await db.auth.signOut();
      throw new Error("This account is not authorized as admin.");
    }

    showAdmin();

  } catch (error) {
    message("Login failed: " + error.message);

  } finally {
    button.disabled = false;
    button.textContent = "LOGIN";
  }
}

// ======================================
// SESSION CHECK
// ======================================

async function checkSession() {
  try {
    const { data, error } = await db.auth.getSession();

    if (error) throw error;

    const user = data.session?.user;

    if (user && user.id === ADMIN_UID) {
      showAdmin();
    } else {
      showLogin();
    }

  } catch (error) {
    console.error(error);
    showLogin();
    message("Session check failed: " + error.message);
  }
}

// ======================================
// DASHBOARD
// ======================================

function showAdmin() {
  $("login").hidden = true;
  $("dashboard").hidden = false;

  loadEpisodes();
  loadCommunityComments();
}

function showLogin() {
  $("login").hidden = false;
  $("dashboard").hidden = true;
}

// ======================================
// LOGOUT
// ======================================

async function logout() {
  try {
    const { error } = await db.auth.signOut();

    if (error) throw error;

    selectedPDF = null;
    previewCoverBlob = null;

    showLogin();
    message("You have logged out.");

  } catch (error) {
    message("Logout failed: " + error.message);
  }
}

// ======================================
// PDF SELECTION AND COVER PREVIEW
// ======================================

async function handlePDF(event) {
  selectedPDF = event.target.files[0] || null;
  previewCoverBlob = null;

  $("coverPreview").removeAttribute("src");
  $("coverPreview").style.display = "none";

  if (!selectedPDF) return;

  if (!selectedPDF.name.toLowerCase().endsWith(".pdf")) {
    selectedPDF = null;
    message("Please select a PDF file.");
    return;
  }

  if (selectedPDF.size > 50 * 1024 * 1024) {
    selectedPDF = null;
    message("PDF must be smaller than 50 MB.");
    return;
  }

  message("PDF selected. Preparing cover preview...");

  try {
    if (!window.pdfjsLib) {
      throw new Error("PDF preview library is unavailable.");
    }

    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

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

    previewCoverBlob = await new Promise(resolve => {
      canvas.toBlob(resolve, "image/png");
    });

    if (!previewCoverBlob) {
      throw new Error("Could not create cover image.");
    }

    $("coverPreview").src = URL.createObjectURL(previewCoverBlob);
    $("coverPreview").style.display = "block";

    message("PDF and cover preview ready.");

  } catch (error) {
    console.warn("Preview unavailable:", error);

    previewCoverBlob = null;

    message(
      "PDF selected. Cover preview unavailable; PDF upload can still continue."
    );
  }
}

// ======================================
// PUBLISH EPISODE
// ======================================

async function publishEpisode() {
  const button = $("publishButton");

  if (publishing || button.disabled) return;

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
    message("Please enter valid episode details.");
    return;
  }

  publishing = true;
  button.disabled = true;
  button.textContent = "PUBLISHING...";

  const uploadedPaths = [];
  let databaseInsertStarted = false;

  try {
    // Verify admin.

    message("Step 1/4: Verifying admin access...");

    const { data: authData, error: authError } =
      await db.auth.getUser();

    if (authError) throw authError;

    if (authData.user?.id !== ADMIN_UID) {
      throw new Error("Admin session expired. Please log in again.");
    }

    // Check duplicate episode.

    message("Step 2/4: Checking episode number...");

    const { data: existing, error: checkError } = await db
      .from("episodes")
      .select("id")
      .eq("episode_number", episodeNumber)
      .limit(1);

    if (checkError) throw checkError;

    if (existing && existing.length > 0) {
      throw new Error("This episode number already exists.");
    }

    // Create unique paths.

    const unique = crypto.randomUUID();

    const pdfPath =
      `episode-${episodeNumber}/${unique}.pdf`;

    const coverPath =
      `episode-${episodeNumber}/${unique}.png`;

    // Upload PDF.

    message("Step 3/4: Uploading episode PDF...");

    const { error: pdfError } = await db.storage
      .from(BUCKET)
      .upload(pdfPath, selectedPDF, {
        contentType: "application/pdf",
        upsert: false
      });

    if (pdfError) {
      throw new Error("PDF upload failed: " + pdfError.message);
    }

    uploadedPaths.push(pdfPath);

    // Upload cover.

    let finalCoverPath = null;

    if (previewCoverBlob) {
      message("Step 3/4: Uploading episode cover...");

      const { error: coverError } = await db.storage
        .from(BUCKET)
        .upload(coverPath, previewCoverBlob, {
          contentType: "image/png",
          upsert: false
        });

      if (coverError) {
        throw new Error("Cover upload failed: " + coverError.message);
      }

      uploadedPaths.push(coverPath);
      finalCoverPath = coverPath;
    }

    // Insert database record.

    message("Step 4/4: Saving episode to database...");

    databaseInsertStarted = true;

    const { error: insertError } = await db
      .from("episodes")
      .insert({
        episode_number: episodeNumber,
        title: title,
        saga_number: sagaNumber,
        arc_number: arcNumber,
        pdf_path: pdfPath,
        cover_path: finalCoverPath,
        is_published: true
      });

    if (insertError) {
      throw new Error("Database save failed: " + insertError.message);
    }

    uploadedPaths.length = 0;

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
    console.error("Publish error:", error);

    // Only clean up when database insertion has not started.
    // A failed/aborted database request can have an uncertain outcome.

    if (!databaseInsertStarted) {
      for (const path of uploadedPaths) {
        try {
          const { error: cleanupError } = await db.storage
            .from(BUCKET)
            .remove([path]);

          if (cleanupError) {
            console.error("Cleanup failed:", cleanupError);
          }

        } catch (cleanupError) {
          console.error("Cleanup error:", cleanupError);
        }
      }
    }

    message("Publishing failed: " + error.message);

    if (databaseInsertStarted) {
      message(
        "Database result may be uncertain. Refresh the episode list and check Supabase before retrying."
      );
    }

  } finally {
    publishing = false;
    button.disabled = false;
    button.textContent = "PUBLISH EPISODE";
  }
}

// ======================================
// EPISODE LIBRARY
// ======================================

async function loadEpisodes() {
  const list = $("episodeList");

  if (!list || !db) return;

  list.textContent = "Loading episodes...";

  try {
    const { data, error } = await db
      .from("episodes")
      .select("*")
      .order("episode_number", { ascending: true });

    if (error) throw error;

    if (!data || data.length === 0) {
      list.textContent = "No episodes uploaded yet.";
      return;
    }

    list.innerHTML = "";

    data.forEach(episode => {
      const item = document.createElement("div");
      item.className = "episode";

      const heading = document.createElement("strong");

      heading.textContent =
        `EP ${String(episode.episode_number).padStart(3, "0")} — ${episode.title}`;

      const details = document.createElement("p");
      details.className = "muted";

      details.textContent =
        `Saga ${episode.saga_number} • Arc ${episode.arc_number} • ${
          episode.is_published ? "Published" : "Draft"
        }`;

      item.append(heading, details);
      list.appendChild(item);
    });

  } catch (error) {
    console.error(error);
    list.textContent = "Could not load episodes: " + error.message;
  }
}

// ======================================
// COMMUNITY COMMENT MANAGEMENT
// ======================================

async function loadCommunityComments() {
  const list = $("adminCommentList");
  const status = $("communityAdminMessage");
  const refreshButton = $("refreshCommentsButton");

  if (!list || !status || !refreshButton || !db) return;

  list.textContent = "Loading comments...";
  status.textContent = "Checking admin access...";

  refreshButton.disabled = true;

  try {
    const { data: authData, error: authError } =
      await db.auth.getUser();

    if (authError) throw authError;

    if (authData.user?.id !== ADMIN_UID) {
      throw new Error("Admin access required. Please log in again.");
    }

    const { data, error } = await db
      .from("community_comments")
      .select("id,nickname,body,created_at")
      .order("created_at", { ascending: false });

    if (error) throw error;

    list.innerHTML = "";

    if (!data || data.length === 0) {
      list.textContent = "No community comments yet.";
      status.textContent = "0 comments found.";
      return;
    }

    data.forEach(comment => {
      const card = document.createElement("article");
      card.className = "admin-comment";

      const nickname = document.createElement("strong");
      nickname.textContent = comment.nickname || "Anonymous";

      const date = document.createElement("small");
      const createdDate = new Date(comment.created_at);

      date.textContent = Number.isNaN(createdDate.getTime())
        ? ""
        : createdDate.toLocaleString();

      const body = document.createElement("p");
      body.textContent = comment.body || "";

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "delete-comment";
      deleteButton.textContent = "DELETE COMMENT";

      deleteButton.addEventListener("click", () => {
        deleteCommunityComment(comment.id, deleteButton);
      });

      card.append(
        nickname,
        document.createElement("br"),
        date,
        body,
        deleteButton
      );

      list.appendChild(card);
    });

    status.textContent = `${data.length} comment(s) loaded.`;

  } catch (error) {
    console.error("Comment loading error:", error);

    list.textContent = "Could not load community comments.";
    status.textContent = error.message;

  } finally {
    refreshButton.disabled = false;
  }
}

// ======================================
// DELETE COMMUNITY COMMENT
// ======================================

async function deleteCommunityComment(id, button) {
  if (!confirm("Are you sure you want to permanently delete this comment?")) {
    return;
  }

  if (button.disabled) return;

  button.disabled = true;
  button.textContent = "DELETING...";

  const status = $("communityAdminMessage");

  try {
    const { data: authData, error: authError } =
      await db.auth.getUser();

    if (authError) throw authError;

    if (authData.user?.id !== ADMIN_UID) {
      throw new Error("Admin access required.");
    }

    const { data, error } = await db
      .from("community_comments")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new Error(
        "Comment was not deleted. Check admin permissions."
      );
    }

    status.textContent = "Comment deleted successfully.";

    await loadCommunityComments();

  } catch (error) {
    console.error("Comment deletion error:", error);

    status.textContent = "Delete failed: " + error.message;

    button.disabled = false;
    button.textContent = "DELETE COMMENT";
  }
}

// ======================================
// START APPLICATION
// ======================================

window.addEventListener("DOMContentLoaded", initialize);
