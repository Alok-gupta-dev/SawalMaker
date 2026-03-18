/* ===================================================
   SawalMaker — app.js
   Groq API — Free, Fast, India mein perfectly kaam karta hai
   API key LocalStorage mein safe — never in code
=================================================== */

/* ===== TOAST ===== */
function showToast(message, type = 'info') {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('show')));
  setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 400); }, 3500);
}

/* ===================================================
   API KEY — LocalStorage mein save, never in code
=================================================== */
const API_KEY_STORAGE = 'sawalmaker_api_key';
function getApiKey()     { return localStorage.getItem(API_KEY_STORAGE) || ''; }
function saveApiKey(key) { localStorage.setItem(API_KEY_STORAGE, key.trim()); }
function deleteApiKey()  { localStorage.removeItem(API_KEY_STORAGE); }
function hasApiKey()     { return getApiKey().length > 0; }

/* ===================================================
   GROQ API CALLER
   Model: llama-3.3-70b-versatile — fast + accurate
   Free tier: 14,400 requests/day — kaafi hai!
=================================================== */
async function callGroq(prompt) {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error('API key nahi hai! Pehle setup karo.');

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.7,
      max_tokens: 3000,
      messages: [
        {
          role: 'system',
          content: 'You are SawalMaker, an expert study assistant. You ONLY respond with raw valid JSON — no markdown, no backticks, no explanation. Just the JSON object.'
        },
        {
          role: 'user',
          content: prompt
        }
      ]
    })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = err?.error?.message || `Error ${res.status}`;
    throw new Error(msg);
  }

  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content?.trim();
  if (!raw) throw new Error('Empty response. Dobara try karo.');

  // Strip markdown fences if any
  const clean = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(clean);
  } catch (_) {
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) { try { return JSON.parse(match[0]); } catch (_2) {} }
    console.error('Bad response:', clean);
    throw new Error('Invalid response. Dobara try karo.');
  }
}

/* ===================================================
   GENERATE FLASHCARDS FROM YOUTUBE
=================================================== */
async function generateFromYouTube(url, deckTitle) {
  const title = deckTitle || 'YouTube Study Deck';
  return await callGroq(`A student wants to study from this YouTube video: ${url}
Topic: "${title}"

Create exactly 10 high-quality study flashcards about this topic. Cover key concepts, definitions, important facts, and main points.

Reply with ONLY this JSON (no markdown, no backticks):
{"title":"${title}","cards":[{"question":"Question?","answer":"Answer in 1-3 sentences."},{"question":"Question 2?","answer":"Answer 2."}]}`);
}

/* ===================================================
   GENERATE FLASHCARDS FROM NOTES
=================================================== */
async function generateFromNotes(content, deckTitle) {
  const title = deckTitle || 'Study Deck';
  return await callGroq(`Create exactly 10 high-quality study flashcards from this content:
---
${content.slice(0, 4000)}
---

Reply with ONLY this JSON (no markdown, no backticks):
{"title":"${title}","cards":[{"question":"Question?","answer":"Concise answer."},{"question":"Question 2?","answer":"Answer 2."}]}`);
}

/* ===================================================
   GENERATE QUIZ FROM FLASHCARDS
=================================================== */
async function generateQuiz(cards, deckTitle) {
  const title = deckTitle || 'Quiz';
  const cardsText = cards.slice(0, 10)
    .map((c, i) => `${i+1}. Q: ${c.question} | A: ${c.answer}`)
    .join('\n');

  return await callGroq(`Create one MCQ per flashcard from these:
${cardsText}

Rules:
- Exactly 4 options per question
- Vary correctIndex randomly (0, 1, 2, or 3) — NOT always 0
- Wrong options should be plausible but clearly wrong

Reply with ONLY this JSON (no markdown, no backticks):
{"title":"${title}","questions":[{"question":"Full question?","options":["Option A","Option B","Option C","Option D"],"correctIndex":2}]}`);
}

/* ===================================================
   DASHBOARD
=================================================== */
if (document.body.classList.contains('dashboard-page')) {

  const apiCard   = document.getElementById('api-key-card');
  const apiInput  = document.getElementById('gemini-api-key-input');

  /* ===== API KEY UI ===== */
  function updateApiUI() {
    const navLabel = document.getElementById('nav-key-label');
    const keyStatus = document.getElementById('key-status');
    if (hasApiKey()) {
      if (navLabel) navLabel.textContent = '🔑 Manage Key';
      if (apiInput) apiInput.placeholder = 'Naya key daalne ke liye yahan paste karo...';
      if (keyStatus) keyStatus.innerHTML = '<span style="color:var(--secondary);font-size:0.85rem;font-weight:600;">✅ API Key active hai</span>';
    } else {
      if (navLabel) navLabel.textContent = 'Setup Key';
      if (apiInput) apiInput.placeholder = 'gsk_...';
      if (keyStatus) keyStatus.innerHTML = '<span style="color:var(--danger);font-size:0.85rem;font-weight:600;">⚠️ Key nahi hai — generate nahi hoga</span>';
    }
  }

  // Navbar button — toggle API card
  document.getElementById('btn-show-api-setup')?.addEventListener('click', () => {
    const isHidden = apiCard?.classList.contains('hidden');
    if (isHidden) {
      apiCard?.classList.remove('hidden');
      apiInput?.focus();
    } else {
      apiCard?.classList.add('hidden');
    }
  });

  document.getElementById('btn-close-api')?.addEventListener('click', () => {
    apiCard?.classList.add('hidden');
  });

  document.getElementById('btn-save-api-key')?.addEventListener('click', () => {
    const key = apiInput?.value.trim();
    if (!key || key.length < 10) {
      showToast('❌ Valid Groq API key paste karo', 'error');
      return;
    }
    saveApiKey(key);
    if (apiInput) apiInput.value = '';
    apiCard?.classList.add('hidden');
    updateApiUI();
    showToast('✅ API key save ho gayi! Ab generate karo!', 'success');
  });

  document.getElementById('btn-delete-api-key')?.addEventListener('click', () => {
    if (confirm('API key delete karo? Generate karna band ho jaayega.')) {
      deleteApiKey();
      if (apiInput) apiInput.value = '';
      updateApiUI();
      showToast('🗑 Key delete ho gayi.', 'info');
    }
  });

  apiInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('btn-save-api-key')?.click();
  });

  /* ===== TABS ===== */
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`)?.classList.add('active');
    });
  });

  /* ===== CHAR COUNTER ===== */
  const notesEl = document.getElementById('notes-input');
  const charEl  = document.getElementById('char-count');
  notesEl?.addEventListener('input', () => { if (charEl) charEl.textContent = notesEl.value.length; });

  /* ===== HELPERS ===== */
  function getInput() {
    const tab = document.querySelector('.tab-btn.active')?.dataset.tab;
    if (tab === 'youtube') return { type: 'youtube', value: document.getElementById('youtube-url')?.value.trim() || '' };
    return { type: 'notes', value: document.getElementById('notes-input')?.value.trim() || '' };
  }

  function setLoading(show, text = 'Generating...') {
    document.getElementById('loading')?.classList.toggle('hidden', !show);
    const t = document.getElementById('loading-text');
    if (t) t.textContent = text;
    document.getElementById('btn-generate-flashcards').disabled = show;
    document.getElementById('btn-generate-quiz').disabled = show;
  }

  function isYouTubeURL(url) {
    return /youtube\.com\/watch|youtu\.be\/|youtube\.com\/shorts/.test(url);
  }

  function clearInputs() {
    ['youtube-url', 'notes-input', 'deck-title'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    if (charEl) charEl.textContent = '0';
  }

  function checkBeforeGenerate(input) {
    if (!input.value) {
      showToast(input.type === 'youtube' ? '⚠️ YouTube link paste karo!' : '⚠️ Notes daalo pehle!', 'error');
      return false;
    }
    if (input.type === 'youtube' && !isYouTubeURL(input.value)) {
      showToast('⚠️ Valid YouTube link chahiye (youtube.com ya youtu.be)', 'error');
      return false;
    }
    if (!hasApiKey()) {
      showToast('⚠️ Pehle Groq API key setup karo! "Setup Key" pe click karo.', 'error');
      apiCard?.classList.remove('hidden');
      apiInput?.focus();
      return false;
    }
    return true;
  }

  /* ===== GENERATE FLASHCARDS ===== */
  document.getElementById('btn-generate-flashcards')?.addEventListener('click', async () => {
    const input = getInput();
    const title = document.getElementById('deck-title')?.value.trim();
    if (!checkBeforeGenerate(input)) return;

    setLoading(true, input.type === 'youtube' ? '🎬 YouTube topic se flashcards bana raha hoon...' : '📝 Notes se flashcards bana raha hoon...');

    try {
      const deckData = input.type === 'youtube'
        ? await generateFromYouTube(input.value, title)
        : await generateFromNotes(input.value, title);

      if (!deckData?.cards?.length) throw new Error('Cards generate nahi hue. Dobara try karo.');

      const deck = saveDeck({
        title: deckData.title || title || 'Study Deck',
        source: input.type,
        sourceValue: input.value,
        cards: deckData.cards
      });

      // Auto quiz silently
      try {
        setLoading(true, '📝 Quiz bhi bana raha hoon...');
        const quizData = await generateQuiz(deckData.cards, deckData.title);
        if (quizData?.questions?.length) {
          saveQuiz({ deckId: deck.id, title: quizData.title, questions: quizData.questions });
        }
      } catch (e) { console.warn('Quiz gen failed:', e); }

      setLoading(false);
      showToast(`✅ ${deck.cards.length} flashcards ready — "${deck.title}"!`, 'success');
      clearInputs();
      renderDecks();
      setTimeout(() => { window.location.href = `flashcards.html?deck=${deck.id}`; }, 1500);

    } catch (err) {
      setLoading(false);
      console.error(err);
      showToast(`❌ ${err.message}`, 'error');
    }
  });

  /* ===== GENERATE QUIZ ===== */
  document.getElementById('btn-generate-quiz')?.addEventListener('click', async () => {
    const input = getInput();
    const title = document.getElementById('deck-title')?.value.trim();
    if (!checkBeforeGenerate(input)) return;

    setLoading(true, '📝 Quiz generate ho rahi hai...');

    try {
      const deckData = input.type === 'youtube'
        ? await generateFromYouTube(input.value, title)
        : await generateFromNotes(input.value, title);

      if (!deckData?.cards?.length) throw new Error('Content generate nahi hua. Dobara try karo.');

      const deck = saveDeck({
        title: deckData.title || title || 'Study Deck',
        source: input.type,
        sourceValue: input.value,
        cards: deckData.cards
      });

      setLoading(true, '🧠 Quiz questions bana raha hoon...');
      const quizData = await generateQuiz(deckData.cards, deckData.title);
      if (!quizData?.questions?.length) throw new Error('Quiz generate nahi hua. Dobara try karo.');

      saveQuiz({ deckId: deck.id, title: quizData.title, questions: quizData.questions });
      setLoading(false);
      showToast(`✅ Quiz ready — ${quizData.questions.length} questions!`, 'success');
      clearInputs();
      renderDecks();
      setTimeout(() => { window.location.href = `quiz.html?deck=${deck.id}`; }, 1500);

    } catch (err) {
      setLoading(false);
      console.error(err);
      showToast(`❌ ${err.message}`, 'error');
    }
  });

  /* ===== RENDER DECKS ===== */
  function renderDecks() {
    const decks = getAllDecks();
    const grid  = document.getElementById('decks-grid');
    const empty = document.getElementById('empty-state');
    if (!grid) return;

    if (!decks.length) {
      empty?.classList.remove('hidden');
      grid.innerHTML = '';
      return;
    }
    empty?.classList.add('hidden');

    const sorted = [...decks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    grid.innerHTML = sorted.map(deck => {
      const progress  = getProgress(deck.id);
      const learned   = progress.learnedCards?.length || 0;
      const hasQuiz   = !!getQuizByDeckId(deck.id);
      const lastScore = progress.lastScore;
      const icon = deck.source === 'youtube' ? '🎬' : '📝';
      const date = new Date(deck.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

      return `<div class="deck-card">
        <div class="deck-card-icon">${icon}</div>
        <div class="deck-card-title">${escapeHtml(deck.title)}</div>
        <div class="deck-card-meta">
          ${deck.cards.length} cards
          ${learned > 0 ? `· ${learned} learned` : ''}
          ${lastScore ? `· Score: ${lastScore.score}/${lastScore.total}` : ''}
          · ${date}
        </div>
        <div class="deck-card-actions">
          <a href="flashcards.html?deck=${deck.id}" class="btn btn-primary btn-sm">🃏 Study</a>
          ${hasQuiz ? `<a href="quiz.html?deck=${deck.id}" class="btn btn-secondary btn-sm">📝 Quiz</a>` : ''}
          <button class="deck-delete-btn" data-delete-id="${deck.id}">🗑 Delete</button>
        </div>
      </div>`;
    }).join('');

    grid.querySelectorAll('[data-delete-id]').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); openDeleteModal(btn.dataset.deleteId); });
    });
  }

  /* ===== DELETE MODAL ===== */
  let pendingDeleteId = null;
  function openDeleteModal(id) {
    pendingDeleteId = id;
    document.getElementById('delete-modal')?.classList.remove('hidden');
  }
  document.getElementById('modal-cancel')?.addEventListener('click', () => {
    pendingDeleteId = null;
    document.getElementById('delete-modal')?.classList.add('hidden');
  });
  document.getElementById('modal-confirm')?.addEventListener('click', () => {
    if (pendingDeleteId) { deleteDeck(pendingDeleteId); showToast('Deck delete ho gaya.', 'info'); renderDecks(); }
    pendingDeleteId = null;
    document.getElementById('delete-modal')?.classList.add('hidden');
  });
  document.getElementById('delete-modal')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) { pendingDeleteId = null; e.currentTarget.classList.add('hidden'); }
  });

  /* ===== CLEAR ALL ===== */
  document.getElementById('btn-clear-all')?.addEventListener('click', () => {
    const decks = getAllDecks();
    if (!decks.length) { showToast('Koi deck nahi hai.', 'info'); return; }
    if (confirm(`Saare ${decks.length} deck(s) delete karo?`)) {
      clearAllData(); renderDecks(); showToast('Sab clear ho gaya.', 'info');
    }
  });

  /* ===== INIT ===== */
  updateApiUI();
  renderDecks();
}

/* ===== UTILITY ===== */
function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}
