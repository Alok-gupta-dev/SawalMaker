/* ===================================================
   SawalMaker — storage.js
   All LocalStorage read/write helpers.
   Everything in the app uses these functions.
   =================================================== */

const STORAGE_KEY = 'flashforge_data';

/**
 * Get the full data object from LocalStorage.
 * Returns default structure if nothing is stored yet.
 */
function getData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultData();
    return JSON.parse(raw);
  } catch (e) {
    console.error('SawalMaker: Failed to read storage', e);
    return getDefaultData();
  }
}

/** Write the full data object back to LocalStorage */
function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error('SawalMaker: Failed to save storage', e);
    return false;
  }
}

/** Default data structure */
function getDefaultData() {
  return {
    decks: [],
    quizzes: [],
    progress: {}
  };
}

/* =========================================================
   DECK OPERATIONS
   Each deck: { id, title, source, createdAt, cards: [{question, answer}] }
   ========================================================= */

/** Get all decks */
function getAllDecks() {
  return getData().decks || [];
}

/** Get a single deck by its ID */
function getDeckById(id) {
  const decks = getAllDecks();
  return decks.find(d => d.id === id) || null;
}

/** Save a new deck and return it */
function saveDeck(deck) {
  const data = getData();
  // Assign a unique ID
  deck.id = deck.id || generateId();
  deck.createdAt = deck.createdAt || new Date().toISOString();
  data.decks.push(deck);
  saveData(data);
  return deck;
}

/** Update an existing deck by ID */
function updateDeck(id, updates) {
  const data = getData();
  const idx = data.decks.findIndex(d => d.id === id);
  if (idx === -1) return false;
  data.decks[idx] = { ...data.decks[idx], ...updates };
  saveData(data);
  return true;
}

/** Delete a deck by ID (also removes its quiz and progress) */
function deleteDeck(id) {
  const data = getData();
  data.decks  = data.decks.filter(d => d.id !== id);
  data.quizzes = (data.quizzes || []).filter(q => q.deckId !== id);
  delete data.progress[id];
  saveData(data);
}

/* =========================================================
   QUIZ OPERATIONS
   Each quiz: { id, deckId, title, questions: [{question, options, correctIndex}] }
   ========================================================= */

/** Get quiz for a specific deck */
function getQuizByDeckId(deckId) {
  const quizzes = getData().quizzes || [];
  return quizzes.find(q => q.deckId === deckId) || null;
}

/** Save a new quiz */
function saveQuiz(quiz) {
  const data = getData();
  if (!data.quizzes) data.quizzes = [];
  quiz.id = quiz.id || generateId();
  quiz.createdAt = new Date().toISOString();
  // Remove existing quiz for this deck first
  data.quizzes = data.quizzes.filter(q => q.deckId !== quiz.deckId);
  data.quizzes.push(quiz);
  saveData(data);
  return quiz;
}

/* =========================================================
   PROGRESS OPERATIONS
   progress[deckId] = { learnedCards: Set → stored as Array, lastScore: number }
   ========================================================= */

/** Get progress for a deck */
function getProgress(deckId) {
  const data = getData();
  return data.progress[deckId] || { learnedCards: [], lastScore: null };
}

/** Mark a card index as learned (or unlearned) */
function toggleCardLearned(deckId, cardIndex) {
  const data = getData();
  if (!data.progress[deckId]) {
    data.progress[deckId] = { learnedCards: [], lastScore: null };
  }
  const learned = data.progress[deckId].learnedCards;
  const idx = learned.indexOf(cardIndex);
  if (idx === -1) {
    learned.push(cardIndex);
  } else {
    learned.splice(idx, 1);
  }
  saveData(data);
  return learned.includes(cardIndex); // Return new state
}

/** Save quiz score */
function saveScore(deckId, score, total) {
  const data = getData();
  if (!data.progress[deckId]) {
    data.progress[deckId] = { learnedCards: [], lastScore: null };
  }
  data.progress[deckId].lastScore = { score, total, date: new Date().toISOString() };
  saveData(data);
}

/** Reset progress for a deck */
function resetProgress(deckId) {
  const data = getData();
  data.progress[deckId] = { learnedCards: [], lastScore: null };
  saveData(data);
}

/* =========================================================
   UTILITY
   ========================================================= */

/** Generate a simple unique ID */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

/** Clear ALL SawalMaker data from LocalStorage */
function clearAllData() {
  localStorage.removeItem(STORAGE_KEY);
}
