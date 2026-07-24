# Implementation Plan: Expense & Budget Visualizer

## Overview

Build a zero-dependency, single-page web app using plain HTML, CSS, and Vanilla JavaScript. Implementation is split into incremental coding steps that build on each other: file scaffolding → state/storage → core logic → rendering → optional features → wiring.

---

## Tasks

- [x] 1. Scaffold static file structure and HTML shell
  - Create `index.html` with semantic layout: header (balance panel + theme toggle), main (form, chart, transaction list), and footer
  - Create `css/style.css` with CSS custom properties for both light and dark themes using `[data-theme]` attribute selectors
  - Create `js/app.js` with top-level `state` object (`{ transactions: [], categories: [], settings: {} }`) and `DOMContentLoaded` listener calling `initApp`
  - Add `<canvas id="spending-chart">` inside the chart section with a sibling fallback message hidden by default
  - Add the Transaction_Form with fields: description (text), amount (number), type (radio/select), category (select), date (date picker defaulting to today)
  - Add all required ARIA labels and semantic elements for keyboard navigation and screen-reader support
  - _Requirements: 13.1, 13.2, 14.1, 14.3_

- [x] 2. Implement state management, Local Storage persistence, and ID generation
  - [x] 2.1 Implement `generateId()` using `crypto.randomUUID()` with a timestamp+random fallback
    - _Requirements: 12.1, 12.2_
  - [x] 2.2 Implement `saveTransactions`, `loadTransactions`, `saveCategories`, `loadCategories`, `saveSettings`, `loadSettings` — all using the `ebv_transactions`, `ebv_categories`, `ebv_settings` keys
    - Wrap `localStorage.setItem` calls in `try/catch`; on error call `showStorageError()`
    - Wrap `JSON.parse` calls in `try/catch`; on error log a console warning and return the appropriate default value
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_
  - [ ]* 2.3 Write property test for storage consistency (Property 4)
    - **Property 4: Storage Consistency** — after any state mutation the in-memory `state` and the corresponding `localStorage` entry are always in sync
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.4**
  - [x] 2.4 Implement `initApp` to load all state, apply theme, populate dropdowns, and render all UI sections
    - Return defaults when storage is empty (empty array for transactions, built-in 7 categories, `{ theme: "light" }` for settings)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

- [x] 3. Implement transaction validation and form handling
  - [x] 3.1 Implement `validateTransaction(formData)` returning `{ valid: boolean, errors: string[] }`
    - Validate description (non-empty, ≤ 100 chars), amount (non-zero number, ≤ 2 decimal places), category (exists in state), date (parseable)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_
  - [ ]* 3.2 Write property test for validation rejecting invalid input without state mutation (Property 9)
    - **Property 9: Validation Rejects Invalid Input Without State Mutation** — for any formData where `validateTransaction(formData).valid === false`, `state.transactions` remains unchanged
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.8**
  - [x] 3.3 Implement `handleFormSubmit(event)` — call `validateTransaction`, show inline errors per field on failure, call `createTransaction` + persist + re-render on success, then call `clearForm()`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.7, 3.8_
  - [ ]* 3.4 Write property test for transaction ID uniqueness (Property 8)
    - **Property 8: Transaction ID Uniqueness** — for any N ≥ 1 valid form submissions, all N created transactions have distinct `id` values
    - **Validates: Requirements 12.1, 12.3**

- [x] 4. Implement core transaction and balance logic
  - [x] 4.1 Implement `createTransaction(formData)` returning a `Transaction` object
    - Assign auto-generated `id`, set `amount` negative for "expense" and positive for "income", set `createdAt` to `Date.now()`
    - _Requirements: 2.2, 2.7, 2.8, 12.1, 12.2_
  - [ ]* 4.2 Write property test for amount sign matching transaction type (Property 11)
    - **Property 11: Amount Sign Matches Transaction Type** — expense transactions always have negative `amount`, income transactions always have positive `amount`
    - **Validates: Requirements 2.7, 2.8**
  - [x] 4.3 Implement `deleteTransaction(id)` — filter from state, persist, re-render; silently no-op for unknown ids
    - _Requirements: 4.1, 4.2, 4.3, 4.4_
  - [x] 4.4 Implement `calculateBalance(transactions)` returning `{ total, income, expenses }`
    - _Requirements: 5.1_
  - [ ]* 4.5 Write property test for balance invariant (Property 1)
    - **Property 1: Balance Invariant** — `total === income - expenses` with both `income` and `expenses` non-negative for all transaction arrays
    - **Validates: Requirements 5.1**
  - [x] 4.6 Implement `formatCurrency(amount)` returning strings of the form `"$X.XX"` or `"-$X.XX"`
    - _Requirements: 5.5, 5.6_
  - [ ]* 4.7 Write property test for currency formatting correctness (Property 10)
    - **Property 10: Currency Formatting Correctness** — `formatCurrency(n)` always matches `/^-?\$\d+\.\d{2}$/` for any finite number
    - **Validates: Requirements 5.5, 5.6**

- [x] 5. Checkpoint — Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement rendering functions
  - [x] 6.1 Implement `renderBalance()` — compute balance, update DOM elements, apply green/red color class based on sign
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 6.2 Implement `renderTransactionList(filter)` — render reverse-chronological list items with amount (green/red), description, category badge, date, and delete button; show empty-state message when list is empty; support optional `{ month, category }` filter
    - Insert all user content via `textContent` only
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 13.3_
  - [ ]* 6.3 Write property test for transaction list filter completeness (Property 12)
    - **Property 12: Transaction List Filter Completeness** — for any filter, rendered list contains every matching transaction and no non-matching transactions
    - **Validates: Requirements 6.6, 10.2, 10.5**
  - [x] 6.4 Implement `renderChart(transactions)` using the Canvas API
    - Aggregate expenses by category, draw proportional donut arcs starting at -π/2, draw donut hole using `var(--bg-color)`, render legend; show empty-state message when no expense transactions exist
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_
  - [ ]* 6.5 Write property test for chart arc completeness (Property 3)
    - **Property 3: Chart Arc Completeness** — sum of all arc angles equals exactly `2π` for any non-empty set of expense transactions
    - **Validates: Requirements 7.1, 7.2**
  - [x] 6.6 Add canvas fallback: detect missing Canvas API support and show the fallback message "Chart not supported in this browser"
    - _Requirements: 7.7_

- [x] 7. Implement Category Manager (custom categories optional feature)
  - [x] 7.1 Implement `loadCategories()` and `saveCategories(categories)` — default to the seven built-in categories when storage is empty
    - _Requirements: 1.3, 9.9_
  - [x] 7.2 Implement `addCategory(name)` — trim, validate (non-empty, ≤ 30 chars, case-insensitive uniqueness check), push to state, save, repopulate dropdowns
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_
  - [ ]* 7.3 Write property test for category uniqueness (Property 5)
    - **Property 5: Category Uniqueness** — no two entries in `state.categories` are equal case-insensitively after any sequence of `addCategory` calls
    - **Validates: Requirements 9.3, 9.4, 9.5**
  - [x] 7.4 Implement `deleteCategory(name)` — block deletion if any transaction references the category, otherwise remove from state and save
    - _Requirements: 9.7, 9.8_
  - [ ]* 7.5 Write property test for category referential integrity (Property 2)
    - **Property 2: Category Referential Integrity** — for all transactions in state, `state.categories.includes(t.category)` always holds
    - **Validates: Requirements 9.7, 9.8**
  - [x] 7.6 Implement `populateCategoryDropdowns()` — update all `<select>` elements in the DOM with the current category list
    - _Requirements: 9.6_

- [x] 8. Implement Monthly Summary View (optional feature)
  - [x] 8.1 Implement `getAvailableMonths()` — extract unique "YYYY-MM" values from `state.transactions` dates
    - _Requirements: 10.1_
  - [x] 8.2 Implement `renderMonthlySummary(yearMonth)` — filter transactions for the given month, compute totals using `calculateBalance`, update monthly income/expenses/net DOM elements, call `renderTransactionList({ month: yearMonth })` and `renderChart(filtered)`
    - _Requirements: 10.2, 10.3, 10.4, 10.5_
  - [ ]* 8.3 Write property test for monthly filter correctness (Property 6)
    - **Property 6: Monthly Filter Correctness** — every transaction returned by the month filter satisfies `t.date.startsWith("YYYY-MM")`; no transaction outside the month is included
    - **Validates: Requirements 10.2, 10.4**
  - [x] 8.4 Populate the month-picker `<select>` with the months returned by `getAvailableMonths()` and attach a change handler that calls `renderMonthlySummary`
    - _Requirements: 10.1, 10.2_

- [x] 9. Implement Theme Toggle (optional feature)
  - [x] 9.1 Implement `applyTheme(theme)` — set `data-theme` attribute on `<html>` element; CSS handles all visual changes
    - _Requirements: 11.3_
  - [x] 9.2 Implement `toggleTheme()` — read current theme from state, flip it, call `saveSettings`, call `applyTheme`
    - _Requirements: 11.2_
  - [ ]* 9.3 Write property test for theme persistence round-trip (Property 7)
    - **Property 7: Theme Persistence Round-Trip** — re-running `initApp` always applies the exact theme value that was most recently persisted
    - **Validates: Requirements 11.2, 11.3, 11.4**
  - [x] 9.4 Attach click handler on the theme toggle button to call `toggleTheme()`
    - _Requirements: 11.1_

- [x] 10. Wire all event listeners and complete `initApp`
  - [x] 10.1 Implement `attachEventListeners()` — wire form submit, delete button clicks (event delegation on list), category add/delete buttons, month-picker change, theme toggle button
    - _Requirements: 2.1, 4.1, 9.1, 10.2, 11.1_
  - [x] 10.2 Complete `initApp` to call in order: load all state → `applyTheme` → `populateCategoryDropdowns` → `renderBalance` → `renderTransactionList` → `renderChart` → `renderMonthlySummary` → `attachEventListeners`
    - _Requirements: 1.1, 1.5, 1.6_
  - [x] 10.3 Implement `showStorageError()` as a non-blocking toast notification displaying "Could not save data. Storage may be unavailable."
    - _Requirements: 8.6_

- [x] 11. Implement responsive CSS and mobile layout
  - Add responsive layout rules ensuring no horizontal scrolling at 375px+ viewports
  - Implement CSS custom properties for theme colors referenced throughout the stylesheet (including `--bg-color` used by the donut hole)
  - Ensure chart canvas and legend are readable on small screens
  - _Requirements: 13.1, 13.4_

- [x] 12. Final checkpoint — Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- Each task references specific requirements for traceability
- All user content must be inserted via `textContent` (never `innerHTML`) per requirement 13.3
- No npm, no bundler, no external libraries — browser-native APIs only (requirement 14.1, 14.2)
- Property tests validate universal correctness properties; unit tests validate specific examples and edge cases
- Checkpoints at tasks 5 and 12 ensure incremental validation before proceeding

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2.1"] },
    { "id": 1, "tasks": ["2.2", "2.4"] },
    { "id": 2, "tasks": ["2.3", "3.1", "4.1", "4.4", "4.6", "7.1", "9.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "4.2", "4.3", "4.5", "4.7", "6.1", "6.4", "6.6", "7.6"] },
    { "id": 4, "tasks": ["3.4", "6.2", "6.5", "7.2", "8.1", "9.2"] },
    { "id": 5, "tasks": ["6.3", "7.3", "7.4", "8.2", "9.3", "9.4"] },
    { "id": 6, "tasks": ["7.5", "8.3", "8.4", "10.1", "10.2", "10.3"] }
  ]
}
```
