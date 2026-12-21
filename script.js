/* =========================================================
   DANIXA FIGUEROA — RECEIPT PORTFOLIO
   Plain JavaScript, no libraries. Each part is its own section.
   ========================================================= */


/* ---------- SETTINGS YOU CAN CHANGE ---------- */

// Paste your Formspree link here (looks like "https://formspree.io/f/abcd1234").
// Until it's filled in, the form tells visitors to email you directly.
const FORM_ENDPOINT = "https://formspree.io/f/mwlbryqa";

// Your email, shown if the form can't send.
const MY_EMAIL = "danifigueroa2024@gmail.com";


/* ---------- HELPERS ---------- */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isPhone = () => window.innerWidth < 900;


/* =========================================================
   1. FIT THE PAGE TO THE WINDOW
   The desktop design is 1440px wide. On smaller laptops the
   whole homepage scales down; on phones it becomes one column.
   ========================================================= */
function fitToWindow() {
  const root = document.documentElement;
  const w = window.innerWidth;

  root.style.setProperty("--zoom", isPhone() ? 1 : Math.min(1, w / 1440));

  // intro receipt on phones
  const intro = $(".intro-clip");
  if (intro) intro.style.setProperty("--iz", Math.min(1, (w - 32) / 600));

  // full-size receipts in the viewer and the inquiry form
  const rz = Math.min(1, (w - (isPhone() ? 24 : 160)) / 650);
  root.style.setProperty("--rz", rz);
  $$(".paper").forEach(p => p.style.setProperty("--rz", rz));
}
window.addEventListener("resize", fitToWindow);
fitToWindow();


/* =========================================================
   2. TORN PAPER EDGES
   Cuts a slightly different jagged edge into the top and
   bottom of every receipt (the intro keeps a straight top
   because it comes out of the printer).
   ========================================================= */
function tearEdges(receipt, seed) {
  // small repeatable random numbers, so each receipt keeps its own tear
  let s = seed * 9301 + 49297;
  const rand = () => (s = (s * 9301 + 49297) % 233280) / 233280;

  const width = receipt.classList.contains("intro") ? 600 : 650;
  const depth = 7;
  const top = [];
  const bottom = [];

  if (receipt.classList.contains("intro")) {
    top.push("0 0", `${width}px 0`);
  } else {
    for (let x = 0; x < width; x += 5 + rand() * 9) top.push(`${x.toFixed(1)}px ${(rand() * depth).toFixed(1)}px`);
    top.push(`${width}px ${(rand() * depth).toFixed(1)}px`);
  }
  for (let x = width; x > 0; x -= 5 + rand() * 9) bottom.push(`${x.toFixed(1)}px calc(100% - ${(rand() * depth).toFixed(1)}px)`);
  bottom.push(`0 calc(100% - ${(rand() * depth).toFixed(1)}px)`);

  receipt.style.clipPath = `polygon(${top.concat(bottom).join(",")})`;
}
$$(".receipt").forEach((r, i) => tearEdges(r, i + 3));


/* =========================================================
   3. LIVE DATE + TIME
   Anything with data-live="date" or data-live="time" shows
   the visitor's current date and time.
   ========================================================= */
function updateClock() {
  const now = new Date();
  const date = now.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" });
  const time = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  $$('[data-live="date"]').forEach(el => (el.textContent = date));
  $$('[data-live="time"]').forEach(el => (el.textContent = time));
}
updateClock();
setInterval(updateClock, 1000);


/* =========================================================
   4. PRINT THE INTRO RECEIPT
   ========================================================= */
const introClip = $(".intro-clip");
const skipButton = $("#skip");

function finishPrinting() {
  introClip.classList.remove("printing");
  introClip.classList.add("printed");
  skipButton.classList.add("gone");
}

if (reduceMotion) {
  finishPrinting();
} else {
  setTimeout(() => introClip.classList.add("printing"), 500);
  $(".receipt.intro").addEventListener("animationend", finishPrinting);
  setTimeout(() => skipButton.classList.add("gone"), 3600);
}
skipButton.addEventListener("click", finishPrinting);


/* =========================================================
   5. STACKS → VIEWER
   Clicking a stack opens its receipts full size. Swipe, drag,
   use the arrow buttons or the keyboard arrows to move between
   them. "Back to all", Esc, or clicking the dark area closes it.
   Each stack has its own link, e.g. yoursite.com/#packaging
   ========================================================= */
const viewer = $("#viewer");
const track = $("#viewer-track");
const countLabel = $("#viewer-count");
const prevButton = $("#viewer-prev");
const nextButton = $("#viewer-next");
let openStack = null;
let lastFocus = null;

$$(".stack").forEach(stack => {
  stack.tabIndex = 0;
  stack.setAttribute("role", "button");
  stack.addEventListener("click", () => openViewer(stack.id));
  stack.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openViewer(stack.id); }
  });
});

function openViewer(id, startAt = 0) {
  const stack = document.getElementById(id);
  if (!stack || !stack.classList.contains("stack")) return;
  openStack = stack;
  lastFocus = document.activeElement;

  // copy this stack's receipts into the viewer, one slide each
  track.innerHTML = "";
  $$(".receipt", stack).forEach((receipt, i) => {
    const slide = document.createElement("div");
    slide.className = "slide";
    const paper = document.createElement("div");
    paper.className = "paper";
    const copy = receipt.cloneNode(true);
    copy.style.clipPath = receipt.style.clipPath;
    paper.appendChild(copy);
    slide.appendChild(paper);
    track.appendChild(slide);
  });

  viewer.hidden = false;
  document.body.style.overflow = "hidden";
  fitToWindow();
  track.scrollLeft = startAt * track.clientWidth;
  bendPapers();
  playVisibleVideos();
  if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
  $("#viewer-back").focus();
}

function closeViewer(updateUrl = true) {
  if (viewer.hidden) return;
  viewer.hidden = true;
  track.innerHTML = "";
  document.body.style.overflow = "";
  if (updateUrl && location.hash) history.pushState(null, "", location.pathname + location.search);
  if (lastFocus) lastFocus.focus({ preventScroll: true });
  openStack = null;
}

const slides = () => $$(".slide", track);
const currentIndex = () => Math.round(track.scrollLeft / track.clientWidth);

function goTo(index) {
  const all = slides();
  if (index < 0 || index >= all.length) return;
  track.scrollTo({ left: index * track.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
  all[index].scrollTo({ top: 0 });
}

prevButton.addEventListener("click", () => goTo(currentIndex() - 1));
nextButton.addEventListener("click", () => goTo(currentIndex() + 1));
$("#viewer-back").addEventListener("click", () => closeViewer());

// arrows printed on the receipts ("← Next Project →", "← SWIPE FOR PROJECTS →")
track.addEventListener("click", e => {
  const arrow = e.target.closest("[data-go]");
  if (arrow) {
    const i = currentIndex();
    if (arrow.dataset.go === "next") goTo(i + 1 < slides().length ? i + 1 : 0);
    else if (i === 0) closeViewer();
    else goTo(i - 1);
    return;
  }
  // clicking the dark area around a receipt closes the viewer
  if (e.target.classList.contains("slide") && !track.classList.contains("was-dragged")) closeViewer();
});

document.addEventListener("keydown", e => {
  if (!viewer.hidden) {
    if (e.key === "Escape") closeViewer();
    if (e.key === "ArrowRight") goTo(currentIndex() + 1);
    if (e.key === "ArrowLeft") goTo(currentIndex() - 1);
  } else if (e.key === "Escape" && inquiry.classList.contains("open")) {
    closeInquiry();
  }
});

// open the right stack when the page is visited with a link like #posters
function openFromHash() {
  const id = location.hash.slice(1);
  if (id && document.getElementById(id)?.classList.contains("stack")) openViewer(id);
  else closeViewer(false);
}
window.addEventListener("popstate", openFromHash);


/* ---------- paper bend while swiping ---------- */
let settleTimer = null;

function bendPapers() {
  const width = track.clientWidth || 1;
  const all = slides();
  all.forEach((slide, i) => {
    const paper = slide.firstElementChild;
    const receipt = paper.firstElementChild;
    // p = how far this receipt is from the center: -1 (left) … 0 … 1 (right)
    const p = Math.max(-1, Math.min(1, (i * width - track.scrollLeft) / width));
    if (reduceMotion) return;
    paper.style.transform =
      `rotateY(${p * -32}deg) translateZ(${Math.abs(p) * -120}px) skewY(${p * 2.5}deg) scale(${1 - Math.abs(p) * .08})`;
    receipt.style.setProperty("--shade", Math.abs(p).toFixed(3));
    receipt.style.setProperty("--shade-dir", p > 0 ? "90deg" : "270deg");
  });

  const i = currentIndex();
  countLabel.textContent = `${i + 1} / ${all.length}`;
  prevButton.disabled = i <= 0;
  nextButton.disabled = i >= all.length - 1;

  // when swiping stops, the receipt settles with a little wobble
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    const paper = all[currentIndex()]?.firstElementChild;
    if (!paper || reduceMotion) return;
    paper.classList.remove("settle");
    void paper.offsetWidth;
    paper.classList.add("settle");
    playVisibleVideos();
  }, 140);
}
track.addEventListener("scroll", () => requestAnimationFrame(bendPapers), { passive: true });
window.addEventListener("resize", () => { if (!viewer.hidden) { track.scrollLeft = currentIndex() * track.clientWidth; bendPapers(); } });


/* ---------- drag with a mouse (touch screens swipe natively) ---------- */
let drag = null;
track.addEventListener("pointerdown", e => {
  if (e.pointerType !== "mouse" || e.button !== 0 || e.target.closest("button, a, video")) return;
  drag = { x: e.clientX, left: track.scrollLeft, moved: false };
  track.classList.remove("was-dragged");
});
window.addEventListener("pointermove", e => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  if (Math.abs(dx) > 4) { drag.moved = true; track.classList.add("dragging"); }
  if (drag.moved) track.scrollLeft = drag.left - dx;
});
window.addEventListener("pointerup", e => {
  if (!drag) return;
  if (drag.moved) {
    const dx = e.clientX - drag.x;
    const start = Math.round(drag.left / track.clientWidth);
    const target = Math.abs(dx) > track.clientWidth * 0.12 ? start + (dx < 0 ? 1 : -1) : start;
    track.classList.remove("dragging");
    track.classList.add("was-dragged");
    goTo(Math.max(0, Math.min(slides().length - 1, target)));
    setTimeout(() => track.classList.remove("was-dragged"), 50);
  }
  drag = null;
});


/* ---------- videos: muted loops that only play while visible ---------- */
function playVisibleVideos() {
  const i = currentIndex();
  slides().forEach((slide, n) => {
    $$("video", slide).forEach(v => {
      if (n === i) { v.preload = "auto"; v.play().catch(() => {}); }
      else v.pause();
    });
  });
}


/* =========================================================
   6. INQUIRY RECEIPT
   ========================================================= */
const inquiry = $("#inquiry");
const inquiryTab = $("#inquiry-tab");
const form = $("#inquiry-form");
const formMsg = $("#form-msg");
const orderNumber = "#" + String(Math.floor(100000 + Math.random() * 900000));
$("#order-number").textContent = orderNumber;
$("#tab-order").textContent = orderNumber;
$("#order-field").value = orderNumber;
$("#subject-field").value = `New portfolio inquiry — Order ${orderNumber}`;

function openInquiry() {
  inquiry.classList.add("open");
  inquiryTab.setAttribute("aria-expanded", "true");
  document.body.style.overflow = "hidden";
  fitToWindow();
  setTimeout(() => $("#f-name").focus({ preventScroll: true }), 300);
}
function closeInquiry() {
  inquiry.classList.remove("open");
  inquiryTab.setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
  inquiryTab.focus({ preventScroll: true });
}
inquiryTab.addEventListener("click", openInquiry);
// click anywhere outside the receipt to send it back to the corner
inquiry.addEventListener("click", e => { if (e.target === inquiry) closeInquiry(); });

form.addEventListener("submit", async e => {
  e.preventDefault();
  formMsg.textContent = "";
  const name = $("#f-name").value.trim();
  const email = $("#f-email").value.trim();
  const message = $("#f-message").value.trim();

  if (!name) return showError("Add your name first.", "#f-name");
  if (!/^\S+@\S+\.\S+$/.test(email)) return showError("Add an email I can reply to.", "#f-email");
  if (!message) return showError("Tell me a little about what you need.", "#f-message");

  if (!FORM_ENDPOINT) {
    return showError(`The form isn't connected yet. Email me at ${MY_EMAIL}.`);
  }

  const button = $(".send", form);
  button.disabled = true;
  button.textContent = "PRINTING...";
  try {
    const response = await fetch(FORM_ENDPOINT, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error("Send failed");
    $("#confirm-name").textContent = name;
    $("#confirm-order").textContent = orderNumber;
    form.hidden = true;
    $("#confirm").hidden = false;
    form.reset();
  } catch (err) {
    showError(`Something went wrong. Please email me at ${MY_EMAIL}.`);
  } finally {
    button.disabled = false;
    button.textContent = "SEND";
  }
});

function showError(text, field) {
  formMsg.textContent = text;
  if (field) $(field).focus();
}
// clear the message as soon as the visitor edits a field
form.addEventListener("input", () => (formMsg.textContent = ""));


/* =========================================================
   7. START
   If the page was opened with a stack link (like #posters),
   open that stack right away.
   ========================================================= */
openFromHash();
