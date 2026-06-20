// Fallback storage helper for plain browser environment
const storage = {
  loadReviews: async () => {
    if (window.api && typeof window.api.loadReviews === 'function') {
      return await window.api.loadReviews();
    }
    // LocalStorage fallback
    const data = localStorage.getItem('media_reviews');
    return data ? JSON.parse(data) : [];
  },
  saveReviews: async (reviewsList) => {
    if (window.api && typeof window.api.saveReviews === 'function') {
      return await window.api.saveReviews(reviewsList);
    }
    // LocalStorage fallback
    try {
      localStorage.setItem('media_reviews', JSON.stringify(reviewsList));
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }
};

// Application State
let reviews = [];
let currentFilter = 'all';
let searchQuery = '';
let selectedRating = 0;
let activeReviewIdForModal = null; // Store which review is currently open in detail modal

// DOM Elements
const reviewForm = document.getElementById('review-form');
const reviewDateInput = document.getElementById('review-date');
const reviewCategoryInput = document.getElementById('review-category');
const reviewTitleInput = document.getElementById('review-title');
const reviewCreatorInput = document.getElementById('review-creator');
const reviewCastInput = document.getElementById('review-cast');
const ratingValueInput = document.getElementById('review-rating');
const reviewContentInput = document.getElementById('review-content');

const starContainer = document.getElementById('star-rating-container');
const stars = document.querySelectorAll('.star');

const reviewQuoteInput = document.getElementById('review-quote');
const themeToggleBtn = document.getElementById('btn-theme-toggle');

const reviewGridContainer = document.getElementById('review-grid-container');
const emptyStateView = document.getElementById('empty-state-view');

const searchInput = document.getElementById('search-input');
const currentFilterTitle = document.getElementById('current-filter-title');

// Sidebar Statistics Elements
const statTotalCount = document.getElementById('stat-total-count');
const statAvgRating = document.getElementById('stat-avg-rating');
const catBarDrama = document.getElementById('cat-bar-drama');
const catBarMovie = document.getElementById('cat-bar-movie');
const catBarBook = document.getElementById('cat-bar-book');
const catBarPlay = document.getElementById('cat-bar-play');
const catBarEtc = document.getElementById('cat-bar-etc');

// Category Badge Counts
const countAll = document.getElementById('count-all');
const countDrama = document.getElementById('count-drama');
const countMovie = document.getElementById('count-movie');
const countBook = document.getElementById('count-book');
const countPlay = document.getElementById('count-play');
const countEtc = document.getElementById('count-etc');

// Modal Elements
const detailModal = document.getElementById('detail-modal');
const modalCloseBtn = document.getElementById('btn-close-modal');
const modalConfirmBtn = document.getElementById('btn-confirm-modal');
const modalDeleteBtn = document.getElementById('btn-delete-review');

const modalCategory = document.getElementById('modal-category');
const modalTitle = document.getElementById('modal-title');
const modalDate = document.getElementById('modal-date');
const modalCreator = document.getElementById('modal-creator');
const modalCast = document.getElementById('modal-cast');
const modalStars = document.getElementById('modal-stars');
const modalQuote = document.getElementById('modal-quote');
const modalQuoteContainer = document.getElementById('modal-quote-container');
const modalContent = document.getElementById('modal-content');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', async () => {
  // Set default date to today
  const today = new Date().toISOString().split('T')[0];
  reviewDateInput.value = today;

  // Setup Theme
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'light') {
    document.body.classList.add('light-mode');
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('light-mode');
      const isLight = document.body.classList.contains('light-mode');
      localStorage.setItem('theme', isLight ? 'light' : 'dark');
    });
  }

  // Setup Star Rating Interactions
  setupStarRating();

  // Load reviews from Electron Storage or LocalStorage fallback
  try {
    reviews = await storage.loadReviews();
    updateUI();
  } catch (error) {
    console.error("Failed to load reviews:", error);
  }

  // Setup Form Submit
  reviewForm.addEventListener('submit', handleFormSubmit);
  
  // Setup Reset Button
  document.getElementById('btn-reset').addEventListener('click', resetForm);

  // Setup Sidebar Filters
  const filterItems = document.querySelectorAll('.filter-item');
  filterItems.forEach(item => {
    item.addEventListener('click', () => {
      filterItems.forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      currentFilter = item.getAttribute('data-filter');
      currentFilterTitle.textContent = currentFilter === 'all' ? '전체' : currentFilter;
      renderReviews();
    });
  });

  // Setup Search Input
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.toLowerCase().trim();
    renderReviews();
  });

  // Setup Modal Closing
  modalCloseBtn.addEventListener('click', closeModal);
  modalConfirmBtn.addEventListener('click', closeModal);
  modalDeleteBtn.addEventListener('click', handleDeleteReview);

  // Close modal when clicking outside the card
  detailModal.addEventListener('click', (e) => {
    if (e.target === detailModal) {
      closeModal();
    }
  });
});

// --- Star Rating Functionality ---
function setupStarRating() {
  stars.forEach(star => {
    star.addEventListener('mouseover', () => {
      const rating = parseInt(star.getAttribute('data-rating'));
      highlightStars(rating, 'hover');
    });

    star.addEventListener('mouseout', () => {
      resetStars();
    });

    star.addEventListener('click', () => {
      selectedRating = parseInt(star.getAttribute('data-rating'));
      ratingValueInput.value = selectedRating;
      highlightStars(selectedRating, 'active');
    });
  });
}

function highlightStars(rating, className) {
  stars.forEach(star => {
    const starRating = parseInt(star.getAttribute('data-rating'));
    if (starRating <= rating) {
      star.classList.add(className);
    } else {
      star.classList.remove(className);
    }
  });
}

function resetStars() {
  stars.forEach(star => {
    star.classList.remove('hover');
    const starRating = parseInt(star.getAttribute('data-rating'));
    if (starRating <= selectedRating) {
      star.classList.add('active');
    } else {
      star.classList.remove('active');
    }
  });
}

// --- Submit Form Logic ---
async function handleFormSubmit(e) {
  e.preventDefault();

  // Validate rating
  const rating = parseInt(ratingValueInput.value);
  if (rating === 0) {
    alert("평점(별점)을 최소 1점 이상 선택해 주세요!");
    return;
  }

  // Create review object
  const newReview = {
    id: Date.now().toString(),
    date: reviewDateInput.value,
    category: reviewCategoryInput.value,
    title: reviewTitleInput.value.trim(),
    creator: reviewCreatorInput.value.trim() || null, // Allow empty values (optional)
    cast: reviewCastInput.value.trim() || null,       // Allow empty values (optional)
    quote: reviewQuoteInput.value.trim() || null,     // Allow empty values (optional)
    rating: rating,
    content: reviewContentInput.value.trim(),
    createdAt: new Date().toISOString()
  };

  // Add to state and save
  reviews.unshift(newReview); // Show newest first
  
  const result = await storage.saveReviews(reviews);
  if (result.success) {
    // 1. Reset input form
    resetForm();

    // 2. Refresh UI (stats & list)
    updateUI();

    // 3. Show detailed summary modal of the newly created review
    showDetailModal(newReview);
  } else {
    alert("감상평 저장에 실패했습니다: " + result.error);
    // Rollback local state if save failed
    reviews.shift();
  }
}

function resetForm() {
  reviewForm.reset();
  
  // Restore date to today
  const today = new Date().toISOString().split('T')[0];
  reviewDateInput.value = today;

  // Reset category
  reviewCategoryInput.value = "";

  // Reset quote
  reviewQuoteInput.value = "";

  // Reset stars
  selectedRating = 0;
  ratingValueInput.value = "0";
  stars.forEach(star => {
    star.classList.remove('active', 'hover');
  });
}

// --- UI Updates ---
function updateUI() {
  updateStatistics();
  renderReviews();
}

function updateStatistics() {
  const total = reviews.length;
  statTotalCount.textContent = total;

  // Average Rating
  if (total === 0) {
    statAvgRating.textContent = '0.0';
  } else {
    const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / total;
    statAvgRating.textContent = avg.toFixed(1);
  }

  // Count by categories
  const counts = { '드라마': 0, '영화': 0, '책': 0, '연극': 0, '기타': 0 };
  reviews.forEach(r => {
    if (counts[r.category] !== undefined) {
      counts[r.category]++;
    } else {
      counts['기타']++;
    }
  });

  // Update counts badge
  countAll.textContent = total;
  countDrama.textContent = counts['드라마'];
  countMovie.textContent = counts['영화'];
  countBook.textContent = counts['책'];
  countPlay.textContent = counts['연극'];
  countEtc.textContent = counts['기타'];

  // Update distribution progress bar
  if (total === 0) {
    catBarDrama.style.width = '0%';
    catBarMovie.style.width = '0%';
    catBarBook.style.width = '0%';
    catBarPlay.style.width = '0%';
    catBarEtc.style.width = '0%';
  } else {
    catBarDrama.style.width = `${(counts['드라마'] / total) * 100}%`;
    catBarDrama.title = `드라마: ${counts['드라마']}개`;

    catBarMovie.style.width = `${(counts['영화'] / total) * 100}%`;
    catBarMovie.title = `영화: ${counts['영화']}개`;

    catBarBook.style.width = `${(counts['책'] / total) * 100}%`;
    catBarBook.title = `책: ${counts['책']}개`;

    catBarPlay.style.width = `${(counts['연극'] / total) * 100}%`;
    catBarPlay.title = `연극: ${counts['연극']}개`;

    catBarEtc.style.width = `${(counts['기타'] / total) * 100}%`;
    catBarEtc.title = `기타: ${counts['기타']}개`;
  }
}

function renderReviews() {
  // Clear list except empty state
  const cards = reviewGridContainer.querySelectorAll('.review-card');
  cards.forEach(card => card.remove());

  // Filter reviews
  const filtered = reviews.filter(r => {
    const matchesCategory = currentFilter === 'all' || r.category === currentFilter;
    const matchesSearch = searchQuery === '' || 
      r.title.toLowerCase().includes(searchQuery) ||
      (r.creator && r.creator.toLowerCase().includes(searchQuery)) ||
      (r.cast && r.cast.toLowerCase().includes(searchQuery)) ||
      r.content.toLowerCase().includes(searchQuery);
    
    return matchesCategory && matchesSearch;
  });

  if (filtered.length === 0) {
    emptyStateView.style.display = 'flex';
  } else {
    emptyStateView.style.display = 'none';

    filtered.forEach(review => {
      const card = createReviewCard(review);
      reviewGridContainer.appendChild(card);
    });
  }
}

function createReviewCard(review) {
  const card = document.createElement('div');
  // Dynamic categories styling classes
  const catClass = getCategoryClass(review.category);
  card.className = `review-card ${catClass}`;
  card.setAttribute('data-id', review.id);

  // Formatting stars
  const starsString = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
  
  // Format description preview
  const creatorDisplay = review.creator ? `제작자: ${review.creator}` : '제작 정보 없음';

  card.innerHTML = `
    <div class="card-top">
      <span class="card-category">${review.category}</span>
      <span class="card-date">${review.date}</span>
    </div>
    <div class="card-body">
      <h3 class="card-title">${escapeHtml(review.title)}</h3>
      <p class="card-creator">${escapeHtml(creatorDisplay)}</p>
      <p class="card-review-preview">${escapeHtml(review.content)}</p>
    </div>
    <div class="card-bottom">
      <div class="card-stars">${starsString}</div>
      <svg class="card-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <line x1="5" y1="12" x2="19" y2="12"/>
        <polyline points="12 5 19 12 12 19"/>
      </svg>
    </div>
  `;

  // Click card to view details
  card.addEventListener('click', () => {
    showDetailModal(review);
  });

  return card;
}

// Helper to match Korean categories with CSS classes
function getCategoryClass(category) {
  switch (category) {
    case '드라마': return 'drama';
    case '영화': return 'movie';
    case '책': return 'book';
    case '연극': return 'play';
    default: return 'etc';
  }
}

// --- Modal Detailed View ---
function showDetailModal(review) {
  activeReviewIdForModal = review.id;

  // Apply category theme to badge
  modalCategory.className = 'modal-badge ' + getCategoryClass(review.category);
  modalCategory.textContent = review.category;

  modalTitle.textContent = review.title;
  modalDate.textContent = `감상일: ${review.date}`;
  modalCreator.textContent = review.creator || '(작성하지 않음)';
  modalCast.textContent = review.cast || '(작성하지 않음)';
  
  // Stars rating in modal
  modalStars.textContent = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);

  // Quote / Line display
  if (review.quote) {
    modalQuoteContainer.style.display = 'flex';
    modalQuote.textContent = `"${review.quote}"`;
  } else {
    modalQuoteContainer.style.display = 'none';
  }
  
  // Preserve whitespaces/newlines for long thoughts
  modalContent.textContent = review.content;

  // Open overlay
  detailModal.classList.add('open');
}

function closeModal() {
  detailModal.classList.remove('open');
  activeReviewIdForModal = null;
}

// Delete review
async function handleDeleteReview() {
  if (!activeReviewIdForModal) return;

  if (confirm("정말 이 감상 기록을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.")) {
    reviews = reviews.filter(r => r.id !== activeReviewIdForModal);
    const result = await storage.saveReviews(reviews);
    
    if (result.success) {
      closeModal();
      updateUI();
    } else {
      alert("삭제 처리에 실패했습니다: " + result.error);
    }
  }
}

// Utilities
function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
