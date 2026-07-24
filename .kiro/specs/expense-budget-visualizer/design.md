# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a mobile-friendly, single-page web application built with plain HTML, CSS, and Vanilla JavaScript. It lets users log daily transactions, visualize spending by category through an interactive chart, track their current balance, and review spending history — all stored locally in the browser with no backend required.

The app is designed to be lightweight and deployable as a static site on GitHub Pages. It supports three optional enhancements: custom categories, a monthly summary view, and a dark/light mode toggle.

---

## Architecture

The app follows a simple MVC-like separation within a single JavaScript file. The DOM is the view, the Local Storage is the model/persistence layer, and the JS module acts as the controller.

```mermaid
graph TD
    User([User]) -->|interacts with| UI[HTML UI Layer]
    UI -->|dispatches events| Controller[JS Controller - app.js]
    Controller -->|reads/writes| Storage[Local Storage API]
    Controller -->|renders| UI
    Controller -->|draws| Chart[Canvas Chart Renderer]
    Storage -->|persists| Data[(Transaction Data\nCategory Data\nSettings)]
```

### File Structure

```
project-root/
├── index.html          ← App shell, layout, modals
├── css/
│   └── style.css       ← All styles, themes, responsive rules
└── js/
    └── app.js          ← All logic: state, storage, rendering, events
```

---

## Sequence Diagrams

### Adding a Transaction

```mermaid
sequenceDiagram
    participant U as User
    participant F as Add Transaction Form
    participant C as Controller (app.js)
    participant S as Local Storage
    participant V as View (DOM)

    U->>F: Fills in amount, description, category, date
    U->>F: Clicks "Add" button
    F->>C: submit event fired
    C->>C: validateTransaction(formData)
    alt Valid input
        C->>C: createTransaction(formData)
        C->>S: saveTransactions(transactions[])
        C->>V: renderTransactionList()
        C->>V: renderBalance()
        C->>V: renderChart()
        V-->>U: UI updated with new transaction
    else Invalid input
        C->>V: showValidationError(message)
        V-->>U: Error message shown inline
    end
```

### Loading the App

```mermaid
sequenceDiagram
    participant B as Browser
    participant C as Controller (app.js)
    participant S as Local Storage
    participant V as View (DOM)

    B->>C: DOMContentLoaded event
    C->>S: loadTransactions()
    C->>S: loadCategories()
    C->>S: loadSettings()
    S-->>C: Returns stored data (or defaults)
    C->>V: applyTheme(settings.theme)
    C->>V: renderBalance()
    C->>V: renderTransactionList()
    C->>V: renderChart()
    C->>V: populateCategoryDropdowns()
    V-->>B: App fully rendered
```

### Switching Theme

```mermaid
sequenceDiagram
    participant U as User
    participant C as Controller (app.js)
    participant S as Local Storage
    participant V as View (DOM)

    U->>C: Clicks theme toggle button
    C->>C: toggleTheme(currentTheme)
    C->>S: saveSettings({ theme: newTheme })
    C->>V: applyTheme(newTheme)
    V-->>U: UI re-renders with new theme
```

---

## Components and Interfaces

### 1. Balance Summary Panel

**Purpose**: Displays the current total balance (income minus expenses) prominently at the top of the app.

**Interface**:
```javascript
// Reads from state and updates DOM
function renderBalance() // → void
// state.transactions[] → calculates sum → updates #balance-amount element
```

**Responsibilities**:
- Sum all transaction amounts (positive for income, negative for expense)
- Display formatted currency string
- Apply color coding: green for positive balance, red for negative

---

### 2. Add Transaction Form

**Purpose**: Collects and validates user input for a new transaction.

**Interface**:
```javascript
function handleFormSubmit(event)     // → void
function validateTransaction(data)   // → { valid: boolean, errors: string[] }
function clearForm()                 // → void
```

**Fields**:
- `description` (string, required, max 100 chars)
- `amount` (number, required, non-zero)
- `type` ("income" | "expense", required)
- `category` (string, required)
- `date` (ISO date string, required, defaults to today)

**Responsibilities**:
- Validate all required fields
- Prevent duplicate submission
- Show inline validation errors
- Reset form after successful submission

---

### 3. Transaction History List

**Purpose**: Renders a scrollable, reverse-chronological list of all transactions.

**Interface**:
```javascript
function renderTransactionList(filter)  // → void
// filter: { month?: string, category?: string } (optional)
```

**Responsibilities**:
- Render each transaction as a list item with amount, description, category badge, and date
- Color-code: green for income, red for expense
- Show delete button per item
- Support filtered rendering (for monthly summary view)

---

### 4. Spending Category Chart

**Purpose**: Renders a donut/pie chart of spending grouped by category using the Canvas API.

**Interface**:
```javascript
function renderChart(transactions)   // → void
// draws to <canvas id="spending-chart">
```

**Responsibilities**:
- Aggregate expense totals per category
- Draw proportional arc segments with distinct colors
- Render a legend below the chart
- Re-draw on any data change
- Handle empty state (no expenses yet)

---

### 5. Category Manager

**Purpose**: Manages the list of spending categories, including built-in defaults and user-created custom ones.

**Interface**:
```javascript
function loadCategories()              // → string[]
function saveCategories(categories)    // → void
function addCategory(name)             // → { success: boolean, error?: string }
function deleteCategory(name)          // → void
function populateCategoryDropdowns()   // → void
```

**Built-in categories**: Food, Transport, Shopping, Entertainment, Health, Utilities, Other

**Responsibilities**:
- Persist category list to Local Storage
- Prevent duplicate or empty category names
- Populate all category `<select>` elements in the DOM
- Block deletion of categories in use by existing transactions

---

### 6. Monthly Summary View

**Purpose**: Filters the transaction list and chart to show only data for a selected month.

**Interface**:
```javascript
function renderMonthlySummary(yearMonth)  // yearMonth: "YYYY-MM" → void
function getAvailableMonths()             // → string[] of "YYYY-MM" values
```

**Responsibilities**:
- Extract unique months from transaction dates
- Populate a month-picker `<select>`
- Pass month filter to `renderTransactionList()` and `renderChart()`
- Show total income, total expenses, and net for the selected month

---

### 7. Theme Toggle

**Purpose**: Switches the UI between light and dark mode.

**Interface**:
```javascript
function toggleTheme()           // → void
function applyTheme(theme)       // theme: "light" | "dark" → void
function loadSettings()          // → { theme: "light" | "dark" }
function saveSettings(settings)  // → void
```

**Responsibilities**:
- Toggle a `data-theme` attribute on `<html>` element
- CSS handles all visual changes via attribute selectors
- Persist preference to Local Storage
- Apply saved preference on page load

---

## Data Models

### Transaction

```javascript
/**
 * @typedef {Object} Transaction
 * @property {string} id          - UUID v4 string
 * @property {string} description - Human-readable label (1–100 chars)
 * @property {number} amount      - Positive = income, negative = expense
 * @property {string} category    - Category name string
 * @property {string} date        - ISO 8601 date string "YYYY-MM-DD"
 * @property {string} type        - "income" | "expense"
 * @property {number} createdAt   - Unix timestamp (ms)
 */
const transaction = {
  id: "a1b2c3d4-...",
  description: "Coffee",
  amount: -4.50,
  category: "Food",
  date: "2025-07-24",
  type: "expense",
  createdAt: 1753315200000
}
```

**Validation Rules**:
- `id`: auto-generated, never user-supplied
- `description`: required, trimmed, 1–100 characters
- `amount`: required, non-zero, max 2 decimal places
- `category`: required, must exist in the categories list
- `date`: required, valid date, not in the future by more than 1 day
- `type`: derived from the sign of `amount` and UI selection

---

### Category List

```javascript
/**
 * Stored as a JSON array in Local Storage under key "ebv_categories"
 * @type {string[]}
 */
const categories = ["Food", "Transport", "Shopping", "Entertainment", "Health", "Utilities", "Other"]
```

---

### App Settings

```javascript
/**
 * @typedef {Object} AppSettings
 * @property {"light"|"dark"} theme - Current UI theme
 */
const settings = {
  theme: "light"
}
// Stored under key "ebv_settings"
```

---

### Local Storage Keys

| Key | Type | Description |
|-----|------|-------------|
| `ebv_transactions` | `Transaction[]` (JSON) | All user transactions |
| `ebv_categories` | `string[]` (JSON) | All categories including custom ones |
| `ebv_settings` | `AppSettings` (JSON) | User preferences (theme) |

---

## Algorithmic Pseudocode

### Main Initialization Algorithm

```javascript
// ALGORITHM: initApp
// INPUT: none (reads from DOM + Local Storage)
// OUTPUT: fully rendered UI
// PRECONDITION: DOM is fully loaded (DOMContentLoaded has fired)
// POSTCONDITION: All UI sections are rendered with persisted data

function initApp() {
  // 1. Load persisted state
  state.transactions = loadTransactions()   // [] if none
  state.categories = loadCategories()       // defaults if none
  state.settings = loadSettings()           // { theme: "light" } if none

  // 2. Apply theme immediately to prevent flash
  applyTheme(state.settings.theme)

  // 3. Populate UI
  populateCategoryDropdowns()
  renderBalance()
  renderTransactionList()
  renderChart(state.transactions)
  renderMonthlySummary(getCurrentYearMonth())

  // 4. Attach event listeners
  attachEventListeners()
}
```

---

### Transaction Validation Algorithm

```javascript
// ALGORITHM: validateTransaction
// INPUT: formData { description, amount, category, date, type }
// OUTPUT: { valid: boolean, errors: string[] }
// PRECONDITION: formData is a plain object from form inputs
// POSTCONDITION: errors[] is empty iff valid === true

function validateTransaction(formData) {
  const errors = []

  // Validate description
  if (!formData.description || formData.description.trim().length === 0) {
    errors.push("Description is required")
  } else if (formData.description.trim().length > 100) {
    errors.push("Description must be 100 characters or fewer")
  }

  // Validate amount
  const amount = parseFloat(formData.amount)
  if (isNaN(amount) || amount === 0) {
    errors.push("Amount must be a non-zero number")
  } else if (!/^\d+(\.\d{1,2})?$/.test(Math.abs(amount).toString())) {
    errors.push("Amount must have at most 2 decimal places")
  }

  // Validate category
  if (!formData.category || !state.categories.includes(formData.category)) {
    errors.push("Please select a valid category")
  }

  // Validate date
  if (!formData.date || isNaN(Date.parse(formData.date))) {
    errors.push("Please enter a valid date")
  }

  return { valid: errors.length === 0, errors }
}
```

**Loop Invariants**: N/A (no loops in validation; each check is independent)

---

### Balance Calculation Algorithm

```javascript
// ALGORITHM: calculateBalance
// INPUT: transactions Transaction[]
// OUTPUT: { total: number, income: number, expenses: number }
// PRECONDITION: transactions is a valid array (may be empty)
// POSTCONDITION: total === income - expenses (absolute values)
//                income >= 0, expenses >= 0
// LOOP INVARIANT: After each iteration i, runningTotal equals
//                 the sum of amounts for transactions[0..i]

function calculateBalance(transactions) {
  let income = 0
  let expenses = 0

  for (const tx of transactions) {
    // INVARIANT: income >= 0 && expenses >= 0 at each iteration
    if (tx.type === "income") {
      income += tx.amount
    } else {
      expenses += Math.abs(tx.amount)
    }
  }

  return {
    total: income - expenses,
    income,
    expenses
  }
}
```

---

### Chart Rendering Algorithm

```javascript
// ALGORITHM: renderChart
// INPUT: transactions Transaction[]
// OUTPUT: Draws donut chart to <canvas> element
// PRECONDITION: canvas element exists in DOM, transactions is valid array
// POSTCONDITION: Canvas displays proportional arcs for each expense category
//                OR an empty-state message if no expense transactions exist

function renderChart(transactions) {
  const canvas = document.getElementById("spending-chart")
  const ctx = canvas.getContext("2d")

  // 1. Aggregate expenses by category
  const expensesByCategory = {}  // { [category: string]: number }

  for (const tx of transactions) {
    // INVARIANT: expensesByCategory contains correct totals for processed transactions
    if (tx.type === "expense") {
      const key = tx.category
      expensesByCategory[key] = (expensesByCategory[key] || 0) + Math.abs(tx.amount)
    }
  }

  const categories = Object.keys(expensesByCategory)

  // 2. Handle empty state
  if (categories.length === 0) {
    drawEmptyChartState(ctx, canvas)
    return
  }

  // 3. Calculate total and draw arcs
  const total = categories.reduce((sum, cat) => sum + expensesByCategory[cat], 0)
  let startAngle = -Math.PI / 2  // start at 12 o'clock

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  categories.forEach((category, index) => {
    const sliceAngle = (expensesByCategory[category] / total) * 2 * Math.PI
    const color = CHART_COLORS[index % CHART_COLORS.length]

    // Draw arc segment
    ctx.beginPath()
    ctx.moveTo(canvas.width / 2, canvas.height / 2)
    ctx.arc(canvas.width / 2, canvas.height / 2, CHART_RADIUS, startAngle, startAngle + sliceAngle)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()

    startAngle += sliceAngle
  })

  // 4. Draw donut hole
  ctx.beginPath()
  ctx.arc(canvas.width / 2, canvas.height / 2, DONUT_HOLE_RADIUS, 0, 2 * Math.PI)
  ctx.fillStyle = "var(--bg-color)"
  ctx.fill()

  // 5. Render legend
  renderChartLegend(expensesByCategory, total)
}
```

**Loop Invariants**:
- Aggregation loop: `expensesByCategory` contains correct totals for all transactions processed so far
- Drawing loop: `startAngle` always equals the cumulative arc of all previously drawn segments

---

### Monthly Summary Algorithm

```javascript
// ALGORITHM: renderMonthlySummary
// INPUT: yearMonth string "YYYY-MM"
// OUTPUT: void — updates monthly summary section in DOM
// PRECONDITION: yearMonth matches format /^\d{4}-\d{2}$/
// POSTCONDITION: DOM shows income, expenses, and net for given month

function renderMonthlySummary(yearMonth) {
  const filtered = state.transactions.filter(tx => tx.date.startsWith(yearMonth))
  const { total, income, expenses } = calculateBalance(filtered)

  document.getElementById("monthly-income").textContent = formatCurrency(income)
  document.getElementById("monthly-expenses").textContent = formatCurrency(expenses)
  document.getElementById("monthly-net").textContent = formatCurrency(total)

  // Also filter the main list and chart to show only this month
  renderTransactionList({ month: yearMonth })
  renderChart(filtered)
}
```

---

### Custom Category Add Algorithm

```javascript
// ALGORITHM: addCategory
// INPUT: name string
// OUTPUT: { success: boolean, error?: string }
// PRECONDITION: name is a user-supplied string (may be empty/whitespace)
// POSTCONDITION: If success, name is appended to state.categories and persisted
//                If failure, state.categories is unchanged

function addCategory(name) {
  const trimmed = name.trim()

  if (trimmed.length === 0) {
    return { success: false, error: "Category name cannot be empty" }
  }

  if (trimmed.length > 30) {
    return { success: false, error: "Category name must be 30 characters or fewer" }
  }

  const isDuplicate = state.categories
    .map(c => c.toLowerCase())
    .includes(trimmed.toLowerCase())

  if (isDuplicate) {
    return { success: false, error: "Category already exists" }
  }

  state.categories.push(trimmed)
  saveCategories(state.categories)
  populateCategoryDropdowns()

  return { success: true }
}
```

---

## Key Functions with Formal Specifications

### `createTransaction(formData)`

```javascript
function createTransaction(formData) // → Transaction
```

**Preconditions**:
- `validateTransaction(formData).valid === true`
- `state.categories.includes(formData.category)`

**Postconditions**:
- Returns a `Transaction` object with a unique `id`
- `transaction.amount` is negative if `type === "expense"`, positive if `type === "income"`
- `transaction.createdAt` equals `Date.now()` at time of call
- Transaction is pushed to `state.transactions` and persisted to Local Storage

---

### `deleteTransaction(id)`

```javascript
function deleteTransaction(id) // → void
```

**Preconditions**:
- `id` is a non-empty string
- A transaction with the given `id` exists in `state.transactions`

**Postconditions**:
- `state.transactions` no longer contains a transaction with `id`
- Local Storage is updated
- UI is re-rendered (balance, list, chart)

---

### `loadTransactions()`

```javascript
function loadTransactions() // → Transaction[]
```

**Preconditions**: None (safe to call even if storage is empty)

**Postconditions**:
- Returns a valid array (empty `[]` if nothing stored or parse fails)
- Does not mutate Local Storage

---

### `formatCurrency(amount)`

```javascript
function formatCurrency(amount) // → string
```

**Preconditions**:
- `amount` is a finite number

**Postconditions**:
- Returns a string formatted as currency (e.g., `"$4.50"`, `"-$4.50"`)
- Negative amounts are visually distinct (either prefixed with `-` or shown in red via CSS class)

---

### `generateId()`

```javascript
function generateId() // → string
```

**Preconditions**: None

**Postconditions**:
- Returns a string that is unique with overwhelming probability
- Does not rely on external libraries (uses `crypto.randomUUID()` if available, fallback to timestamp+random)

---

## Example Usage

```javascript
// --- Initializing the app ---
document.addEventListener("DOMContentLoaded", initApp)


// --- Adding a transaction ---
const formData = {
  description: "Grocery run",
  amount: "52.30",
  type: "expense",
  category: "Food",
  date: "2025-07-24"
}

const result = validateTransaction(formData)
if (result.valid) {
  const tx = createTransaction(formData)
  state.transactions.push(tx)
  saveTransactions(state.transactions)
  renderBalance()
  renderTransactionList()
  renderChart(state.transactions)
}


// --- Deleting a transaction ---
deleteTransaction("a1b2c3d4-e5f6-...")


// --- Adding a custom category ---
const outcome = addCategory("Subscriptions")
if (!outcome.success) {
  showError(outcome.error)
}


// --- Switching theme ---
toggleTheme()  // reads current theme, flips it, saves, applies


// --- Viewing monthly summary ---
renderMonthlySummary("2025-07")
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Balance Invariant

For all states, `balance.total === balance.income - balance.expenses`, where both `income` and `expenses` are non-negative.

**Validates: Requirements 5.1**

---

### Property 2: Category Referential Integrity

For all transactions `t` in `state.transactions`, `state.categories.includes(t.category)` holds.

**Validates: Requirements 9.7, 9.8**

---

### Property 3: Chart Arc Completeness

The sum of all arc angles in the donut chart equals exactly `2π` when at least one expense transaction exists.

**Validates: Requirements 7.1, 7.2**

---

### Property 4: Storage Consistency

After any mutation (add/delete transaction, add/delete category, change theme), the in-memory `state` and Local Storage are always in sync.

**Validates: Requirements 2.3, 4.2, 8.1, 8.2, 8.3, 9.5, 11.2**

---

### Property 5: Category Uniqueness

No two entries in `state.categories` are equal when compared case-insensitively.

**Validates: Requirements 9.3, 9.4**

---

### Property 6: Monthly Filter Correctness

For all transactions `t` returned by a filter for month `"YYYY-MM"`, `t.date.startsWith("YYYY-MM")` holds, and no transaction outside the month is included.

**Validates: Requirements 10.2, 10.5**

---

### Property 7: Theme Persistence Round-Trip

The theme applied on load always matches the theme most recently saved to Local Storage.

**Validates: Requirements 11.2, 11.3, 11.4**

---

### Property 8: Transaction ID Uniqueness

Submitting the same form data multiple times creates multiple distinct transactions (each with a unique `id`), not duplicates of the same record.

**Validates: Requirements 12.1, 12.3**

---

### Property 9: Validation Rejects Invalid Input Without Mutation

For any form data where `validateTransaction(formData).valid === false`, `state.transactions` remains unchanged after the failed submission.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 2.4**

---

### Property 10: Currency Formatting Correctness

`formatCurrency(n)` always returns a string matching `/^-?\$\d+\.\d{2}$/` for any finite number `n`.

**Validates: Requirements 5.5, 5.6**

---

### Property 11: Amount Sign Matches Transaction Type

Expense transactions always have negative `amount`; income transactions always have positive `amount`.

**Validates: Requirements 2.7, 2.8**

---

### Property 12: Transaction List Filter Completeness

For any filter passed to `renderTransactionList(filter)`, the rendered list contains every matching transaction and no non-matching transactions.

**Validates: Requirements 6.6, 10.2, 10.5**

---

## Error Handling

### Scenario 1: Local Storage Unavailable or Quota Exceeded

**Condition**: `localStorage.setItem()` throws (private browsing, quota exceeded, or blocked by browser policy)

**Response**: Wrap all storage writes in `try/catch`. On failure, display a non-blocking toast notification: "Could not save data. Storage may be unavailable."

**Recovery**: App continues to function in-memory for the session; data is not persisted.

---

### Scenario 2: Corrupted Local Storage Data

**Condition**: `JSON.parse()` throws when reading stored transactions or categories

**Response**: Catch the parse error, log a warning to the console, return the appropriate default value (`[]` for arrays, `{}` for settings).

**Recovery**: User starts with a clean state. Old corrupted data is overwritten on the next save operation.

---

### Scenario 3: Invalid Form Submission

**Condition**: User submits the add-transaction form with missing or invalid fields

**Response**: `validateTransaction()` returns `errors[]`. Each error is shown as an inline message below the relevant field.

**Recovery**: Form stays open, user corrects input. No transaction is created.

---

### Scenario 4: Delete Non-Existent Transaction

**Condition**: `deleteTransaction(id)` called with an id that no longer exists in state (e.g., double-click)

**Response**: Silently no-op — filter operation finds no match and returns the original array unchanged.

**Recovery**: UI re-renders with no visible change.

---

### Scenario 5: Canvas Not Supported

**Condition**: Browser does not support the `<canvas>` element (very rare in modern browsers)

**Response**: Show a `<noscript>`-style fallback message inside the chart container: "Chart not supported in this browser."

**Recovery**: Rest of the app functions normally without the chart.

---

## Testing Strategy

Since the project has no test setup requirement, all verification is manual.

### Manual Smoke Tests

| Test | Expected Result |
|------|-----------------|
| Open app fresh (empty storage) | Balance shows $0.00, list is empty, chart shows empty state |
| Add an expense transaction | Balance decreases, item appears in list, chart updates |
| Add an income transaction | Balance increases, item appears in list (green) |
| Delete a transaction | Balance recalculates, item removed, chart updates |
| Refresh page | All data persists (loaded from Local Storage) |
| Add a custom category | Appears in dropdown, persists after refresh |
| Switch to dark mode | UI changes, preference persists after refresh |
| Select a month filter | List and chart show only that month's data |
| Submit empty form | Inline validation errors shown, no transaction added |
| Enter invalid amount (text) | Validation error shown |
| Open on mobile viewport (375px) | Layout is usable, no horizontal scroll |

---

## Performance Considerations

- All data manipulation is O(n) over transactions — acceptable for personal-scale data (hundreds to low thousands of records).
- Chart re-render is synchronous and fast for small datasets. Canvas `clearRect` + redraw is cheaper than recreating DOM elements.
- Local Storage reads/writes are synchronous but negligible for small JSON payloads.
- No network requests at runtime — app is fully offline-capable after initial page load.
- For large datasets (1000+ transactions), consider paginating `renderTransactionList()` to avoid rendering too many DOM nodes at once.

---

## Security Considerations

- All user input is inserted into the DOM via `textContent` (not `innerHTML`) to prevent XSS.
- Local Storage data is user-controlled and client-side only — no server-side exposure.
- No sensitive data (passwords, PII) is collected or stored.
- `amount` values are parsed with `parseFloat` and validated before use to prevent injection via numeric fields.

---

## Dependencies

| Dependency | Source | Purpose |
|------------|--------|---------|
| None | — | No external libraries required |
| Canvas API | Browser built-in | Rendering the spending chart |
| Local Storage API | Browser built-in | Client-side data persistence |
| `crypto.randomUUID()` | Browser built-in | Generating unique transaction IDs (with fallback) |

All dependencies are browser-native. No `npm`, no build step, no bundler required.
