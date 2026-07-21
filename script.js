/* =========================================================
   LEDGER Expense Tracker
   script.js
   All app logic: storage, CRUD, filtering, search, validation
   ========================================================= */

(function () {
  'use strict';

  /* ---------------- Constants ---------------- */
  const STORAGE_KEY = 'ledger.transactions.v1';
  const CATEGORIES = ['Food', 'Travel', 'Shopping', 'Bills', 'Salary', 'Entertainment', 'Others'];

  /* ---------------- DOM references ---------------- */
  const form = document.getElementById('transactionForm');
  const editIdInput = document.getElementById('editId');
  const amountInput = document.getElementById('amount');
  const descriptionInput = document.getElementById('description');
  const categoryInput = document.getElementById('category');
  const dateInput = document.getElementById('date');
  const submitBtn = document.getElementById('submitBtn');
  const cancelEditBtn = document.getElementById('cancelEditBtn');

  const expenseTypeBtn = document.getElementById('expenseTypeBtn');
  const incomeTypeBtn = document.getElementById('incomeTypeBtn');

  const searchInput = document.getElementById('searchInput');
  const categoryFilter = document.getElementById('categoryFilter');

  const transactionListEl = document.getElementById('transactionList');
  const emptyStateEl = document.getElementById('emptyState');
  const historyCountEl = document.getElementById('historyCount');

  const totalBalanceEl = document.getElementById('totalBalance');
  const totalIncomeEl = document.getElementById('totalIncome');
  const totalExpenseEl = document.getElementById('totalExpense');
  const balanceSubEl = document.getElementById('balanceSub');
  const incomeCountEl = document.getElementById('incomeCount');
  const expenseCountEl = document.getElementById('expenseCount');

  const toastEl = document.getElementById('toast');
  const todayDateEl = document.getElementById('todayDate');

  /* ---------------- State ---------------- */
  let transactions = loadTransactions();
  let currentType = 'expense'; // default toggle state
  let searchTerm = '';
  let activeCategory = 'all';

  /* ================= INITIALISATION ================= */
  init();

  function init() {
    // Default the date field to today, cap it so future dates aren't picked accidentally
    const todayISO = new Date().toISOString().split('T')[0];
    dateInput.value = todayISO;
    dateInput.max = todayISO;

    todayDateEl.textContent = new Date().toLocaleDateString('en-IN', {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
    });

    render();
    bindEvents();
  }

  /* ================= EVENT BINDING ================= */
  function bindEvents() {
    expenseTypeBtn.addEventListener('click', () => setType('expense'));
    incomeTypeBtn.addEventListener('click', () => setType('income'));

    form.addEventListener('submit', handleFormSubmit);
    cancelEditBtn.addEventListener('click', exitEditMode);

    searchInput.addEventListener('input', (e) => {
      searchTerm = e.target.value.trim().toLowerCase();
      render();
    });

    categoryFilter.addEventListener('change', (e) => {
      activeCategory = e.target.value;
      render();
    });

    // Event delegation for edit/delete buttons inside the list
    transactionListEl.addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-action="edit"]');
      const deleteBtn = e.target.closest('[data-action="delete"]');

      if (editBtn) enterEditMode(editBtn.dataset.id);
      if (deleteBtn) deleteTransaction(deleteBtn.dataset.id);
    });

    // Clear inline validation state as the user types
    [amountInput, descriptionInput, dateInput].forEach((el) => {
      el.addEventListener('input', () => clearFieldError(el));
    });
  }

  /* ================= TYPE TOGGLE ================= */
  function setType(type) {
    currentType = type;
    expenseTypeBtn.classList.toggle('active', type === 'expense');
    incomeTypeBtn.classList.toggle('active', type === 'income');
    expenseTypeBtn.setAttribute('aria-checked', type === 'expense');
    incomeTypeBtn.setAttribute('aria-checked', type === 'income');

    // When switching to income, default category to Salary for convenience (still editable)
    if (type === 'income' && categoryInput.value !== 'Salary') {
      categoryInput.value = 'Salary';
    }
  }

  /* ================= FORM SUBMIT (ADD / UPDATE) ================= */
  function handleFormSubmit(e) {
    e.preventDefault();

    const isValid = validateForm();
    if (!isValid) {
      showToast('Please fix the highlighted fields.', 'error');
      return;
    }

    const payload = {
      id: editIdInput.value || crypto.randomUUID(),
      type: currentType,
      amount: parseFloat(amountInput.value),
      description: descriptionInput.value.trim(),
      category: categoryInput.value,
      date: dateInput.value,
    };

    if (editIdInput.value) {
      // Update existing transaction
      transactions = transactions.map((t) => (t.id === payload.id ? payload : t));
      showToast('Entry updated.', 'success');
    } else {
      transactions.push(payload);
      showToast(currentType === 'income' ? 'Income added.' : 'Expense added.', 'success');
    }

    saveTransactions();
    exitEditMode();
    render();
  }

  /* ================= VALIDATION ================= */
  function validateForm() {
    let valid = true;

    // Amount: required, numeric, greater than 0
    const amountVal = parseFloat(amountInput.value);
    if (!amountInput.value || isNaN(amountVal) || amountVal <= 0) {
      setFieldError(amountInput, 'amountError', 'Enter an amount greater than 0.');
      valid = false;
    } else {
      clearFieldError(amountInput, 'amountError');
    }

    // Description: required, not just whitespace
    if (!descriptionInput.value.trim()) {
      setFieldError(descriptionInput, 'descriptionError', 'Description cannot be empty.');
      valid = false;
    } else {
      clearFieldError(descriptionInput, 'descriptionError');
    }

    // Date: required
    if (!dateInput.value) {
      setFieldError(dateInput, 'dateError', 'Please pick a date.');
      valid = false;
    } else {
      clearFieldError(dateInput, 'dateError');
    }

    return valid;
  }

  function setFieldError(inputEl, errorId, message) {
    inputEl.classList.add('invalid');
    const errorEl = document.getElementById(errorId);
    if (errorEl) errorEl.textContent = message;
  }

  function clearFieldError(inputEl, errorId) {
    inputEl.classList.remove('invalid');
    const id = errorId || inputEl.id + 'Error';
    const errorEl = document.getElementById(id);
    if (errorEl) errorEl.textContent = '';
  }

  /* ================= EDIT MODE ================= */
  function enterEditMode(id) {
    const tx = transactions.find((t) => t.id === id);
    if (!tx) return;

    editIdInput.value = tx.id;
    setType(tx.type);
    amountInput.value = tx.amount;
    descriptionInput.value = tx.description;
    categoryInput.value = tx.category;
    dateInput.value = tx.date;

    submitBtn.textContent = 'Save Changes';
    cancelEditBtn.hidden = false;

    // Scroll the form into view (useful on mobile where the list is long)
    document.querySelector('.form-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    amountInput.focus();
  }

  function exitEditMode() {
    editIdInput.value = '';
    form.reset();
    setType('expense');
    dateInput.value = new Date().toISOString().split('T')[0];
    submitBtn.textContent = 'Add Entry';
    cancelEditBtn.hidden = true;

    [amountInput, descriptionInput, dateInput].forEach((el) => clearFieldError(el));
  }

  /* ================= DELETE ================= */
  function deleteTransaction(id) {
    const tx = transactions.find((t) => t.id === id);
    if (!tx) return;

    const confirmed = confirm(`Delete "${tx.description}" (₹${tx.amount.toFixed(2)})? This can't be undone.`);
    if (!confirmed) return;

    transactions = transactions.filter((t) => t.id !== id);
    saveTransactions();

    // If we were editing this very transaction, reset the form
    if (editIdInput.value === id) exitEditMode();

    showToast('Entry deleted.', 'error');
    render();
  }

  /* ================= STORAGE ================= */
  function loadTransactions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (err) {
      console.error('Failed to read transactions from Local Storage:', err);
      return [];
    }
  }

  function saveTransactions() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    } catch (err) {
      console.error('Failed to save transactions to Local Storage:', err);
      showToast('Could not save — storage may be full.', 'error');
    }
  }

  /* ================= RENDER ================= */
  function render() {
    renderSummary();
    renderList();
  }

  function renderSummary() {
    const income = transactions.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    const expense = transactions.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const balance = income - expense;

    totalBalanceEl.textContent = formatCurrency(balance);
    totalIncomeEl.textContent = formatCurrency(income);
    totalExpenseEl.textContent = formatCurrency(expense);

    totalBalanceEl.classList.toggle('negative', balance < 0);
    balanceSubEl.textContent = balance >= 0 ? 'Everything you have, net' : 'You are spending more than you earn';

    const incomeCount = transactions.filter((t) => t.type === 'income').length;
    const expenseCount = transactions.filter((t) => t.type === 'expense').length;
    incomeCountEl.textContent = `${incomeCount} ${incomeCount === 1 ? 'entry' : 'entries'}`;
    expenseCountEl.textContent = `${expenseCount} ${expenseCount === 1 ? 'entry' : 'entries'}`;
  }

  function getFilteredTransactions() {
    return transactions
      .filter((t) => (activeCategory === 'all' ? true : t.category === activeCategory))
      .filter((t) => (searchTerm ? t.description.toLowerCase().includes(searchTerm) : true))
      .sort((a, b) => new Date(b.date) - new Date(a.date)); // newest first
  }

  function renderList() {
    const filtered = getFilteredTransactions();

    historyCountEl.textContent = `${filtered.length} transaction${filtered.length === 1 ? '' : 's'}`;

    if (filtered.length === 0) {
      transactionListEl.innerHTML = '';
      emptyStateEl.hidden = false;
      // Tweak empty-state copy depending on whether it's "no data" vs "no matches"
      const title = emptyStateEl.querySelector('.empty-title');
      const sub = emptyStateEl.querySelector('.empty-sub');
      if (transactions.length === 0) {
        title.textContent = 'No entries yet';
        sub.textContent = "Add your first income or expense above — it'll show up here.";
      } else {
        title.textContent = 'No matching entries';
        sub.textContent = 'Try a different search term or category filter.';
      }
      return;
    }

    emptyStateEl.hidden = true;

    transactionListEl.innerHTML = filtered.map(rowTemplate).join('');
  }

  function rowTemplate(t) {
    const sign = t.type === 'income' ? '+' : '−';
    const amountClass = t.type === 'income' ? 'income' : 'expense';
    const formattedDate = new Date(t.date + 'T00:00:00').toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric'
    });

    return `
      <div class="tx-row type-${t.type}">
        <span class="tx-desc">${escapeHTML(t.description)}</span>
        <span class="tx-cat" data-cat="${t.category}">${t.category}</span>
        <span class="tx-date">${formattedDate}</span>
        <span class="tx-amount ${amountClass}">${sign} ${formatCurrency(t.amount, false)}</span>
        <span class="tx-actions">
          <button class="icon-btn edit" data-action="edit" data-id="${t.id}" title="Edit" aria-label="Edit transaction">✎</button>
          <button class="icon-btn delete" data-action="delete" data-id="${t.id}" title="Delete" aria-label="Delete transaction">✕</button>
        </span>
      </div>
    `;
  }

  /* ================= UTILITIES ================= */
  function formatCurrency(value, withSign = true) {
    const abs = Math.abs(value);
    const formatted = abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (!withSign) return `₹${formatted}`;
    return `${value < 0 ? '−' : ''}₹${formatted}`;
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  let toastTimer = null;
  function showToast(message, type = 'default') {
    clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.className = 'toast show ' + type;
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, 2600);
  }

})();
