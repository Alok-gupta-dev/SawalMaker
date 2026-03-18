/* ===================================================
   SawalMaker — flashcards.js
   Handles all flashcard page interactions:
   - Card flip animation
   - Next/Previous navigation
   - Mark as learned
   - Progress saving
   - Completion state
   =================================================== */

// ===== GET DECK ID FROM URL =====
const urlParams = new URLSearchParams(window.location.search);
const deckId = urlParams.get('deck');

// ===== STATE =====
let deck = null;
let currentIndex = 0;
let isFlipped = false;
let learnedCards = [];

// ===== DOM REFERENCES =====
const flashcard      = document.getElementById('flashcard');
const cardQuestion   = document.getElementById('card-question');
const cardAnswer     = document.getElementById('card-answer');
const progressBar    = document.getElementById('progress-bar');
const progressLabel  = document.getElementById('progress-label');
const deckTitle      = document.getElementById('deck-title-display');
const deckCardCount  = document.getElementById('deck-card-count');
const deckLearnedCount = document.getElementById('deck-learned-count');
const btnPrev        = document.getElementById('btn-prev');
const btnNext        = document.getElementById('btn-next');
const btnMarkLearned = document.getElementById('btn-mark-learned');
const learnedBtnText = document.getElementById('learned-btn-text');
const learnedBadge   = document.getElementById('learned-badge');
const cardDots       = document.getElementById('card-dots');
const completionCard = document.getElementById('completion-card');
const completionText = document.getElementById('completion-text');
const quizPrompt     = document.getElementById('quiz-prompt');
const quizPromptLink = document.getElementById('quiz-prompt-link');
const flashcardWrapper = document.getElementById('flashcard-wrapper');

/* ===================================================
   INIT — load deck from LocalStorage
   =================================================== */
function init() {
  if (!deckId) {
    showError('No deck selected. Please go back to the dashboard.');
    return;
  }

  deck = getDeckById(deckId);
  if (!deck || !deck.cards || deck.cards.length === 0) {
    showError('Deck not found or is empty.');
    return;
  }

  // Load saved progress
  const progress = getProgress(deckId);
  learnedCards = progress.learnedCards || [];

  // Set up UI
  deckTitle.textContent = deck.title;
  deckCardCount.textContent = `${deck.cards.length} cards`;

  // Set quiz link
  if (quizPromptLink) quizPromptLink.href = `quiz.html?deck=${deckId}`;

  renderDots();
  showCard(0);
}

/* ===================================================
   SHOW CARD — render the current card
   =================================================== */
function showCard(index) {
  if (!deck) return;

  currentIndex = index;
  const card = deck.cards[index];
  isFlipped = false;

  // Reset flip
  flashcard.classList.remove('flipped');

  // Set content
  cardQuestion.textContent = card.question;
  cardAnswer.textContent   = card.answer;

  // Update progress bar
  const pct = ((index + 1) / deck.cards.length) * 100;
  progressBar.style.width = `${pct}%`;
  progressLabel.textContent = `Card ${index + 1} of ${deck.cards.length}`;

  // Update learned button state
  const isLearned = learnedCards.includes(index);
  updateLearnedButton(isLearned);

  // Update dots
  updateDots();

  // Update learned count
  deckLearnedCount.textContent = `${learnedCards.length} learned`;

  // Update prev/next buttons
  btnPrev.disabled = index === 0;
  btnNext.textContent = index === deck.cards.length - 1 ? 'Done ✓' : 'Next →';
}

/* ===================================================
   FLIP CARD — toggle front/back
   =================================================== */
function flipCard() {
  isFlipped = !isFlipped;
  flashcard.classList.toggle('flipped', isFlipped);
}

// Click on card to flip
flashcard?.addEventListener('click', flipCard);

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  if (e.code === 'Space')      { e.preventDefault(); flipCard(); }
  if (e.code === 'ArrowRight') navigateNext();
  if (e.code === 'ArrowLeft')  navigatePrev();
  if (e.code === 'KeyL')       toggleLearned();
});

/* ===================================================
   NAVIGATION
   =================================================== */
function navigatePrev() {
  if (currentIndex > 0) showCard(currentIndex - 1);
}

function navigateNext() {
  if (currentIndex < deck.cards.length - 1) {
    showCard(currentIndex + 1);
  } else {
    // Last card — show completion
    showCompletion();
  }
}

btnPrev?.addEventListener('click', navigatePrev);
btnNext?.addEventListener('click', navigateNext);

/* ===================================================
   MARK AS LEARNED
   =================================================== */
function toggleLearned() {
  // Toggle in LocalStorage and update local state
  const newState = toggleCardLearned(deckId, currentIndex);
  if (newState) {
    if (!learnedCards.includes(currentIndex)) learnedCards.push(currentIndex);
  } else {
    learnedCards = learnedCards.filter(i => i !== currentIndex);
  }

  updateLearnedButton(newState);
  updateDots();
  deckLearnedCount.textContent = `${learnedCards.length} learned`;

  // Show badge animation if marking as learned
  if (newState) showLearnedBadge();
}

btnMarkLearned?.addEventListener('click', toggleLearned);

function updateLearnedButton(isLearned) {
  if (!learnedBtnText || !btnMarkLearned) return;
  if (isLearned) {
    learnedBtnText.textContent = '✅ Learned!';
    btnMarkLearned.classList.add('is-learned');
  } else {
    learnedBtnText.textContent = '☆ Mark Learned';
    btnMarkLearned.classList.remove('is-learned');
  }
}

function showLearnedBadge() {
  if (!learnedBadge) return;
  learnedBadge.classList.remove('hidden');
  setTimeout(() => learnedBadge.classList.add('hidden'), 1200);
}

/* ===================================================
   DOTS NAVIGATION
   =================================================== */
function renderDots() {
  if (!cardDots || !deck) return;
  cardDots.innerHTML = deck.cards.map((_, i) =>
    `<div class="card-dot" data-index="${i}" title="Card ${i+1}"></div>`
  ).join('');

  cardDots.querySelectorAll('.card-dot').forEach(dot => {
    dot.addEventListener('click', () => showCard(+dot.dataset.index));
  });
}

function updateDots() {
  if (!cardDots) return;
  cardDots.querySelectorAll('.card-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === currentIndex);
    dot.classList.toggle('learned', learnedCards.includes(i));
  });
}

/* ===================================================
   COMPLETION STATE
   =================================================== */
function showCompletion() {
  if (!completionCard) return;

  const total   = deck.cards.length;
  const learned = learnedCards.length;
  const pct     = Math.round((learned / total) * 100);

  completionText.textContent =
    `You've reviewed all ${total} cards and marked ${learned} (${pct}%) as learned.`;

  // Show completion, hide card area
  flashcardWrapper.classList.add('hidden');
  completionCard.classList.remove('hidden');
  quizPrompt?.classList.remove('hidden');

  // Full progress bar
  progressBar.style.width = '100%';
  progressLabel.textContent = `All ${total} cards reviewed`;
}

// Restart button
document.getElementById('btn-restart')?.addEventListener('click', () => {
  flashcardWrapper.classList.remove('hidden');
  completionCard.classList.add('hidden');
  quizPrompt?.classList.add('hidden');
  showCard(0);
});

/* ===================================================
   ERROR STATE
   =================================================== */
function showError(msg) {
  document.querySelector('.flashcards-main').innerHTML = `
    <div class="empty-state" style="margin-top:3rem;">
      <div class="empty-icon">⚠️</div>
      <h3>Oops!</h3>
      <p>${msg}</p>
      <a href="dashboard.html" class="btn btn-primary" style="margin-top:1.5rem;">
        Go to Dashboard
      </a>
    </div>
  `;
}

/* ===== INITIALIZE ===== */
init();
