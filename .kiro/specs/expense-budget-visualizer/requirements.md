# Requirements Document

## Introduction

The Expense & Budget Visualizer is a mobile-friendly, single-page web application built with plain HTML, CSS, and Vanilla JavaScript. It allows users to log daily income and expense transactions, visualize spending by category through an interactive donut chart, track their running balance, and review their transaction history — all stored locally in the browser with no backend required.

The app is designed to be lightweight, dependency-free, and deployable as a static site on GitHub Pages. It supports three optional enhancements: custom spending categories, a monthly summary view, and a dark/light mode toggle.

---

## Glossary

- **App**: The Expense & Budget Visualizer single-page web application as a whole.
- **Controller**: The JavaScript module (`app.js`) that handles all application logic, state management, and event handling.
- **Transaction**: A single financial record representing either income or an expense, with fields for id, description, amount, category, date, type, and createdAt.
- **Transaction_Form**: The HTML form used to capture user input for a new transaction.
- **Transaction_List**: The scrollable DOM section that renders all transactions in reverse-chronological order.
- **Balance_Calculator**: The pure function `calculateBalance(transactions)` that computes total, income, and expenses.
- **Balance_Panel**: The DOM section at the top of the page displaying the current balance summary.
- **Chart_Renderer**: The function `renderChart(transactions)` that draws the spending donut chart using the Canvas API.
- **Category_Manager**: The set of functions managing the category list (`addCategory`, `deleteCategory`, `loadCategories`, `saveCategories`, `populateCategoryDropdowns`).
- **Monthly_Summary**: The DOM section and associated functions that filter and display data for a selected month.
- **Theme_Manager**: The set of functions managing dark/light theme toggling and persistence (`toggleTheme`, `applyTheme`, `loadSettings`, `saveSettings`).
- **Storage_Manager**: The set of functions that read and write data to the browser's Local Storage API.
- **ID_Generator**: The function `generateId()` responsible for producing unique transaction identifiers.
- **Validator**: The function `validateTransaction(formData)` that validates user-supplied transaction form data.
- **Currency_Formatter**: The function `formatCurrency(amount)` that converts a numeric amount to a display string.
- **Local_Storage**: The browser's `localStorage` API used for client-side persistence.

---

## Requirements

### Requirement 1: Application Initialization

**User Story:** As a user, I want the app to load my previously saved data automatically, so that I can continue from where I left off without re-entering anything.

#### Acceptance Criteria

1. WHEN the DOMContentLoaded event fires, THE App SHALL load transactions, categories, and settings from Local_Storage before rendering any UI section.
2. WHEN Local_Storage contains no transaction data, THE App SHALL initialize the transaction list with an empty array.
3. WHEN Local_Storage contains no category data, THE App SHALL initialize the category list with the seven built-in categories: Food, Transport, Shopping, Entertainment, Health, Utilities, and Other.
4. WHEN Local_Storage contains no settings data, THE App SHALL initialize settings with `{ theme: "light" }`.
5. WHEN the app initializes, THE Controller SHALL render the Balance_Panel, Transaction_List, Chart_Renderer, and all category dropdowns before returning control to the user.
6. WHEN the app initializes, THE Theme_Manager SHALL apply the persisted theme to the `<html>` element before any visual content is painted.
7. IF Local_Storage is unavailable or throws an error during the load phase, THEN THE App SHALL fall back to the defaults described in criteria 2, 3, and 4 and SHALL continue to render all UI sections normally.

---

### Requirement 2: Add Transaction

**User Story:** As a user, I want to add income and expense transactions using a form, so that I can keep an accurate record of my finances.

#### Acceptance Criteria

1. WHEN a user submits the Transaction_Form, THE Controller SHALL invoke the Validator with the submitted form data before creating any transaction.
2. WHEN validation succeeds, THE Controller SHALL create a new Transaction object — including a unique auto-generated id and a createdAt timestamp — and append it to the in-memory transaction list.
3. WHEN a transaction is added, THE Controller SHALL persist the updated transaction list to Local_Storage using the key `ebv_transactions`.
4. WHEN validation fails, THE Controller SHALL display inline error messages adjacent to the relevant fields and SHALL NOT create a transaction.
5. WHEN a transaction is successfully added, THE Controller SHALL reset the Transaction_Form to its default state with an empty description, today's date, and the category field set to its empty/placeholder state.
6. WHEN a transaction is added, THE Controller SHALL re-render the Balance_Panel, Transaction_List, and Chart_Renderer to reflect the new data.
7. IF the transaction type is "expense", THEN THE Transaction object SHALL store the amount as a negative number.
8. IF the transaction type is "income", THEN THE Transaction object SHALL store the amount as a positive number.
9. WHEN the Transaction_Form is submitted, THE Controller SHALL clear any previously displayed inline error messages before invoking the Validator.

---

### Requirement 3: Transaction Validation

**User Story:** As a user, I want the app to validate my input before saving a transaction, so that my financial data remains accurate and consistent.

#### Acceptance Criteria

1. WHEN the description field is empty or contains only whitespace characters, THE Validator SHALL return `{ valid: false }` with an error message for the description field.
2. WHEN the description field value exceeds 100 characters after trimming, THE Validator SHALL return `{ valid: false }` with an error message for the description field.
3. WHEN the amount field is zero, is negative, is not a finite number, or cannot be parsed as a number, THE Validator SHALL return `{ valid: false }` with an error message for the amount field.
4. WHEN the amount field value has more than two decimal places, THE Validator SHALL return `{ valid: false }` with an error message for the amount field.
5. WHEN the category field value is not present in the category list loaded at the time of validation, THE Validator SHALL return `{ valid: false }` with an error message for the category field.
6. WHEN the date field is missing, cannot be parsed as a valid date, or represents a date more than one day in the future relative to the current date at validation time, THE Validator SHALL return `{ valid: false }` with an error message for the date field.
7. WHEN the type field is missing or is a value other than "income" or "expense", THE Validator SHALL return `{ valid: false }` with an error message for the type field.
8. WHEN the Validator finds one or more errors, THE Validator SHALL return an object where `valid` is `false` and `errors` is a non-empty array of human-readable error strings.
9. WHEN the Validator finds no errors, THE Validator SHALL return an object where `valid` is `true` and `errors` is an empty array.

---

### Requirement 4: Delete Transaction

**User Story:** As a user, I want to delete individual transactions, so that I can correct mistakes or remove outdated records.

#### Acceptance Criteria

1. WHEN a user clicks the delete button on a transaction list item, THE Controller SHALL remove the transaction with the matching id from the in-memory transaction list, leaving all other transactions unchanged.
2. WHEN a transaction is deleted, THE Controller SHALL overwrite the previously stored transaction list in Local_Storage with the updated list.
3. WHEN a transaction is deleted, THE Controller SHALL re-render the Balance_Panel, Transaction_List, and Chart_Renderer within 100ms to reflect the removal.
4. IF `deleteTransaction` is called with an id that does not exist in the current transaction list, THEN THE Controller SHALL perform no operation, SHALL NOT update Local_Storage, and SHALL NOT re-render the UI.
5. IF Local_Storage is unavailable when persisting a deletion, THEN THE Controller SHALL display a non-blocking error notification and SHALL leave the in-memory state updated.

---

### Requirement 5: Balance Summary Panel

**User Story:** As a user, I want to see my current balance at a glance, so that I always know my net financial position.

#### Acceptance Criteria

1. THE Balance_Calculator SHALL compute `total` as `income - expenses`, where `income` is the sum of all positive transaction amounts and `expenses` is the sum of the absolute values of all negative transaction amounts, with both `income` and `expenses` being non-negative.
2. WHEN the balance total is positive, THE Balance_Panel SHALL apply a green color style to the displayed total amount text.
3. WHEN the balance total is negative, THE Balance_Panel SHALL apply a red color style to the displayed total amount text.
4. WHEN the balance total is zero, THE Balance_Panel SHALL display the formatted amount without any color indicator style applied.
5. WHEN the transaction list is empty, THE Balance_Calculator SHALL return `{ total: 0, income: 0, expenses: 0 }`.
6. THE Currency_Formatter SHALL format positive amounts as strings matching the pattern `$X.XX`, using comma separators for thousands (e.g., `$1,052.30`).
7. THE Currency_Formatter SHALL format negative amounts as strings matching the pattern `-$X.XX`, using comma separators for thousands (e.g., `-$4.50`).

---

### Requirement 6: Transaction History List

**User Story:** As a user, I want to browse my transaction history in chronological order, so that I can review my spending patterns.

#### Acceptance Criteria

1. THE Transaction_List SHALL render transactions sorted from most recent to oldest based on each transaction's `date` field; transactions with identical dates SHALL be displayed in reverse insertion order (most recently added first).
2. THE Transaction_List SHALL display each transaction with its formatted amount (currency symbol, exactly 2 decimal places), description text (truncated to 100 characters), category badge, and date formatted as DD/MM/YYYY.
3. WHEN a transaction type is "income", THE Transaction_List SHALL apply a green color style to the transaction's amount.
4. WHEN a transaction type is "expense", THE Transaction_List SHALL apply a red color style to the transaction's amount.
5. WHEN the transaction list is empty, THE Transaction_List SHALL display a non-interactive empty-state message in place of transaction items.
6. WHEN no filter object is passed to the render function, THE Transaction_List SHALL display all transactions in the current state.
7. WHEN a filter object is passed to the render function, THE Transaction_List SHALL display only the transactions whose fields match all specified filter criteria and SHALL NOT display any non-matching transactions.
8. IF a filter is applied and no transactions match, THE Transaction_List SHALL display the empty-state message.

---

### Requirement 7: Spending Category Chart

**User Story:** As a user, I want to see a visual breakdown of my expenses by category, so that I can quickly understand where my money is going.

#### Acceptance Criteria

1. WHEN one or more transactions with `amount < 0` (expense type) exist, THE Chart_Renderer SHALL aggregate those expense amounts by category and draw one arc segment per category on the canvas element with id `spending-chart`.
2. THE Chart_Renderer SHALL size each arc segment proportionally such that each arc angle equals `(category_total / grand_total) × 2π`, and the sum of all arc angles equals exactly `2π`.
3. THE Chart_Renderer SHALL draw a filled circular hole at the center of the chart using the CSS custom property `--bg-color` to create a donut appearance.
4. THE Chart_Renderer SHALL render a legend adjacent to the chart listing each category name alongside its corresponding color and total amount; categories with a zero total SHALL NOT appear in the legend.
5. WHEN no expense transactions exist, THE Chart_Renderer SHALL display an empty-state message and SHALL NOT draw any arc segments.
6. WHEN transaction data changes due to an add, delete, or edit operation, THE Chart_Renderer SHALL redraw the chart to reflect the updated data.
7. IF the browser does not support the Canvas API, THEN THE Chart_Renderer SHALL display the fallback message "Chart not supported in this browser" inside the chart container.
8. WHEN the chart is drawn, categories with a zero total SHALL NOT have an arc segment drawn and SHALL NOT appear in the legend.

---

### Requirement 8: Local Storage Persistence

**User Story:** As a user, I want my data to be saved automatically in my browser, so that it is still available the next time I open the app.

#### Acceptance Criteria

1. THE Storage_Manager SHALL use the Local_Storage key `ebv_transactions` to read and write transaction data as a JSON array of transaction objects.
2. THE Storage_Manager SHALL use the Local_Storage key `ebv_categories` to read and write category data as a JSON array of strings.
3. THE Storage_Manager SHALL use the Local_Storage key `ebv_settings` to read and write settings data as a JSON object.
4. WHEN Local_Storage returns a non-null, non-empty string for a given key, THE Storage_Manager SHALL parse it and return the corresponding data structure.
5. IF Local_Storage returns null or an empty string for a given key, THEN THE Storage_Manager SHALL return the appropriate default value for that key (`[]` for transactions and categories, `{ theme: "light" }` for settings).
6. IF `JSON.parse` throws an error when reading from Local_Storage, THEN THE Storage_Manager SHALL log a warning to the browser console and return the appropriate default value for that key.
7. IF `localStorage.setItem` throws an error, THEN THE Storage_Manager SHALL display a non-blocking toast notification indicating that data could not be saved and SHALL NOT propagate the error.

---

### Requirement 9: Category Manager

**User Story:** As a user, I want to manage spending categories and add custom ones, so that I can organize my transactions in a way that fits my lifestyle.

#### Acceptance Criteria

1. WHEN a user submits a new category name, THE Category_Manager SHALL trim leading and trailing whitespace from the name before any validation or storage operation.
2. IF the category name is empty after trimming, THEN THE Category_Manager SHALL return `{ success: false }` with an error message and SHALL NOT modify the category list.
3. IF the category name exceeds 30 characters after trimming, THEN THE Category_Manager SHALL return `{ success: false }` with an error message and SHALL NOT modify the category list.
4. IF a category with the same name already exists in the list when compared case-insensitively, THEN THE Category_Manager SHALL return `{ success: false }` with a duplicate error message and SHALL NOT modify the category list.
5. WHEN a category is successfully added, THE Category_Manager SHALL append the trimmed name to the in-memory category list and persist the updated list to Local_Storage under the key `ebv_categories`.
6. WHEN the category list changes, THE Category_Manager SHALL update all category `<select>` elements in the DOM to reflect the current list.
7. IF a category is referenced by one or more existing transactions, THEN THE Category_Manager SHALL prevent deletion of that category and display an error message to the user.
8. WHEN a category that is not referenced by any transaction is deleted, THE Category_Manager SHALL remove it from the in-memory category list, persist the updated list to Local_Storage, and display a confirmation message to the user.
9. THE Category_Manager SHALL always include the following seven built-in categories as the default list when no categories are stored: Food, Transport, Shopping, Entertainment, Health, Utilities, and Other.
10. THE Category_Manager SHALL prevent deletion of any of the seven built-in categories regardless of whether they are referenced by existing transactions.

---

### Requirement 10: Monthly Summary View

**User Story:** As a user, I want to filter my transactions and chart by month, so that I can analyze my spending patterns over specific time periods.

#### Acceptance Criteria

1. THE Monthly_Summary SHALL derive the list of available months by extracting all unique `YYYY-MM` prefix values from the `date` fields of the current transaction list, sort them in descending chronological order (most recent first), and populate a month-picker `<select>` element with those values.
2. IF the transaction list is empty, THEN THE Monthly_Summary SHALL disable the month-picker `<select>` element and display no month options.
3. WHEN a user selects a month from the month-picker, THE Monthly_Summary SHALL filter transactions to include only those whose `date` field starts with the selected `YYYY-MM` value.
4. WHEN a month is selected, THE Monthly_Summary SHALL display the total income, total expenses, and net amount for that month — each rounded to two decimal places — using the Balance_Calculator applied to the filtered transactions.
5. WHEN a month is selected, THE Chart_Renderer SHALL render the spending donut chart using only the transactions from that month.
6. IF a selected month contains no expense transactions, THEN THE Chart_Renderer SHALL display an empty-state message instead of drawing the donut chart.
7. WHEN a month is selected, THE Transaction_List SHALL display only the transactions from that month.

---

### Requirement 11: Dark/Light Theme Toggle

**User Story:** As a user, I want to switch between dark and light themes, so that I can use the app comfortably in different lighting conditions.

#### Acceptance Criteria

1. WHEN the theme toggle button is clicked, THE Theme_Manager SHALL switch the active theme to "dark" if the current theme is "light", or to "light" if the current theme is "dark".
2. WHEN the theme changes, THE Theme_Manager SHALL persist the new theme value to Local_Storage under the key `ebv_settings` within 100ms of the toggle action.
3. WHEN `applyTheme` is called with a value of "light" or "dark", THE Theme_Manager SHALL set the `data-theme` attribute on the `<html>` element to that value, allowing CSS to apply the corresponding theme styles.
4. IF `applyTheme` is called with a value other than "light" or "dark", THEN THE Theme_Manager SHALL default to applying the "light" theme.
5. WHEN the app loads, THE Theme_Manager SHALL read the theme value from the `ebv_settings` key in Local_Storage and invoke `applyTheme` with that value before the first render.
6. IF the `ebv_settings` key is absent from Local_Storage or contains an invalid theme value, THEN THE Theme_Manager SHALL default to applying the "light" theme.

---

### Requirement 12: Unique Transaction Identification

**User Story:** As a developer, I want each transaction to have a unique identifier, so that delete and lookup operations are always unambiguous.

#### Acceptance Criteria

1. THE ID_Generator SHALL produce a unique string identifier, no longer than 128 characters, for each call, such that no two concurrent or sequential calls within the same session return the same value.
2. WHEN `crypto.randomUUID()` is available in the browser environment, THE ID_Generator SHALL use it to produce the identifier.
3. IF `crypto.randomUUID()` is unavailable, THEN THE ID_Generator SHALL produce an identifier by concatenating the current millisecond-precision timestamp with a random integer in the range [0, 999999999].
4. THE Controller SHALL assign the auto-generated id to each Transaction object at creation time and SHALL NOT apply any caller-supplied id value.

---

### Requirement 13: Accessibility and Security

**User Story:** As a user, I want the app to be accessible and secure, so that I can use it with assistive technologies and without risk of data injection.

#### Acceptance Criteria

1. THE App SHALL render a usable layout at viewport widths of 375 pixels and above without requiring horizontal scrolling.
2. THE App SHALL use semantic HTML elements (such as `<header>`, `<main>`, `<section>`, `<button>`, `<form>`, `<label>`) and SHALL provide ARIA labels on interactive controls that lack visible text labels.
3. ALL interactive controls in the App SHALL be reachable via the Tab key and SHALL display a visible focus indicator when focused.
4. THE App SHALL insert all user-supplied content into the DOM exclusively via the `textContent` property and SHALL NOT use `innerHTML` or equivalent methods to insert user data, in order to prevent cross-site scripting attacks.
5. THE App SHALL define all theme-related color values as CSS custom properties and SHALL apply theme variants using `[data-theme]` attribute selectors on the `<html>` element.

---

### Requirement 14: Zero-Dependency Static Deployment

**User Story:** As a developer, I want the app to run without any external dependencies or build tools, so that it can be deployed directly to GitHub Pages from a repository.

#### Acceptance Criteria

1. THE App SHALL use only browser-native APIs (Canvas API, Local Storage API, `crypto.randomUUID()`) and SHALL NOT import or reference any external JavaScript libraries, npm packages, or CDN-hosted scripts.
2. THE App SHALL be runnable by opening `index.html` directly in a browser using the `file://` protocol without any build step, bundler, transpiler, or package manager.
3. THE App SHALL be deployable as a static site consisting of `index.html`, `css/style.css`, and `js/app.js` with no server-side runtime requirement.
4. WHEN deployed to GitHub Pages, ALL App features SHALL function correctly at the deployed URL without any additional configuration.
5. THE App SHALL contain no references to `localhost`, hardcoded IP addresses, or environment-specific paths that would prevent correct operation after static deployment.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Balance Invariant

*For any* array of transactions, `calculateBalance(transactions)` SHALL return a result where `total === income - expenses`, and both `income` and `expenses` are greater than or equal to zero.

**Validates: Requirements 5.1**

---

### Property 2: Category Referential Integrity

*For any* state in which one or more transactions exist, every transaction's `category` field SHALL match a value present in `state.categories`.

**Validates: Requirements 9.7, 9.8**

---

### Property 3: Chart Arc Completeness

*For any* non-empty set of expense transactions, the sum of all arc angles drawn by the Chart_Renderer SHALL equal exactly `2π`.

**Validates: Requirements 7.1, 7.2**

---

### Property 4: Storage Consistency

*For any* state mutation (add transaction, delete transaction, add category, delete category, change theme), the value retrieved from Local_Storage for the corresponding key SHALL equal the serialized form of the current in-memory state after the mutation.

**Validates: Requirements 2.3, 4.2, 8.1, 8.2, 8.3, 9.5, 11.2**

---

### Property 5: Category Uniqueness

*For any* sequence of `addCategory` calls, no two entries in `state.categories` SHALL be equal when compared case-insensitively.

**Validates: Requirements 9.3, 9.4**

---

### Property 6: Monthly Filter Correctness

*For any* month filter value `"YYYY-MM"`, every transaction returned by the filter SHALL satisfy `t.date.startsWith("YYYY-MM")`, and no transaction whose date does not start with `"YYYY-MM"` SHALL be included in the result.

**Validates: Requirements 10.2, 10.5**

---

### Property 7: Theme Persistence Round-Trip

*For any* theme value saved by the Theme_Manager, re-initializing the app (calling `initApp`) SHALL apply that exact theme value, so the user always sees the theme they last selected.

**Validates: Requirements 11.2, 11.3, 11.4**

---

### Property 8: Transaction ID Uniqueness

*For any* number N ≥ 1 of transactions created within the same session, all N transactions SHALL have mutually distinct `id` values.

**Validates: Requirements 12.1, 12.3**

---

### Property 9: Validation Rejects Invalid Input Without Mutation

*For any* form data for which `validateTransaction(formData).valid === false`, the transaction list in `state.transactions` SHALL remain unchanged after the failed submission.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 2.4**

---

### Property 10: Currency Formatting Correctness

*For any* finite number `n`, `formatCurrency(n)` SHALL return a string matching the regular expression `/^-?\$\d+\.\d{2}$/`.

**Validates: Requirements 5.5, 5.6**

---

### Property 11: Amount Sign Matches Transaction Type

*For any* transaction created via the Transaction_Form, an "expense" type transaction SHALL have `amount < 0` and an "income" type transaction SHALL have `amount > 0`.

**Validates: Requirements 2.7, 2.8**

---

### Property 12: Transaction List Filter Completeness

*For any* filter object passed to `renderTransactionList(filter)`, the rendered list SHALL contain every transaction that matches all filter criteria and SHALL NOT contain any transaction that does not match all filter criteria.

**Validates: Requirements 6.6, 10.2, 10.5**
