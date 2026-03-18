/* ===================================================
   SawalMaker — quiz.js
   Handles all quiz page interactions:
   - Multiple choice questions
   - Answer feedback (correct/wrong)
   - Progress bar
   - Score tracking
   - Results screen with score ring
   - Review section
   - Retake quiz
   =================================================== */

// ===== GET DECK ID FROM URL =====
const urlParams = new URLSearchParams(window.location.search);
const deckId    = urlParams.get('deck');

// ===== STATE =====
let quiz          = null;
let deck          = null;
let currentQIndex = 0;
let score         = 0;
let userAnswers   = []; // {questionIndex, selectedOption, correct}
let answered      = false;

// ===== DOM REFERENCES =====
const quizTitleEl     = document.getElementById('quiz-title-display');
const quizQCountEl    = document.getElementById('quiz-question-count');
const quizProgressBar = document.getElementById('quiz-progress-bar');
const quizProgressLbl = document.getElementById('quiz-progress-label');
const questionArea    = document.getElementById('question-area');
const questionNumber  = document.getElementById('question-number');
const questionText    = document.getElementById('question-text');
const optionsGrid     = document.getElementById('options-grid');
const feedbackMsg     = document.getElementById('feedback-msg');
const btnNextQ        = document.getElementById('btn-next-question');
const resultsScreen   = document.getElementById('results-screen');
const finalScore      = document.getElementById('final-score');
const finalTotal      = document.getElementById('final-total');
const scoreLabel      = document.getElementById('score-label');
const resultsEmoji    = document.getElementById('results-emoji');
const ringFill        = document.getElementById('ring-fill');
const ringPercent     = document.getElementById('ring-percent');
const reviewList      = document.getElementById('review-list');

/* ===================================================
   INIT — load quiz from LocalStorage
   =================================================== */
function init() {
  if (!deckId) {
    showError('No quiz found. Please go back to the dashboard.');
    return;
  }

  deck = getDeckById(deckId);
  quiz = getQuizByDeckId(deckId);

  if (!quiz || !quiz.questions || quiz.questions.length === 0) {
    showError('Quiz not found or has no questions. Generate it from the dashboard.');
    return;
  }
  if (!deck) {
    showError('Deck not found.');
    return;
  }

  // Set header info
  quizTitleEl.textContent  = quiz.title || deck.title;
  quizQCountEl.textContent = `${quiz.questions.length} questions`;

  // Start
  showQuestion(0);
}

/* ===================================================
   SHOW QUESTION
   =================================================== */
function showQuestion(index) {
  currentQIndex = index;
  answered      = false;
  const q = quiz.questions[index];

  // Progress
  const pct = (index / quiz.questions.length) * 100;
  quizProgressBar.style.width = `${pct}%`;
  quizProgressLbl.textContent = `Question ${index + 1} of ${quiz.questions.length}`;

  // Question content
  questionNumber.textContent = `Q${index + 1}`;
  questionText.textContent   = q.question;

  // Hide next button and feedback
  btnNextQ.classList.add('hidden');
  feedbackMsg.classList.add('hidden');
  feedbackMsg.textContent = '';
  feedbackMsg.className   = 'feedback-msg hidden';

  // Render options
  const letters = ['A', 'B', 'C', 'D'];
  optionsGrid.innerHTML = q.options.map((opt, i) => `
    <button class="option-btn" data-index="${i}" ${answered ? 'disabled' : ''}>
      <span class="option-letter">${letters[i]}</span>
      ${escapeHtml(opt)}
    </button>
  `).join('');

  // Attach click handlers
  optionsGrid.querySelectorAll('.option-btn').forEach(btn => {
    btn.addEventListener('click', () => handleAnswer(+btn.dataset.index));
  });
}

/* ===================================================
   HANDLE ANSWER
   =================================================== */
function handleAnswer(selectedIndex) {
  if (answered) return;
  answered = true;

  const q             = quiz.questions[currentQIndex];
  const isCorrect     = selectedIndex === q.correctIndex;

  if (isCorrect) score++;

  // Record user answer
  userAnswers.push({
    questionIndex: currentQIndex,
    question:      q.question,
    selectedIndex,
    selectedText:  q.options[selectedIndex],
    correctIndex:  q.correctIndex,
    correctText:   q.options[q.correctIndex],
    correct:       isCorrect
  });

  // Visual feedback on buttons
  optionsGrid.querySelectorAll('.option-btn').forEach(btn => {
    btn.disabled = true;
    const idx = +btn.dataset.index;
    if (idx === q.correctIndex) {
      btn.classList.add('correct');
    } else if (idx === selectedIndex && !isCorrect) {
      btn.classList.add('wrong');
    }
  });

  // Feedback message
  feedbackMsg.classList.remove('hidden');
  if (isCorrect) {
    feedbackMsg.textContent = '✅ Correct! Well done!';
    feedbackMsg.className   = 'feedback-msg correct-msg';
  } else {
    feedbackMsg.textContent = `❌ Not quite. The correct answer is: "${q.options[q.correctIndex]}"`;
    feedbackMsg.className   = 'feedback-msg wrong-msg';
  }

  // Show next / finish button
  btnNextQ.classList.remove('hidden');
  const isLast = currentQIndex === quiz.questions.length - 1;
  btnNextQ.textContent = isLast ? 'See Results 🎯' : 'Next Question →';
}

// ===== NEXT QUESTION BUTTON =====
btnNextQ?.addEventListener('click', () => {
  if (currentQIndex < quiz.questions.length - 1) {
    showQuestion(currentQIndex + 1);
  } else {
    showResults();
  }
});

/* ===================================================
   RESULTS SCREEN
   =================================================== */
function showResults() {
  // Hide quiz area, show results
  questionArea.classList.add('hidden');
  resultsScreen.classList.remove('hidden');

  const total = quiz.questions.length;
  const pct   = Math.round((score / total) * 100);

  // Save score to LocalStorage
  saveScore(deckId, score, total);

  // Fill score display
  finalScore.textContent = score;
  finalTotal.textContent = `/${total}`;

  // Score ring animation (circumference = 2π × 50 ≈ 314)
  const circumference = 314;
  const offset = circumference - (pct / 100) * circumference;
  setTimeout(() => {
    if (ringFill) ringFill.style.strokeDashoffset = offset;
  }, 200);
  ringPercent.textContent = `${pct}%`;

  // Full progress bar
  quizProgressBar.style.width = '100%';
  quizProgressLbl.textContent = `All ${total} questions answered`;

  // Score label and emoji
  const { label, emoji, color } = getScoreMessage(pct);
  scoreLabel.textContent        = label;
  resultsEmoji.textContent      = emoji;
  if (ringFill) ringFill.style.stroke = color;

  // Render review
  renderReview();
}

function getScoreMessage(pct) {
  if (pct === 100) return { label: 'Perfect score! 🔥 You nailed it!',   emoji: '🏆', color: '#FFB84D' };
  if (pct >= 80)   return { label: 'Excellent work! Almost perfect!',     emoji: '🎯', color: '#4ECDC4' };
  if (pct >= 60)   return { label: 'Good job! A bit more practice helps.', emoji: '👍', color: '#6C63FF' };
  if (pct >= 40)   return { label: 'Keep going! Review the material again.', emoji: '📚', color: '#FFB84D' };
  return              { label: 'Keep studying — you\'ll get there!',     emoji: '💪', color: '#FF6B6B' };
}

/* ===================================================
   REVIEW SECTION
   =================================================== */
function renderReview() {
  if (!reviewList) return;

  reviewList.innerHTML = userAnswers.map((a, i) => `
    <div class="review-item ${a.correct ? 'correct' : 'wrong'}">
      <p class="review-q">Q${i+1}: ${escapeHtml(a.question)}</p>
      <p class="review-your">Your answer: ${escapeHtml(a.selectedText)}</p>
      ${!a.correct ? `<p class="review-correct">Correct: ${escapeHtml(a.correctText)}</p>` : ''}
    </div>
  `).join('');
}

/* ===================================================
   RETAKE QUIZ
   =================================================== */
document.getElementById('btn-retake')?.addEventListener('click', () => {
  // Reset state
  currentQIndex = 0;
  score         = 0;
  userAnswers   = [];
  answered      = false;

  // Reset UI
  resultsScreen.classList.add('hidden');
  questionArea.classList.remove('hidden');

  showQuestion(0);
});

/* ===================================================
   ERROR STATE
   =================================================== */
function showError(msg) {
  document.querySelector('.quiz-main').innerHTML = `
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

/* ===== UTILITY ===== */
function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

/* ===== INITIALIZE ===== */
init();
