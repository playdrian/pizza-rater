const STORAGE_KEY = "pizza-rater:ratings";
const categories = ["crust", "sauce", "cheese", "toppings", "value", "vibe"];

const form = document.querySelector("#rating-form");
const list = document.querySelector("#ratings-list");
const template = document.querySelector("#rating-template");
const emptyState = document.querySelector("#empty-state");
const sortMode = document.querySelector("#sort-mode");
const clearAll = document.querySelector("#clear-all");

const statCount = document.querySelector("#stat-count");
const statAverage = document.querySelector("#stat-average");
const statBest = document.querySelector("#stat-best");
const liveScore = document.querySelector("#live-score");
const liveVerdict = document.querySelector("#live-verdict");
const balanceScore = document.querySelector("#balance-score");
const signatureScore = document.querySelector("#signature-score");
const toast = document.querySelector("#toast");
const confettiLayer = document.querySelector("#confetti-layer");

let ratings = loadRatings();
let toastTimer;

categories.forEach((category) => {
  const input = document.querySelector(`#${category}`);
  const output = document.querySelector(`#${category}-output`);
  input.addEventListener("input", () => {
    output.value = input.value;
    updateSliderVisual(input);
    renderLivePreview();
  });
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const scores = Object.fromEntries(
    categories.map((category) => [category, Number(formData.get(category))])
  );
  const traits = formData.getAll("traits");
  const score = getAverageScore(scores);

  const name = formData.get("name").trim();

  ratings.unshift({
    id: getId(),
    name: name || "Untitled pizza",
    style: formData.get("style"),
    notes: formData.get("notes").trim(),
    traits,
    scores,
    score,
    createdAt: new Date().toISOString(),
  });

  saveRatings();
  form.reset();
  resetSliders();
  render();
  celebrate(`Saved ${name || "that slice"} at ${score.toFixed(1)}/10`);
});

sortMode.addEventListener("change", render);

clearAll.addEventListener("click", () => {
  if (!ratings.length) return;
  ratings = [];
  saveRatings();
  render();
});

list.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete]");
  if (!deleteButton) return;

  ratings = ratings.filter((rating) => rating.id !== deleteButton.dataset.delete);
  saveRatings();
  render();
});

function loadRatings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

function saveRatings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ratings));
  } catch {
    // The app still works for the current page if browser storage is unavailable.
  }
}

function resetSliders() {
  categories.forEach((category) => {
    const slider = document.querySelector(`#${category}`);
    slider.value = 8;
    document.querySelector(`#${category}-output`).value = 8;
    updateSliderVisual(slider);
  });
}

function updateSliderVisual(slider) {
  const min = Number(slider.min);
  const max = Number(slider.max);
  const value = Number(slider.value);
  const fill = ((value - min) / (max - min)) * 100;
  slider.style.setProperty("--fill", `${fill}%`);
}

function getAverageScore(scores) {
  const total = categories.reduce((sum, category) => sum + scores[category], 0);
  return Number((total / categories.length).toFixed(1));
}

function getSortedRatings() {
  const mode = sortMode.value;
  const copy = [...ratings];

  if (mode === "name") {
    return copy.sort((a, b) => a.name.localeCompare(b.name));
  }

  if (mode === "recent") {
    return copy.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  return copy.sort((a, b) => b.score - a.score || new Date(b.createdAt) - new Date(a.createdAt));
}

function render() {
  const sortedRatings = getSortedRatings();
  list.replaceChildren();
  emptyState.classList.toggle("is-hidden", ratings.length > 0);

  sortedRatings.forEach((rating) => {
    const item = template.content.firstElementChild.cloneNode(true);
    const rank = sortedRatings.indexOf(rating) + 1;
    item.classList.toggle("is-champion", rank === 1);
    item.querySelector("[data-score]").textContent = rating.score.toFixed(1);
    item.querySelector("[data-name]").textContent = rating.name;
    item.querySelector("[data-meta]").textContent = `${rating.style} • ${formatDate(rating.createdAt)}`;
    item.querySelector("[data-delete]").dataset.delete = rating.id;
    item.querySelector("[data-rank]").textContent = rank === 1 ? "Current champion" : `Rank ${rank}`;

    const bars = item.querySelector("[data-bars]");
    categories.forEach((category) => {
      const bar = document.createElement("div");
      bar.className = "score-bar";
      bar.innerHTML = `
        <span><b>${labelFor(category)}</b><b>${rating.scores[category]}</b></span>
        <div class="score-bar-track"><div class="score-bar-fill" style="width: ${rating.scores[category] * 10}%"></div></div>
      `;
      bars.append(bar);
    });

    const traits = item.querySelector("[data-traits]");
    rating.traits.forEach((trait) => {
      const tag = document.createElement("span");
      tag.textContent = trait;
      traits.append(tag);
    });

    if (!rating.traits.length) {
      const tag = document.createElement("span");
      tag.textContent = getSignature(rating.scores);
      traits.append(tag);
    }

    item.querySelector("[data-verdict]").textContent = getVerdict(rating.score);
    item.querySelector("[data-notes]").textContent = rating.notes || "No notes added.";
    list.append(item);
  });

  renderStats();
}

function renderStats() {
  statCount.textContent = ratings.length;
  statAverage.textContent = ratings.length
    ? (ratings.reduce((sum, rating) => sum + rating.score, 0) / ratings.length).toFixed(1)
    : "0.0";

  const best = [...ratings].sort((a, b) => b.score - a.score)[0];
  statBest.textContent = best ? best.name : "None";
}

function renderLivePreview() {
  const scores = Object.fromEntries(
    categories.map((category) => [category, Number(document.querySelector(`#${category}`).value)])
  );
  const score = getAverageScore(scores);
  liveScore.textContent = score.toFixed(1);
  liveVerdict.textContent = getVerdict(score);
  balanceScore.textContent = getBalance(scores);
  signatureScore.textContent = getSignature(scores);
}

function getVerdict(score) {
  if (score >= 9.3) return "Legend slice";
  if (score >= 8.5) return "Table favorite";
  if (score >= 7.5) return "Great slice";
  if (score >= 6.2) return "Solid pie";
  if (score >= 4.8) return "Needs a tweak";
  return "Emergency slice";
}

function getBalance(scores) {
  const values = Object.values(scores);
  const spread = Math.max(...values) - Math.min(...values);

  if (spread <= 1) return "Beautifully balanced";
  if (spread <= 3) return "Mostly balanced";
  return "Big personality";
}

function getSignature(scores) {
  const [category] = categories
    .map((name) => [name, scores[name]])
    .sort((a, b) => b[1] - a[1])[0];

  return `${labelFor(category)}-forward`;
}

function celebrate(message) {
  showToast(message);
  launchConfetti();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2200);
}

function launchConfetti() {
  const colors = ["#c7422d", "#f4b84a", "#2f7b55", "#3b6d8f", "#fff4df"];
  confettiLayer.replaceChildren();

  for (let index = 0; index < 28; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${8 + Math.random() * 84}%`;
    piece.style.background = colors[index % colors.length];
    piece.style.animationDelay = `${Math.random() * 160}ms`;
    piece.style.transform = `rotate(${Math.random() * 180}deg)`;
    confettiLayer.append(piece);
  }

  setTimeout(() => confettiLayer.replaceChildren(), 1300);
}

function labelFor(category) {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function getId() {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

categories.forEach((category) => updateSliderVisual(document.querySelector(`#${category}`)));
renderLivePreview();
render();
