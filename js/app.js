// =============================================================================
// Expense & Budget Visualizer — app.js
// =============================================================================

// ---------------------------------------------------------------------------
// Top-level application state
// ---------------------------------------------------------------------------

/** @type {{ transactions: Transaction[], categories: string[], settings: AppSettings }} */
const state = {
  transactions: [],
  categories: [],
  settings: {}
};

// ---------------------------------------------------------------------------
// ID Generator (Requirement 12.1, 12.2, 12.3)
// ---------------------------------------------------------------------------

/**
 * Generates a unique string identifier.
 *
 * Primary strategy: `crypto.randomUUID()` (Requirement 12.2).
 * Fallback: concatenation of the current millisecond-precision timestamp and a
 * random integer in the range [0, 999999999] (Requirement 12.3).
 *
 * The result is always ≤ 128 characters (Requirement 12.1).
 *
 * @returns {string} A unique identifier string
 */
function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    // UUID v4 is 36 characters — well within the 128-character limit
    return crypto.randomUUID();
  }

  // Fallback: "<timestamp><random>" — max length is 13 + 9 = 22 characters
  const timestamp = Date.now();               // milliseconds since epoch (~13 digits)
  const random = Math.floor(Math.random() * 1_000_000_000); // [0, 999999999]
  return `${timestamp}${random}`;
}

// ---------------------------------------------------------------------------
// Storage Manager (Requirements 8.1 – 8.7)
// ---------------------------------------------------------------------------

// Local Storage keys
const STORAGE_KEY_TRANSACTIONS = 'ebv_transactions';
const STORAGE_KEY_CATEGORIES   = 'ebv_categories';
const STORAGE_KEY_SETTINGS     = 'ebv_settings';

/**
 * The seven built-in spending categories.
 * Returned by `loadCategories()` when no categories are stored (Requirements 1.3, 9.9).
 *
 * @type {string[]}
 */
const DEFAULT_CATEGORIES = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Health', 'Utilities', 'Other'];

/**
 * Displays a non-blocking toast notification when Local Storage writes fail.
 *
 * Shows the #storage-error-toast element, wires its close button, and
 * auto-dismisses after 4 seconds. Uses a single stored timer reference so
 * rapid successive calls reset the dismiss countdown rather than stacking
 * timers (Requirement 8.6).
 *
 * @returns {void}
 */
function showStorageError() {
  const toast = document.getElementById('storage-error-toast');
  if (!toast) return;

  // Make the toast visible
  toast.removeAttribute('hidden');

  // Wire close button via .onclick to avoid duplicate listeners
  const closeBtn = toast.querySelector('.toast-close');
  if (closeBtn) closeBtn.onclick = () => toast.setAttribute('hidden', '');

  // Auto-dismiss after 4 seconds; clear any previous pending timer first
  clearTimeout(showStorageError._timer);
  showStorageError._timer = setTimeout(() => toast.setAttribute('hidden', ''), 4000);
}

// --- Transactions -----------------------------------------------------------

/**
 * Persists the transactions array to Local Storage.
 *
 * Wraps the write in try/catch; on failure calls `showStorageError()` without
 * propagating the error (Requirement 8.7).
 *
 * @param {Transaction[]} transactions
 * @returns {void}
 */
function saveTransactions(transactions) {
  try {
    localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(transactions));
  } catch (err) {
    showStorageError();
  }
}

/**
 * Loads the transactions array from Local Storage.
 *
 * Returns `[]` when the key is absent, the value is empty, or JSON parsing
 * fails. Logs a console warning on parse errors (Requirements 8.4, 8.5, 8.6).
 *
 * @returns {Transaction[]}
 */
function loadTransactions() {
  const raw = localStorage.getItem(STORAGE_KEY_TRANSACTIONS);
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.warn('ebv: failed to parse transactions from Local Storage — resetting to [].', err);
    return [];
  }
}

// --- Categories -------------------------------------------------------------

/**
 * Persists the categories array to Local Storage (Requirement 8.2).
 *
 * @param {string[]} categories
 * @returns {void}
 */
function saveCategories(categories) {
  try {
    localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(categories));
  } catch (err) {
    showStorageError();
  }
}

/**
 * Loads the categories array from Local Storage.
 *
 * Returns the seven built-in default categories (`DEFAULT_CATEGORIES`) when
 * the key is absent, the stored value is empty, or JSON parsing fails.
 * This makes `loadCategories` the single source of truth for the default list
 * (Requirements 1.3, 8.5, 9.9).
 *
 * @returns {string[]}
 */
function loadCategories() {
  const raw = localStorage.getItem(STORAGE_KEY_CATEGORIES);
  if (!raw) return DEFAULT_CATEGORIES.slice();
  try {
    const parsed = JSON.parse(raw);
    // If storage somehow held an empty array, still return the defaults
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_CATEGORIES.slice();
    }
    return parsed;
  } catch (err) {
    console.warn('ebv: failed to parse categories from Local Storage — resetting to built-in defaults.', err);
    return DEFAULT_CATEGORIES.slice();
  }
}

// ---------------------------------------------------------------------------
// Category Manager — addCategory (Requirements 9.1 – 9.6)
// ---------------------------------------------------------------------------

/**
 * Adds a new custom category to the category list.
 *
 * Algorithm:
 *  1. Trim leading/trailing whitespace from `name` (Requirement 9.1).
 *  2. Reject if trimmed name is empty (Requirement 9.2).
 *  3. Reject if trimmed name exceeds 30 characters (Requirement 9.3).
 *  4. Reject if a category with the same name already exists
 *     (case-insensitive comparison, Requirement 9.4).
 *  5. Push trimmed name to `state.categories`, persist via `saveCategories`,
 *     and refresh all category dropdowns (Requirements 9.5, 9.6).
 *
 * Precondition: `name` is a user-supplied string (may be empty or whitespace).
 * Postcondition:
 *   - On success: `state.categories` contains the new entry; Local Storage is
 *     updated; all category `<select>` elements reflect the new list.
 *   - On failure: `state.categories` is unchanged.
 *
 * @param {string} name - The raw category name provided by the user
 * @returns {{ success: boolean, error?: string }}
 */
function addCategory(name) {
  // Step 1: Trim whitespace (Requirement 9.1)
  const trimmed = name.trim();

  // Step 2: Reject empty name (Requirement 9.2)
  if (trimmed.length === 0) {
    return { success: false, error: 'Category name cannot be empty' };
  }

  // Step 3: Reject name exceeding 30 characters (Requirement 9.3)
  if (trimmed.length > 30) {
    return { success: false, error: 'Category name must be 30 characters or fewer' };
  }

  // Step 4: Reject duplicate (case-insensitive) (Requirement 9.4)
  const isDuplicate = state.categories
    .map(c => c.toLowerCase())
    .includes(trimmed.toLowerCase());

  if (isDuplicate) {
    return { success: false, error: 'Category already exists' };
  }

  // Step 5: Append, persist, and refresh dropdowns (Requirements 9.5, 9.6)
  state.categories.push(trimmed);
  saveCategories(state.categories);
  populateCategoryDropdowns();

  return { success: true };
}

// ---------------------------------------------------------------------------
// Category Manager — deleteCategory (Requirements 9.7, 9.8, 9.10)
// ---------------------------------------------------------------------------

/**
 * Deletes a custom category from the category list.
 *
 * Algorithm:
 *  1. Block deletion if `name` is one of the seven built-in DEFAULT_CATEGORIES
 *     (Requirement 9.10).
 *  2. Block deletion if any transaction in `state.transactions` has
 *     `transaction.category === name` (Requirement 9.7).
 *  3. Remove the category from `state.categories`, persist via
 *     `saveCategories`, and refresh all category dropdowns (Requirement 9.8).
 *
 * Precondition: `name` is a string (the exact category name as stored in state).
 * Postcondition:
 *   - On success: `state.categories` no longer contains `name`; Local Storage is
 *     updated; all category `<select>` elements reflect the updated list.
 *   - On failure: `state.categories` is unchanged.
 *
 * @param {string} name - The category name to delete
 * @returns {{ success: boolean, error?: string }}
 */
function deleteCategory(name) {
  // Step 1: Block deletion of built-in categories (Requirement 9.10)
  if (DEFAULT_CATEGORIES.includes(name)) {
    return { success: false, error: 'Built-in categories cannot be deleted' };
  }

  // Step 2: Block deletion if any transaction references this category (Requirement 9.7)
  const isReferenced = state.transactions.some(tx => tx.category === name);
  if (isReferenced) {
    return { success: false, error: `Category "${name}" is used by existing transactions and cannot be deleted` };
  }

  // Step 3: Remove, persist, and refresh dropdowns (Requirement 9.8)
  state.categories = state.categories.filter(c => c !== name);
  saveCategories(state.categories);
  populateCategoryDropdowns();

  return { success: true };
}

// --- Settings ---------------------------------------------------------------

/**
 * Persists the settings object to Local Storage (Requirement 8.3).
 *
 * @param {AppSettings} settings
 * @returns {void}
 */
function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch (err) {
    showStorageError();
  }
}

/**
 * Loads the settings object from Local Storage.
 *
 * Returns `{ theme: "light" }` when the key is absent, empty, or unparseable
 * (Requirements 1.4, 8.5, 8.6).
 *
 * @returns {AppSettings}
 */
function loadSettings() {
  const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
  if (!raw) return { theme: 'light' };
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.warn('ebv: failed to parse settings from Local Storage — resetting to defaults.', err);
    return { theme: 'light' };
  }
}

// ---------------------------------------------------------------------------
// Balance Calculator (Requirement 5.1)
// ---------------------------------------------------------------------------

/**
 * Computes the total balance, income, and expenses from a list of transactions.
 *
 * Loop invariant: after each iteration, `income` equals the sum of all positive
 * amounts processed so far and `expenses` equals the sum of absolute values of
 * all negative amounts processed so far.
 *
 * @param {Transaction[]} transactions
 * @returns {{ total: number, income: number, expenses: number }}
 */
function calculateBalance(transactions) {
  let income = 0;
  let expenses = 0;

  for (const tx of transactions) {
    // INVARIANT: income >= 0 && expenses >= 0 at each iteration
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      expenses += Math.abs(tx.amount);
    }
  }

  return {
    total: income - expenses,
    income,
    expenses
  };
}

// ---------------------------------------------------------------------------
// Currency Formatter (Requirements 5.5, 5.6)
// ---------------------------------------------------------------------------

/**
 * Formats a finite number as a currency string.
 *
 * Positive amounts produce strings of the form `"$X.XX"` (e.g., `"$1,052.30"`).
 * Negative amounts produce strings of the form `"-$X.XX"` (e.g., `"-$4.50"`).
 * Thousands are separated by commas per Requirements 5.5 and 5.6.
 *
 * Precondition: `amount` is a finite number.
 * Postcondition: returned string matches `/^-?\$[\d,]+\.\d{2}$/`.
 *
 * @param {number} amount - A finite number (positive, negative, or zero)
 * @returns {string} Formatted currency string
 */
function formatCurrency(amount) {
  const isNegative = amount < 0;
  const absValue = Math.abs(amount);

  // Format with exactly 2 decimal places and comma thousands separators
  const formatted = absValue.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  return isNegative ? `-$${formatted}` : `$${formatted}`;
}

// ---------------------------------------------------------------------------
// Transaction Operations (Requirements 4.1 – 4.4)
// ---------------------------------------------------------------------------

/**
 * Removes the transaction with the given id from state, persists the updated
 * list, and re-renders the Balance, Transaction List, and Chart.
 *
 * If no transaction with the given id exists, this function is a silent no-op:
 * it does NOT update Local Storage and does NOT re-render the UI
 * (Requirement 4.4).
 *
 * @param {string} id - The id of the transaction to delete
 * @returns {void}
 */
function deleteTransaction(id) {
  // No-op guard: if the id is not found, do nothing (Requirement 4.4)
  const exists = state.transactions.some(tx => tx.id === id);
  if (!exists) {
    return;
  }

  // Remove the matching transaction, leaving all others unchanged (Requirement 4.1)
  state.transactions = state.transactions.filter(tx => tx.id !== id);

  // Persist the updated list (Requirement 4.2)
  saveTransactions(state.transactions);

  // Re-render Balance, Transaction List, and Chart (Requirement 4.3)
  renderBalance();
  renderTransactionList();
  renderChart(state.transactions);
}

// ---------------------------------------------------------------------------
// Transaction Validator (Requirements 3.1 – 3.9)
// ---------------------------------------------------------------------------

/**
 * Validates user-supplied transaction form data.
 *
 * Checks each field independently and accumulates error messages.
 *
 * Precondition: `formData` is a plain object containing string values from form inputs.
 * Postcondition: `errors` is empty if and only if `valid` is `true`.
 *
 * @param {{ description: string, amount: string, type: string, category: string, date: string }} formData
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateTransaction(formData) {
  const errors = [];

  // --- Description (Requirements 3.1, 3.2) ---
  const desc = formData.description ? formData.description.trim() : '';
  if (desc.length === 0) {
    errors.push('description:Description is required.');
  } else if (desc.length > 100) {
    errors.push('description:Description must be 100 characters or fewer.');
  }

  // --- Amount (Requirements 3.3, 3.4) ---
  const rawAmount = formData.amount !== undefined ? String(formData.amount).trim() : '';
  const parsedAmount = parseFloat(rawAmount);
  if (rawAmount === '' || isNaN(parsedAmount) || !isFinite(parsedAmount) || parsedAmount === 0) {
    errors.push('amount:Amount must be a non-zero number.');
  } else if (parsedAmount < 0) {
    errors.push('amount:Amount must be a positive number.');
  } else {
    // Check for more than 2 decimal places by examining the string representation
    const absStr = String(Math.abs(parsedAmount));
    const dotIndex = absStr.indexOf('.');
    if (dotIndex !== -1 && absStr.length - dotIndex - 1 > 2) {
      errors.push('amount:Amount must have at most 2 decimal places.');
    }
  }

  // --- Type (Requirement 3.7) ---
  if (!formData.type || (formData.type !== 'income' && formData.type !== 'expense')) {
    errors.push('type:Please select a transaction type (income or expense).');
  }

  // --- Category (Requirement 3.5) ---
  if (!formData.category || !state.categories.includes(formData.category)) {
    errors.push('category:Please select a valid category.');
  }

  // --- Date (Requirement 3.6) ---
  if (!formData.date || isNaN(Date.parse(formData.date))) {
    errors.push('date:Please enter a valid date.');
  } else {
    // Date must not be more than 1 day in the future
    const inputDate = new Date(formData.date);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(23, 59, 59, 999);
    if (inputDate > tomorrow) {
      errors.push('date:Date cannot be more than one day in the future.');
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

// ---------------------------------------------------------------------------
// Create Transaction (Requirements 2.2, 2.7, 2.8, 12.1, 12.2)
// ---------------------------------------------------------------------------

/**
 * Creates a new Transaction object from validated form data, assigns a unique id
 * and a createdAt timestamp, and pushes it to `state.transactions`.
 *
 * Precondition: `validateTransaction(formData).valid === true`.
 * Postcondition:
 *   - Returns a Transaction object with a unique `id` and `createdAt` timestamp.
 *   - `amount` is negative for type "expense", positive for type "income".
 *   - The returned transaction is appended to `state.transactions`.
 *
 * @param {{ description: string, amount: string, type: string, category: string, date: string }} formData
 * @returns {Transaction}
 */
function createTransaction(formData) {
  const parsedAmount = parseFloat(formData.amount);

  // Requirements 2.7, 2.8: expenses are stored as negative, income as positive
  const amount = formData.type === 'expense' ? -Math.abs(parsedAmount) : Math.abs(parsedAmount);

  /** @type {Transaction} */
  const transaction = {
    id: generateId(),                      // Requirement 12.1, 12.2
    description: formData.description.trim(),
    amount,
    category: formData.category,
    date: formData.date,
    type: formData.type,
    createdAt: Date.now()                  // Requirement 2.2
  };

  // Append to in-memory state (Requirement 2.2)
  state.transactions.push(transaction);

  return transaction;
}

// ---------------------------------------------------------------------------
// Form Handling — clearForm & handleFormSubmit (Requirements 2.1–2.9, 3.7, 3.8)
// ---------------------------------------------------------------------------

/**
 * Resets the transaction form to its default state:
 *   - description: empty string
 *   - amount: empty string
 *   - type: empty (placeholder selected)
 *   - category: empty (placeholder selected)
 *   - date: today's date in YYYY-MM-DD format
 *
 * Requirement 2.5.
 *
 * @returns {void}
 */
function clearForm() {
  const form = document.getElementById('transaction-form');
  if (!form) return;

  const descEl     = document.getElementById('description');
  const amountEl   = document.getElementById('amount');
  const typeEl     = document.getElementById('type');
  const categoryEl = document.getElementById('category');
  const dateEl     = document.getElementById('date');

  if (descEl)     descEl.value     = '';
  if (amountEl)   amountEl.value   = '';
  if (typeEl)     typeEl.value     = '';
  if (categoryEl) categoryEl.value = '';

  // Default date to today in YYYY-MM-DD format
  if (dateEl) {
    const today = new Date();
    const yyyy  = today.getFullYear();
    const mm    = String(today.getMonth() + 1).padStart(2, '0');
    const dd    = String(today.getDate()).padStart(2, '0');
    dateEl.value = `${yyyy}-${mm}-${dd}`;
  }
}

/**
 * Maps each validated field name prefix (as encoded in `errors` strings) to the
 * corresponding DOM error span id.
 *
 * @type {Record<string, string>}
 */
const FIELD_ERROR_IDS = {
  description: 'description-error',
  amount:      'amount-error',
  type:        'type-error',
  category:    'category-error',
  date:        'date-error'
};

/**
 * Clears all inline validation error messages from the transaction form.
 *
 * Requirement 2.9 / 3.7: errors are cleared on every submission attempt
 * before re-validating.
 *
 * @returns {void}
 */
function clearFormErrors() {
  for (const spanId of Object.values(FIELD_ERROR_IDS)) {
    const span = document.getElementById(spanId);
    if (span) span.textContent = '';
  }
}

/**
 * Handles the transaction form's submit event.
 *
 * Flow:
 *  1. Prevent the default browser form submission.
 *  2. Clear any previously shown inline errors (Requirement 2.9 / 3.7).
 *  3. Read field values and call `validateTransaction(formData)` (Requirement 2.1).
 *  4a. If invalid: display inline error messages per field, do NOT create a transaction
 *      (Requirement 2.4).
 *  4b. If valid: call `createTransaction`, persist, re-render Balance/List/Chart,
 *      and call `clearForm()` (Requirements 2.2, 2.3, 2.5, 2.6).
 *
 * Precondition: The DOM contains a form with id "transaction-form" and the
 *   expected field / error-span ids.
 *
 * @param {Event} event - The form submit event
 * @returns {void}
 */
function handleFormSubmit(event) {
  event.preventDefault();

  // Step 2: Clear all previous inline errors (Requirement 2.9 / 3.7)
  clearFormErrors();

  // Step 3: Collect form data
  const formData = {
    description: (document.getElementById('description')?.value ?? ''),
    amount:      (document.getElementById('amount')?.value      ?? ''),
    type:        (document.getElementById('type')?.value        ?? ''),
    category:    (document.getElementById('category')?.value    ?? ''),
    date:        (document.getElementById('date')?.value        ?? '')
  };

  const result = validateTransaction(formData);

  if (!result.valid) {
    // Step 4a: Show inline errors; do NOT create a transaction (Requirement 2.4)
    // Each error string is encoded as "fieldName:human-readable message"
    for (const error of result.errors) {
      const colonIndex = error.indexOf(':');
      if (colonIndex === -1) continue;

      const field   = error.slice(0, colonIndex);
      const message = error.slice(colonIndex + 1);
      const spanId  = FIELD_ERROR_IDS[field];

      if (spanId) {
        const span = document.getElementById(spanId);
        if (span) span.textContent = message; // textContent only — Requirement 13.3
      }
    }
    return;
  }

  // Step 4b: Valid submission
  // createTransaction pushes to state.transactions internally
  createTransaction(formData);                  // Requirement 2.2

  // Persist (Requirement 2.3)
  saveTransactions(state.transactions);

  // Re-render Balance, Transaction List, and Chart (Requirement 2.6)
  renderBalance();
  renderTransactionList();
  renderChart(state.transactions);

  // Update month picker so newly created months appear immediately (Requirement 10.1)
  populateMonthPicker();

  // Reset form to defaults (Requirement 2.5)
  clearForm();
}

// ---------------------------------------------------------------------------
// UI stubs (to be fully implemented in later tasks)
// ---------------------------------------------------------------------------

/**
 * Applies the given theme to the <html> element.
 * @param {"light"|"dark"} theme
 */
function applyTheme(theme) {
  const validTheme = (theme === 'light' || theme === 'dark') ? theme : 'light';
  document.documentElement.setAttribute('data-theme', validTheme);
}

/**
 * Toggles the active theme between "light" and "dark".
 *
 * Reads the current theme from `state.settings.theme`, flips it, persists
 * the new value via `saveSettings`, applies it via `applyTheme`, and updates
 * the aria-label on the toggle button to reflect the next actionable theme.
 *
 * Satisfies Requirements 11.1, 11.2, 11.3.
 *
 * @returns {void}
 */
function toggleTheme() {
  const currentTheme = state.settings.theme || 'light';
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';

  // Update in-memory state and persist (Requirement 11.2)
  state.settings.theme = newTheme;
  saveSettings(state.settings);

  // Apply the new theme to the <html> element (Requirement 11.3)
  applyTheme(newTheme);

  // Update aria-label to announce the *next* action (Requirement 11.1)
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.setAttribute('aria-label', `Switch to ${newTheme === 'light' ? 'dark' : 'light'} theme`);
  }
}

/**
 * Populates all category <select> elements in the DOM with the current
 * category list from `state.categories`, and rebuilds the `#category-list`
 * `<ul>` with a list item per category.
 *
 * For each `<select>` with a category placeholder option:
 *  - Preserve the placeholder `<option value="">` as the first child.
 *  - Remove any previously rendered category options.
 *  - Append one `<option>` per category from `state.categories`.
 *
 * For `#category-list`:
 *  - Clear all children.
 *  - For each category, create an `<li class="category-item">` containing:
 *    - `<span class="category-item__name">` with the category name.
 *    - `<button class="btn btn--danger btn--sm">` with `data-category-name`
 *      and `aria-label="Delete <name>"`. The button is disabled for
 *      built-in categories (DEFAULT_CATEGORIES) per Requirement 9.10.
 *
 * Satisfies Requirement 9.6.
 *
 * @returns {void}
 */
function populateCategoryDropdowns() {
  // --- 1. Populate all category <select> elements ---
  // The transaction form has #category; future selects can also carry
  // a data-category-select attribute. For now we target #category directly.
  const categorySelects = document.querySelectorAll('select#category');

  categorySelects.forEach(select => {
    // Keep only the placeholder option (value="") as the first child,
    // remove any previously injected category options.
    const placeholder = select.querySelector('option[value=""]');

    // Remove all children then re-add placeholder
    while (select.firstChild) {
      select.removeChild(select.firstChild);
    }

    if (placeholder) {
      select.appendChild(placeholder);
    } else {
      // Recreate placeholder if it was somehow missing
      const ph = document.createElement('option');
      ph.value = '';
      ph.textContent = '-- Select category --';
      select.appendChild(ph);
    }

    // Add one <option> per category (textContent only — Requirement 13.3)
    for (const name of state.categories) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    }
  });

  // --- 2. Rebuild the #category-list <ul> ---
  const listEl = document.getElementById('category-list');
  if (!listEl) return;

  // Clear all existing children
  while (listEl.firstChild) {
    listEl.removeChild(listEl.firstChild);
  }

  for (const name of state.categories) {
    const isBuiltIn = DEFAULT_CATEGORIES.includes(name);

    // <li class="category-item">
    const li = document.createElement('li');
    li.className = 'category-item';

    // <span class="category-item__name">
    const nameSpan = document.createElement('span');
    nameSpan.className = 'category-item__name';
    nameSpan.textContent = name; // textContent only — Requirement 13.3

    // <button class="btn btn--danger btn--sm" data-category-name="..." aria-label="Delete ...">
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn--danger btn--sm';
    deleteBtn.dataset.categoryName = name;
    deleteBtn.setAttribute('aria-label', `Delete ${name}`);
    deleteBtn.textContent = 'Delete';

    // Built-in categories cannot be deleted (Requirement 9.10)
    if (isBuiltIn) {
      deleteBtn.disabled = true;
    }

    li.appendChild(nameSpan);
    li.appendChild(deleteBtn);
    listEl.appendChild(li);
  }
}

/**
 * Renders the balance summary panel.
 *
 * Computes the current balance from `state.transactions`, updates the three
 * balance DOM elements with formatted currency strings, and applies the
 * appropriate color class to the total amount element:
 *   - `.positive` (green) when total > 0  (Requirement 5.2)
 *   - `.negative` (red)   when total < 0  (Requirement 5.3)
 *   - no color class       when total === 0 (Requirement 5.4)
 *
 * @returns {void}
 */
function renderBalance() {
  const { total, income, expenses } = calculateBalance(state.transactions);

  const balanceAmountEl = document.getElementById('balance-amount');
  const totalIncomeEl   = document.getElementById('total-income');
  const totalExpensesEl = document.getElementById('total-expenses');

  // Update text content (Requirement 5.1)
  balanceAmountEl.textContent = formatCurrency(total);
  totalIncomeEl.textContent   = formatCurrency(income);
  totalExpensesEl.textContent = formatCurrency(expenses);

  // Remove any existing color classes before re-applying
  balanceAmountEl.classList.remove('positive', 'negative');

  // Apply color class based on sign of total (Requirements 5.2, 5.3, 5.4)
  if (total > 0) {
    balanceAmountEl.classList.add('positive');
  } else if (total < 0) {
    balanceAmountEl.classList.add('negative');
  }
  // total === 0: no class added (Requirement 5.4)
}

/**
 * Renders the transaction history list.
 *
 * Filters `state.transactions` by the optional `filter` object, sorts the
 * result in reverse-chronological order (most recent date first; ties broken
 * by reverse `createdAt`), then replaces the contents of `<ul id="transaction-list">`.
 *
 * When no transactions match (or the list is empty) a single
 * `<li class="transaction-empty">` with the text "No transactions found." is
 * rendered instead.
 *
 * All user-supplied content is inserted via `textContent` only — never
 * `innerHTML` (Requirement 13.3).
 *
 * @param {{ month?: string, category?: string }} [filter] - Optional filter criteria
 * @returns {void}
 */
function renderTransactionList(filter) {
  const listEl = document.getElementById('transaction-list');
  if (!listEl) return;

  // --- 1. Filter (Requirements 6.6, 10.2, 10.5) ---
  let transactions = state.transactions.slice(); // shallow copy — do not mutate state

  if (filter) {
    // Month filter: keep only transactions whose date starts with "YYYY-MM"
    if (filter.month) {
      transactions = transactions.filter(tx => tx.date.startsWith(filter.month));
    }

    // Category filter: keep only transactions whose category matches exactly
    if (filter.category) {
      transactions = transactions.filter(tx => tx.category === filter.category);
    }
  }

  // --- 2. Sort: most recent date first; same date → reverse createdAt (Requirement 6.1) ---
  transactions.sort((a, b) => {
    if (a.date < b.date) return 1;   // b is more recent
    if (a.date > b.date) return -1;  // a is more recent
    // Same date: most recently added (higher createdAt) first
    return b.createdAt - a.createdAt;
  });

  // --- 3. Clear current list contents ---
  while (listEl.firstChild) {
    listEl.removeChild(listEl.firstChild);
  }

  // --- 4. Empty state (Requirements 6.5, 6.8) ---
  if (transactions.length === 0) {
    const emptyItem = document.createElement('li');
    emptyItem.className = 'transaction-empty';
    emptyItem.textContent = 'No transactions found.'; // textContent only — Req 13.3
    listEl.appendChild(emptyItem);
    return;
  }

  // --- 5. Render each transaction (Requirements 6.2, 6.3, 6.4) ---
  for (const tx of transactions) {
    const isIncome = tx.type === 'income';

    // <li class="transaction-item transaction-item--income|expense">
    const li = document.createElement('li');
    li.className = `transaction-item transaction-item--${isIncome ? 'income' : 'expense'}`;

    // <span class="transaction-amount positive|negative">
    const amountEl = document.createElement('span');
    amountEl.className = `transaction-amount ${isIncome ? 'positive' : 'negative'}`;
    amountEl.textContent = formatCurrency(Math.abs(tx.amount)); // textContent — Req 13.3

    // <div class="transaction-info">
    const infoEl = document.createElement('div');
    infoEl.className = 'transaction-info';

    // <span class="transaction-description">
    const descEl = document.createElement('span');
    descEl.className = 'transaction-description';
    descEl.textContent = tx.description; // textContent — Req 13.3

    // <div class="transaction-meta">
    const metaEl = document.createElement('div');
    metaEl.className = 'transaction-meta';

    // <span class="category-badge">
    const badgeEl = document.createElement('span');
    badgeEl.className = 'category-badge';
    badgeEl.textContent = tx.category; // textContent — Req 13.3

    // <span class="transaction-date"> — formatted as DD/MM/YYYY (Requirement 6.2)
    const dateEl = document.createElement('span');
    dateEl.className = 'transaction-date';
    // tx.date is "YYYY-MM-DD"; reformat to "DD/MM/YYYY"
    const [yyyy, mm, dd] = tx.date.split('-');
    dateEl.textContent = `${dd}/${mm}/${yyyy}`;

    // <button class="transaction-delete btn btn--danger btn--sm">
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'transaction-delete btn btn--danger btn--sm';
    deleteBtn.type = 'button';
    deleteBtn.dataset.id = tx.id;
    deleteBtn.setAttribute('aria-label', `Delete ${tx.description}`); // Req 13.2
    deleteBtn.textContent = 'Delete'; // textContent — Req 13.3

    // Assemble: meta ← badge + date
    metaEl.appendChild(badgeEl);
    metaEl.appendChild(dateEl);

    // Assemble: info ← description + meta
    infoEl.appendChild(descEl);
    infoEl.appendChild(metaEl);

    // Assemble: li ← amount + info + deleteBtn
    li.appendChild(amountEl);
    li.appendChild(infoEl);
    li.appendChild(deleteBtn);

    listEl.appendChild(li);
  }
}

// ---------------------------------------------------------------------------
// Chart Constants (Requirements 7.1 – 7.8)
// ---------------------------------------------------------------------------

/**
 * Ordered color palette for donut chart segments.
 * Cycles when there are more categories than colors.
 * @type {string[]}
 */
const CHART_COLORS = [
  '#6366f1',
  '#22c55e',
  '#f59e0b',
  '#ef4444',
  '#06b6d4',
  '#a855f7',
  '#f97316',
  '#84cc16'
];

/** Outer radius of the donut chart in canvas pixels. */
const CHART_RADIUS = 110;

/** Radius of the filled circular hole at the center of the donut (canvas pixels). */
const DONUT_HOLE_RADIUS = 60;

/**
 * Renders the spending category donut chart onto `<canvas id="spending-chart">`.
 *
 * Algorithm:
 *  1. Obtain canvas + 2D context. If Canvas API is unsupported show the
 *     fallback element (Requirement 7.7).
 *  2. clearRect on every call — full redraw so data always stays current
 *     (Requirement 7.6).
 *  3. Aggregate all expense transactions by category using absolute amounts.
 *     Categories with a zero total are discarded (Requirement 7.8).
 *  4. If no expense transactions exist, render an empty-state text message
 *     and clear the legend (Requirement 7.5).
 *  5. Compute grand total; draw one proportional arc per category starting at
 *     −π/2 (12 o'clock). Each arc angle = (categoryTotal / grandTotal) × 2π.
 *     The sum of all arcs therefore equals exactly 2π (Property 3,
 *     Requirements 7.1, 7.2).
 *  6. Draw the donut hole circle over the arcs, filled with the CSS custom
 *     property `--bg-color` (Requirement 7.3).
 *  7. Render the legend: one entry per category showing a color swatch and
 *     "Category — $X.XX" (Requirement 7.4). Zero-total categories are
 *     excluded (Requirement 7.8).
 *
 * Loop invariants:
 *  - Aggregation loop: `expensesByCategory` holds correct cumulative totals
 *    for every expense transaction processed so far.
 *  - Arc-drawing loop: `startAngle` always equals −π/2 plus the cumulative
 *    arc angle of every segment drawn before the current iteration.
 *
 * @param {Transaction[]} transactions
 * @returns {void}
 */
function renderChart(transactions) {
  const canvas  = document.getElementById('spending-chart');
  const fallback = document.getElementById('chart-fallback');
  const legendEl = document.getElementById('chart-legend');

  // Step 1: Canvas API support check (Requirement 7.7)
  if (!canvas || typeof canvas.getContext !== 'function') {
    if (canvas) canvas.hidden = true;
    if (fallback) fallback.removeAttribute('hidden');
    if (legendEl) legendEl.innerHTML = '';
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if (canvas) canvas.hidden = true;
    if (fallback) fallback.removeAttribute('hidden');
    if (legendEl) legendEl.innerHTML = '';
    return;
  }

  const cx = canvas.width / 2;   // 150
  const cy = canvas.height / 2;  // 150

  // Step 2: Full redraw on every call (Requirement 7.6)
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Step 3: Aggregate expenses by category (absolute amounts)
  // LOOP INVARIANT: expensesByCategory holds the correct cumulative total for
  // every expense transaction processed so far in this loop.
  /** @type {Object.<string, number>} */
  const expensesByCategory = {};

  for (const tx of transactions) {
    if (tx.type === 'expense') {
      const key = tx.category;
      expensesByCategory[key] = (expensesByCategory[key] || 0) + Math.abs(tx.amount);
    }
  }

  // Discard categories whose total is zero (Requirement 7.8)
  const categories = Object.keys(expensesByCategory).filter(
    cat => expensesByCategory[cat] > 0
  );

  // Step 4: Empty state — no expense transactions (Requirement 7.5)
  if (categories.length === 0) {
    const mutedColor = getComputedStyle(document.documentElement)
      .getPropertyValue('--text-muted').trim() || '#9ca3af';
    ctx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = mutedColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No expense data yet', cx, cy);
    if (legendEl) legendEl.innerHTML = '';
    return;
  }

  // Step 5: Draw proportional arc segments (Requirements 7.1, 7.2)
  const grandTotal = categories.reduce(
    (sum, cat) => sum + expensesByCategory[cat],
    0
  );

  // Start at 12 o'clock (−π/2)
  let startAngle = -Math.PI / 2;

  // LOOP INVARIANT: startAngle === −π/2 + (sum of arc angles for segments[0..i−1])
  categories.forEach((category, index) => {
    const arcAngle = (expensesByCategory[category] / grandTotal) * 2 * Math.PI;
    const color    = CHART_COLORS[index % CHART_COLORS.length];

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, CHART_RADIUS, startAngle, startAngle + arcAngle);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    startAngle += arcAngle;
    // POST-ITERATION: startAngle === −π/2 + sum of arcs[0..index]
  });
  // POST-LOOP: startAngle === −π/2 + 2π  →  all arcs sum to exactly 2π

  // Step 6: Draw donut hole using CSS --bg-color (Requirement 7.3)
  const bgColor = getComputedStyle(document.documentElement)
    .getPropertyValue('--bg-color').trim() || '#f4f6f9';

  ctx.beginPath();
  ctx.arc(cx, cy, DONUT_HOLE_RADIUS, 0, 2 * Math.PI);
  ctx.fillStyle = bgColor;
  ctx.fill();

  // Step 7: Render legend (Requirements 7.4, 7.8)
  if (legendEl) {
    // Remove all previous legend children (avoids innerHTML for XSS safety)
    while (legendEl.firstChild) {
      legendEl.removeChild(legendEl.firstChild);
    }

    categories.forEach((category, index) => {
      const color = CHART_COLORS[index % CHART_COLORS.length];

      const item = document.createElement('div');
      item.className = 'legend-item';

      // Color swatch
      const swatch = document.createElement('span');
      swatch.className = 'legend-swatch';
      swatch.style.backgroundColor = color;
      swatch.setAttribute('aria-hidden', 'true'); // decorative; label carries info

      // Text label: "Category — $X.XX"
      const label = document.createElement('span');
      // textContent only — Requirement 13.3 (never use innerHTML for user data)
      label.textContent = `${category} \u2014 ${formatCurrency(expensesByCategory[category])}`;

      item.appendChild(swatch);
      item.appendChild(label);
      legendEl.appendChild(item);
    });
  }
}

/**
 * Renders the monthly summary section for the given year-month.
 *
 * If `yearMonth` is truthy, filters transactions to those whose `date` starts
 * with `yearMonth`, computes totals for the filtered set, and renders the list
 * and chart using only those transactions.
 *
 * If `yearMonth` is falsy (empty string, null, undefined), shows totals for
 * ALL transactions and renders the full unfiltered list and chart.
 *
 * DOM elements updated (Requirements 10.2, 10.3, 10.4, 10.5):
 *   - #monthly-income  — total income for the month (or all time)
 *   - #monthly-expenses — total expenses for the month (or all time)
 *   - #monthly-net     — net amount (income − expenses) for the month (or all time)
 *
 * @param {string} yearMonth - "YYYY-MM" string, or falsy to show all transactions
 * @returns {void}
 */
function renderMonthlySummary(yearMonth) {
  // Requirement 10.2: filter to the selected month; if falsy use all transactions
  const filtered = yearMonth
    ? state.transactions.filter(tx => tx.date.startsWith(yearMonth))
    : state.transactions.slice();

  // Requirement 10.4: compute totals using calculateBalance
  const { total, income, expenses } = calculateBalance(filtered);

  // Requirement 10.3: update the three monthly stat DOM elements
  const monthlyIncomeEl   = document.getElementById('monthly-income');
  const monthlyExpensesEl = document.getElementById('monthly-expenses');
  const monthlyNetEl      = document.getElementById('monthly-net');

  if (monthlyIncomeEl)   monthlyIncomeEl.textContent   = formatCurrency(income);
  if (monthlyExpensesEl) monthlyExpensesEl.textContent = formatCurrency(expenses);
  if (monthlyNetEl)      monthlyNetEl.textContent      = formatCurrency(total);

  // Requirement 10.5: re-render transaction list filtered by month (or all)
  renderTransactionList(yearMonth ? { month: yearMonth } : undefined);

  // Requirement 10.5: re-render chart using only the filtered transactions
  renderChart(filtered);
}

/**
 * Extracts all unique "YYYY-MM" month values from `state.transactions` dates,
 * sorted in descending chronological order (most recent first).
 *
 * Algorithm:
 *  1. Iterate over every transaction and slice the first 7 characters of its
 *     `date` field ("YYYY-MM-DD" → "YYYY-MM").
 *  2. Collect results into a `Set` to eliminate duplicates.
 *  3. Convert the Set to an array and sort descending (lexicographic sort on
 *     "YYYY-MM" strings is equivalent to chronological sort).
 *
 * Precondition: `state.transactions` is a valid array (may be empty).
 * Postcondition:
 *  - Returns a `string[]` of unique "YYYY-MM" values.
 *  - The returned array is sorted from most recent to oldest.
 *  - Returns an empty array when `state.transactions` is empty.
 *
 * Requirement 10.1.
 *
 * @returns {string[]} Unique "YYYY-MM" values, descending
 */
function getAvailableMonths() {
  const monthSet = new Set();

  for (const tx of state.transactions) {
    if (tx.date && tx.date.length >= 7) {
      monthSet.add(tx.date.slice(0, 7));
    }
  }

  // Lexicographic descending sort works correctly for "YYYY-MM" strings
  return Array.from(monthSet).sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
}

/**
 * Populates the month-picker `<select>` with the months returned by
 * `getAvailableMonths()` and attaches a change handler that calls
 * `renderMonthlySummary`.
 *
 * Algorithm:
 *  1. Locate the `<select id="month-picker">` element; bail out if absent.
 *  2. Preserve (or recreate) the "All months" placeholder option.
 *  3. Clear all children and re-add the placeholder.
 *  4. Call `getAvailableMonths()` and append one `<option>` per month.
 *     - If no months exist, disable the select (Requirement 10.2).
 *     - Otherwise, re-enable it and format each value as "Month YYYY".
 *  5. Assign `select.onchange` so each change triggers `renderMonthlySummary`
 *     (Requirement 10.3). Using `.onchange` ensures only one handler is ever
 *     attached regardless of how many times this function is called.
 *
 * Requirements: 10.1, 10.2
 *
 * @returns {void}
 */
function populateMonthPicker() {
  const select = document.getElementById('month-picker');
  if (!select) return;

  // Preserve the "All months" placeholder before clearing children
  const placeholder = select.querySelector('option[value=""]');

  while (select.firstChild) {
    select.removeChild(select.firstChild);
  }

  if (placeholder) {
    select.appendChild(placeholder);
  } else {
    const ph = document.createElement('option');
    ph.value = '';
    ph.textContent = 'All months';
    select.appendChild(ph);
  }

  const months = getAvailableMonths();

  if (months.length === 0) {
    // Requirement 10.2: disable when no transactions exist
    select.disabled = true;
  } else {
    select.disabled = false;

    for (const month of months) {
      const opt = document.createElement('option');
      opt.value = month;

      // Format "YYYY-MM" → "Month YYYY" (e.g. "2025-07" → "July 2025")
      const [y, m] = month.split('-');
      const label = new Date(Number(y), Number(m) - 1, 1)
        .toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      opt.textContent = label; // textContent only — Requirement 13.3

      select.appendChild(opt);
    }
  }

  // Attach change handler (once via .onchange — replaces any previous handler)
  select.onchange = () => {
    renderMonthlySummary(select.value || null);
  };
}

/**
 * Returns today's date as a "YYYY-MM" string.
 * @returns {string}
 */
function getCurrentYearMonth() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Attaches all DOM event listeners for the app.
 *
 * Wires:
 *  - #transaction-form  submit  → handleFormSubmit          (Requirements 2.1)
 *  - #transaction-list  click   → deleteTransaction (delegation on button[data-id]) (Requirement 4.1)
 *  - #add-category-btn  click   → addCategory               (Requirement 9.1)
 *  - #category-list     click   → deleteCategory (delegation on button[data-category-name]) (Requirement 9.1)
 *  - #theme-toggle      click   → toggleTheme               (Requirement 11.1)
 *
 * The month-picker change handler is assigned by populateMonthPicker() via
 * select.onchange, so no additional listener is attached here.
 *
 * @returns {void}
 */
function attachEventListeners() {
  // --- 1. Transaction form submit (Requirement 2.1) ---
  const transactionForm = document.getElementById('transaction-form');
  if (transactionForm) {
    transactionForm.addEventListener('submit', handleFormSubmit);
  }

  // --- 2. Transaction list — delete button via event delegation (Requirement 4.1) ---
  const transactionList = document.getElementById('transaction-list');
  if (transactionList) {
    transactionList.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-id]');
      if (!btn) return;

      deleteTransaction(btn.dataset.id);

      // Refresh the month picker so newly vacant months are removed
      populateMonthPicker();
    });
  }

  // --- 3. Add category (Requirement 9.1) ---
  const addCategoryBtn  = document.getElementById('add-category-btn');
  const categoryInput   = document.getElementById('category-name-input');
  const categoryError   = document.getElementById('category-name-error');

  if (addCategoryBtn) {
    addCategoryBtn.addEventListener('click', () => {
      // Clear any previous error message
      if (categoryError) categoryError.textContent = '';

      const name = categoryInput ? categoryInput.value : '';
      const result = addCategory(name);

      if (result.success) {
        // Clear the input on success
        if (categoryInput) categoryInput.value = '';
      } else {
        // Show the error message returned by addCategory (Requirement 9.2–9.4)
        if (categoryError) categoryError.textContent = result.error || 'Could not add category.';
      }
    });
  }

  // --- 4. Category list — delete button via event delegation (Requirement 9.1) ---
  const categoryList = document.getElementById('category-list');
  if (categoryList) {
    categoryList.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-category-name]');
      if (!btn) return;

      // Clear any previous error message
      if (categoryError) categoryError.textContent = '';

      const result = deleteCategory(btn.dataset.categoryName);

      if (!result.success) {
        // Show deletion error (e.g. built-in category, category in use)
        if (categoryError) categoryError.textContent = result.error || 'Could not delete category.';
      }
    });
  }

  // --- 5. Theme toggle (Requirement 11.1) ---
  const themeToggleBtn = document.getElementById('theme-toggle');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', toggleTheme);
  }
}

// ---------------------------------------------------------------------------
// Application entry point
// ---------------------------------------------------------------------------

/**
 * Main application initialisation function.
 *
 * 1. Loads all state from Local Storage (transactions, categories, settings).
 * 2. Applies built-in defaults for empty categories and missing theme.
 * 3. Applies the persisted theme immediately to prevent a flash of unstyled content.
 * 4. Populates category dropdowns, renders all UI sections, and attaches event listeners.
 *
 * Satisfies Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6.
 *
 * @returns {void}
 */
function initApp() {
  // 1. Load persisted state
  state.transactions = loadTransactions();
  state.categories = loadCategories();
  state.settings = loadSettings();

  // 2. Apply defaults
  // Note: loadCategories() already returns DEFAULT_CATEGORIES when storage is
  // empty or unparseable, so no manual fallback is needed here (Requirement 1.3).
  if (!state.settings.theme) {
    state.settings.theme = 'light';
  }

  // 3. Apply theme before any visual content is painted (Requirement 1.6)
  applyTheme(state.settings.theme);

  // 4. Populate UI
  populateCategoryDropdowns();
  populateMonthPicker();
  renderBalance();
  renderTransactionList();
  renderChart(state.transactions);
  renderMonthlySummary(getCurrentYearMonth());

  // 5. Default date input to today (so the form is pre-filled on first load)
  const dateInput = document.getElementById('date');
  if (dateInput && !dateInput.value) {
    const today = new Date();
    dateInput.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  }

  // 6. Attach event listeners
  attachEventListeners();
}

document.addEventListener('DOMContentLoaded', initApp);
