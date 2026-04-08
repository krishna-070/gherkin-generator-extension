// Rule-Based Gherkin Generator
// Converts recorded action steps into proper Gherkin BDD syntax.

'use strict';

/**
 * Main entry point.
 * @param {Array}  steps        - Array of recorded action objects
 * @param {string} featureName  - Feature block name
 * @param {string} scenarioName - Scenario block name
 * @param {string} [tags]       - Optional tags (e.g. "@smoke @regression")
 * @returns {string} Full Gherkin feature file text
 */
function generateGherkin(steps, featureName, scenarioName, tags = '') {
  if (!steps || steps.length === 0) {
    return `Feature: ${featureName}\n\n  Scenario: ${scenarioName}\n    # No steps recorded yet`;
  }

  const lines = [];

  // Tags
  if (tags && tags.trim()) {
    lines.push(tags.trim());
  }

  lines.push(`Feature: ${escapeGherkin(featureName)}`);
  lines.push('');

  // Docstring — optional context comment
  const firstNav = steps.find(s => s.type === 'navigate');
  if (firstNav) {
    lines.push(`  # URL: ${firstNav.url}`);
    lines.push(`  # Steps: ${steps.length}`);
    lines.push('');
  }

  lines.push(`  Scenario: ${escapeGherkin(scenarioName)}`);

  // Convert each step
  let prevKeyword = null;
  let stepIndex = 0;

  for (const step of steps) {
    const result = stepToGherkin(step, stepIndex, prevKeyword);
    if (!result) continue;

    lines.push(`    ${result.line}`);
    prevKeyword = result.keyword;
    stepIndex++;
  }

  // Add an empty Then at end if recording ended with When steps
  if (prevKeyword === 'When') {
    lines.push(`    Then I verify the page state`);
  }

  lines.push('');
  return lines.join('\n');
}

/**
 * Converts a single recorded action to a Gherkin step.
 * Returns { line, keyword } or null to skip.
 */
function stepToGherkin(step, index, prevKeyword) {
  const isFirst = index === 0;

  switch (step.type) {
    case 'navigate':
      return navigate(step, isFirst, prevKeyword);

    case 'click':
      return click(step, prevKeyword);

    case 'input':
      return input(step, prevKeyword);

    case 'select':
      return select(step, prevKeyword);

    case 'checkbox':
      return checkbox(step, prevKeyword);

    case 'radio':
      return radio(step, prevKeyword);

    case 'submit':
      return submit(step, prevKeyword);

    case 'file':
      return fileUpload(step, prevKeyword);

    case 'hotkey':
      return hotkey(step, prevKeyword);

    case 'assert':
      return assertion(step, prevKeyword);

    case 'scroll':
      return scroll(step, prevKeyword);

    default:
      return null;
  }
}


//  STEP CONVERTERS

function navigate(step, isFirst, prevKeyword) {
  const kw = isFirst || prevKeyword === null ? 'Given' : 'And';
  const url = step.url;

  // Try to make URL friendlier
  try {
    const parsed = new URL(url);
    const path = parsed.pathname;

    // Map common paths to friendly names
    if (path === '/' || path === '') {
      return { line: `${kw} I am on the home page`, keyword: kw };
    }
    if (path.includes('/login') || path.includes('/signin')) {
      return { line: `${kw} I am on the login page`, keyword: kw };
    }
    if (path.includes('/register') || path.includes('/signup')) {
      return { line: `${kw} I am on the registration page`, keyword: kw };
    }
    if (path.includes('/dashboard')) {
      return { line: `${kw} I am on the dashboard page`, keyword: kw };
    }
    if (path.includes('/profile')) {
      return { line: `${kw} I am on the profile page`, keyword: kw };
    }
    if (path.includes('/settings')) {
      return { line: `${kw} I am on the settings page`, keyword: kw };
    }
    if (path.includes('/checkout')) {
      return { line: `${kw} I am on the checkout page`, keyword: kw };
    }
    if (path.includes('/cart')) {
      return { line: `${kw} I am on the shopping cart page`, keyword: kw };
    }
    if (path.includes('/search')) {
      return { line: `${kw} I am on the search page`, keyword: kw };
    }
  } catch (e) {}

  return { line: `${kw} I navigate to "${url}"`, keyword: kw };
}

function click(step, prevKeyword) {
  const kw = resolveKeyword(prevKeyword, 'When');
  const label = q(step.label);

  switch (step.elementType) {
    case 'button':
      return { line: `${kw} I click the "${label}" button`, keyword: kw };
    case 'link':
      return { line: `${kw} I click the "${label}" link`, keyword: kw };
    case 'checkbox':
      // Checkbox click → handled by 'checkbox' type event better
      return { line: `${kw} I click the "${label}" checkbox`, keyword: kw };
    case 'radio':
      return { line: `${kw} I select the "${label}" radio option`, keyword: kw };
    case 'tab':
      return { line: `${kw} I click the "${label}" tab`, keyword: kw };
    case 'menuitem':
      return { line: `${kw} I click the "${label}" menu item`, keyword: kw };
    case 'clickable':
      return { line: `${kw} I click on "${label}"`, keyword: kw };
    default:
      return { line: `${kw} I click on "${label}"`, keyword: kw };
  }
}

function input(step, prevKeyword) {
  const kw = resolveKeyword(prevKeyword, 'When');
  const label = q(step.label);
  const value = q(step.value);

  if (step.inputType === 'email') {
    return { line: `${kw} I enter "${value}" in the "${label}" email field`, keyword: kw };
  }
  if (step.inputType === 'password') {
    return { line: `${kw} I enter a password in the "${label}" field`, keyword: kw };
  }
  if (step.inputType === 'number' || step.inputType === 'tel') {
    return { line: `${kw} I enter "${value}" in the "${label}" field`, keyword: kw };
  }
  if (step.inputType === 'search') {
    return { line: `${kw} I search for "${value}" in the "${label}" field`, keyword: kw };
  }
  if (step.inputType === 'date') {
    return { line: `${kw} I set the "${label}" date to "${value}"`, keyword: kw };
  }
  if (step.inputType === 'time') {
    return { line: `${kw} I set the "${label}" time to "${value}"`, keyword: kw };
  }
  if (step.inputType === 'url') {
    return { line: `${kw} I enter "${value}" in the "${label}" URL field`, keyword: kw };
  }

  // textarea
  if (step.value && step.value.length > 50) {
    return { line: `${kw} I fill in the "${label}" field with text`, keyword: kw };
  }

  return { line: `${kw} I type "${value}" in the "${label}" field`, keyword: kw };
}

function select(step, prevKeyword) {
  const kw = resolveKeyword(prevKeyword, 'When');
  const label = q(step.label);
  const value = q(step.value);
  return { line: `${kw} I select "${value}" from the "${label}" dropdown`, keyword: kw };
}

function checkbox(step, prevKeyword) {
  const kw = resolveKeyword(prevKeyword, 'When');
  const label = q(step.label);
  const action = step.checked ? 'check' : 'uncheck';
  return { line: `${kw} I ${action} the "${label}" checkbox`, keyword: kw };
}

function radio(step, prevKeyword) {
  const kw = resolveKeyword(prevKeyword, 'When');
  const label = q(step.label || step.value);
  return { line: `${kw} I select the "${label}" option`, keyword: kw };
}

function submit(step, prevKeyword) {
  const kw = resolveKeyword(prevKeyword, 'When');
  if (!step.label || step.label === 'form') {
    return { line: `${kw} I submit the form`, keyword: kw };
  }
  return { line: `${kw} I submit the "${q(step.label)}" form`, keyword: kw };
}

function fileUpload(step, prevKeyword) {
  const kw = resolveKeyword(prevKeyword, 'When');
  const label = q(step.label);
  const value = q(step.value);
  return { line: `${kw} I upload "${value}" via the "${label}" file input`, keyword: kw };
}

function hotkey(step, prevKeyword) {
  const kw = resolveKeyword(prevKeyword, 'When');
  return { line: `${kw} I press "${step.label}"`, keyword: kw };
}

function assertion(step, prevKeyword) {
  const kw = 'Then';
  const text = q(step.value);
  return { line: `${kw} I should see "${text}"`, keyword: kw };
}

function scroll(step, prevKeyword) {
  const kw = resolveKeyword(prevKeyword, 'When');
  const dir = step.direction || 'down';
  return { line: `${kw} I scroll ${dir} the page`, keyword: kw };
}


//  UTILITIES

/** Pick correct Gherkin keyword based on flow */
function resolveKeyword(prevKeyword, defaultKw) {
  if (!prevKeyword) return defaultKw;
  if (prevKeyword === defaultKw) return 'And';
  return defaultKw;
}

/** Escape special chars in Gherkin step values */
function q(str) {
  if (!str) return '';
  return String(str).replace(/"/g, '\\"').slice(0, 80);
}

/** Escape feature/scenario names */
function escapeGherkin(str) {
  if (!str) return 'Untitled';
  return String(str).replace(/[|#@]/g, '').trim() || 'Untitled';
}

/**
 * Get step icon for UI display
 */
function getStepIcon(step) {
  const icons = {
    navigate:  '🌐',
    click:     step?.elementType === 'link' ? '🔗' : step?.elementType === 'button' ? '🖱️' : '👆',
    input:     step?.inputType === 'password' ? '🔒' : '⌨️',
    select:    '📋',
    checkbox:  '☑️',
    radio:     '🔘',
    submit:    '📤',
    file:      '📎',
    hotkey:    '⌨️',
    assert:    '✅',
    scroll:    '↕️',
    hotkey:    '⚡'
  };
  return icons[step?.type] || '▶️';
}

/**
 * Get a short human-readable summary for the steps list UI
 */
function getStepSummary(step) {
  switch (step.type) {
    case 'navigate':
      try {
        return `Navigate → ${new URL(step.url).pathname || '/'}`;
      } catch {
        return `Navigate → ${step.url}`;
      }
    case 'click':
      return `Click "${step.label}"`;
    case 'input':
      if (step.inputType === 'password') return `Type password in "${step.label}"`;
      return `Type "${step.value}" → "${step.label}"`;
    case 'select':
      return `Select "${step.value}" from "${step.label}"`;
    case 'checkbox':
      return `${step.checked ? 'Check' : 'Uncheck'} "${step.label}"`;
    case 'radio':
      return `Select option "${step.label}"`;
    case 'submit':
      return `Submit form "${step.label}"`;
    case 'file':
      return `Upload "${step.value}" to "${step.label}"`;
    case 'hotkey':
      return `Press ${step.label}`;
    case 'assert':
      return `Verify: "${step.value}"`;
    case 'scroll':
      return `Scroll ${step.direction || 'down'}`;
    default:
      return step.label || step.type;
  }
}

/**
 * Merge consecutive duplicate navigate steps (dedup)
 */
function deduplicateSteps(steps) {
  const result = [];
  for (let i = 0; i < steps.length; i++) {
    const current = steps[i];
    const prev = result[result.length - 1];

    // Skip duplicate navigations
    if (current.type === 'navigate' && prev && prev.type === 'navigate' && prev.url === current.url) {
      continue;
    }

    // Skip click immediately followed by input on same element (input wins)
    if (
      current.type === 'input' &&
      prev &&
      prev.type === 'click' &&
      prev.label === current.label
    ) {
      result.pop(); // remove the click, keep input
    }

    result.push(current);
  }
  return result;
}

// Export for popup.js usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { generateGherkin, getStepIcon, getStepSummary, deduplicateSteps, stepToGherkin };
}


// ═══════════════════════════════════════════════════════════════
//  ENGLISH TEST CASE GENERATOR
//  Converts recorded steps into a structured plain-English
//  test case document — no BDD keywords, fully readable by
//  manual QA engineers, business stakeholders, and clients.
// ═══════════════════════════════════════════════════════════════

/**
 * Generates a rich plain-English test case document.
 *
 * @param {Array}  steps       - Recorded step objects
 * @param {Object} opts        - Configuration options:
 *   featureName   {string} - Module / feature name
 *   scenarioName  {string} - Test case title
 *   priority      {string} - High / Medium / Low / Critical
 *   testType      {string} - Functional / Regression / Smoke etc.
 *   objective     {string} - What the test verifies (auto-generated if empty)
 *   expectedResult{string} - Expected outcome (auto-generated if empty)
 *   dedupe        {boolean}- Remove consecutive duplicate steps
 *   includeTestData{boolean}- Append the Test Data table
 * @returns {string} Plain-text test case document
 */
function generateEnglishTestCase(steps, opts = {}) {
  const {
    featureName   = 'My Feature',
    scenarioName  = 'My Test Case',
    priority      = 'Medium',
    testType      = 'Functional',
    objective     = '',
    expectedResult= '',
    dedupe        = true,
    includeTestData = true,
  } = opts;

  let ws = dedupe ? deduplicateSteps([...steps]) : [...steps];

  const SEP  = '━'.repeat(52);
  const THIN = '─'.repeat(52);

  const lines = [];

  // ── Header block ───────────────────────────────────────
  lines.push(SEP);
  lines.push(`TEST CASE : ${scenarioName}`);
  lines.push(`Module    : ${featureName}`);
  lines.push(`Priority  : ${priority}`);
  lines.push(`Test Type : ${testType}`);
  const firstNav = ws.find(s => s.type === 'navigate');
  if (firstNav) {
    lines.push(`URL       : ${firstNav.url}`);
  }
  lines.push(SEP);
  lines.push('');

  // ── Objective ──────────────────────────────────────────
  const autoObjective = objective.trim() || buildObjective(scenarioName, featureName, ws);
  lines.push('OBJECTIVE');
  lines.push(`  ${autoObjective}`);
  lines.push('');

  // ── Pre-conditions ─────────────────────────────────────
  const precons = buildPreConditions(ws, featureName);
  lines.push('PRE-CONDITIONS');
  precons.forEach(p => lines.push(`  • ${p}`));
  lines.push('');

  // ── Steps ──────────────────────────────────────────────
  lines.push('STEPS TO EXECUTE');
  lines.push('');

  const executableSteps = ws.filter(s => s.type !== 'navigate');
  if (executableSteps.length === 0 && ws.length > 0) {
    lines.push('  Step 1   Navigate to the application');
  } else {
    let num = 1;
    ws.forEach(step => {
      if (step.type === 'navigate') return; // already in pre-conditions
      const desc = stepToEnglish(step, num);
      if (desc) {
        const padded = String(num).padStart(2, ' ');
        lines.push(`  Step ${padded}   ${desc}`);
        num++;
      }
    });
  }
  lines.push('');

  // ── Expected Result ────────────────────────────────────
  const autoExpected = expectedResult.trim() || buildExpectedResult(scenarioName, ws);
  lines.push('EXPECTED RESULT');
  lines.push(`  ${autoExpected}`);
  lines.push('');

  // ── Test Data table ────────────────────────────────────
  if (includeTestData) {
    const testData = extractTestData(ws);
    if (testData.length > 0) {
      lines.push('TEST DATA');
      lines.push('');
      // Calculate column widths
      const labelW = Math.max(8, ...testData.map(r => r.field.length));
      const valueW = Math.max(10, ...testData.map(r => r.value.length));
      const hdr = `  ${'Field'.padEnd(labelW)}   ${'Value'}`;
      lines.push(hdr);
      lines.push(`  ${'─'.repeat(labelW)}   ${'─'.repeat(Math.min(valueW, 38))}`);
      testData.forEach(row => {
        lines.push(`  ${row.field.padEnd(labelW)}   ${row.value}`);
      });
      lines.push('');
    }
  }

  // ── Assertions / Verification points ──────────────────
  const assertions = ws.filter(s => s.type === 'assert');
  if (assertions.length > 0) {
    lines.push('VERIFICATION POINTS');
    assertions.forEach((a, i) => {
      lines.push(`  ${i + 1}. Verify that "${a.value}" is visible on the page`);
    });
    lines.push('');
  }

  // ── Notes ──────────────────────────────────────────────
  lines.push('NOTES');
  lines.push(`  Generated by Gherkin Recorder  ·  ${new Date().toDateString()}`);
  lines.push(`  Total interactions recorded: ${ws.length}`);
  lines.push('');
  lines.push(THIN);

  return lines.join('\n');
}

// ── Step → Plain English description ──────────────────────────
function stepToEnglish(step, num) {
  const lbl = (step.label || '').replace(/^["']|["']$/g, '').trim();
  const val = (step.value  || '').replace(/^["']|["']$/g, '').trim();

  switch (step.type) {
    case 'click': {
      const typeLabel = {
        button:   'Click the',
        link:     'Click the',
        tab:      'Click on the',
        menuitem: 'Select',
        radio:    'Select the',
        checkbox: 'Click the',
        clickable:'Click on',
      }[step.elementType] || 'Click on';
      const suffix = {
        button: 'button', link: 'link', tab: 'tab',
        menuitem: 'menu item', radio: 'radio option',
        checkbox: 'checkbox',
      }[step.elementType] || '';
      return `${typeLabel} "${lbl}"${suffix ? ' ' + suffix : ''}`;
    }
    case 'input': {
      if (step.inputType === 'password') return `Enter a valid password in the "${lbl}" field`;
      if (step.inputType === 'email')    return `Enter "${val}" in the "${lbl}" email field`;
      if (step.inputType === 'search')   return `Type "${val}" in the "${lbl}" search field`;
      if (step.inputType === 'date')     return `Set the "${lbl}" date field to "${val}"`;
      if (step.inputType === 'number')   return `Enter "${val}" in the "${lbl}" field`;
      if (val.length > 60)               return `Fill in the "${lbl}" text area with the required content`;
      return `Type "${val}" in the "${lbl}" field`;
    }
    case 'select':
      return `Select "${val}" from the "${lbl}" dropdown list`;
    case 'checkbox':
      return `${step.checked ? 'Check' : 'Uncheck'} the "${lbl}" checkbox`;
    case 'radio':
      return `Select the "${lbl}" radio option`;
    case 'submit':
      return step.label && step.label !== 'form'
        ? `Submit the "${lbl}" form`
        : 'Submit the form by clicking the submit button';
    case 'file':
      return `Upload the file "${val}" using the "${lbl}" file upload control`;
    case 'hotkey':
      return `Press the keyboard shortcut ${step.label}`;
    case 'scroll':
      return `Scroll ${step.direction || 'down'} the page${step.scrollPercent != null ? ` until ${step.scrollPercent}% is visible` : ''}`;
    case 'dragdrop':
      return `Drag "${lbl}" and drop it onto "${val}"`;
    case 'paste':
      return `Paste the copied content into the "${lbl}" field`;
    case 'assert':
      return null; // handled separately in verification points
    default:
      return null;
  }
}

// ── Auto-generate Objective from scenario name ─────────────────
function buildObjective(scenario, feature, steps) {
  // Try to build a human-readable objective from the scenario name
  const lower = scenario.toLowerCase();

  const patterns = [
    [['login', 'sign in', 'signin'],   `Verify that a registered user can successfully log in to the ${feature} and access the system.`],
    [['logout', 'sign out'],           `Verify that a logged-in user can securely log out of the ${feature}.`],
    [['register', 'signup', 'sign up'],`Verify that a new user can successfully create an account in the ${feature}.`],
    [['search'],                        `Verify that the search functionality in ${feature} returns accurate and relevant results.`],
    [['add', 'create'],                 `Verify that a user can successfully add or create a new record in the ${feature}.`],
    [['edit', 'update', 'modify'],      `Verify that a user can successfully update an existing record in the ${feature}.`],
    [['delete', 'remove'],              `Verify that a user can successfully remove a record from the ${feature}.`],
    [['checkout', 'payment', 'order'],  `Verify that a user can successfully complete the checkout process in the ${feature}.`],
    [['upload'],                        `Verify that a user can successfully upload a file through the ${feature}.`],
    [['download'],                      `Verify that a user can successfully download a file from the ${feature}.`],
    [['filter', 'sort'],                `Verify that the filter and sort functionality in the ${feature} works as expected.`],
    [['submit', 'form'],                `Verify that form submission in the ${feature} works correctly and data is saved.`],
  ];

  for (const [keywords, objective] of patterns) {
    if (keywords.some(k => lower.includes(k))) return objective;
  }

  return `Verify that the "${scenario}" functionality works correctly in the ${feature}.`;
}

// ── Auto-generate Pre-Conditions ──────────────────────────────
function buildPreConditions(steps, featureName) {
  const conditions = [];
  const lower = featureName.toLowerCase();

  // URL-based condition
  const nav = steps.find(s => s.type === 'navigate');
  if (nav) conditions.push(`The application is accessible at ${nav.url}`);

  // Input-based conditions
  const hasPassword = steps.some(s => s.type === 'input' && s.inputType === 'password');
  const hasEmail    = steps.some(s => s.type === 'input' && s.inputType === 'email');
  const hasLogin    = lower.includes('login') || lower.includes('auth') || lower.includes('account');

  if (hasPassword || hasLogin) conditions.push('The user must have a registered account with valid credentials');
  if (hasEmail && !hasPassword) conditions.push('A valid email address is available for testing');

  const hasFile = steps.some(s => s.type === 'file');
  if (hasFile) conditions.push('The test file(s) required for upload are available and accessible');

  const hasCheckout = steps.some(s => ['checkout','payment','cart'].some(k => (s.label||'').toLowerCase().includes(k)));
  if (hasCheckout) conditions.push('Items are already added to the shopping cart');

  if (conditions.length === 0) {
    conditions.push(`The ${featureName} module is deployed and accessible`);
    conditions.push('The user has the required permissions to perform these actions');
  }

  return conditions;
}

// ── Auto-generate Expected Result ─────────────────────────────
function buildExpectedResult(scenario, steps) {
  const lower = scenario.toLowerCase();
  const lastAssert = [...steps].reverse().find(s => s.type === 'assert');
  const lastNav    = [...steps].reverse().find(s => s.type === 'navigate');

  // If there's an explicit assertion use it
  if (lastAssert) {
    return `The page displays "${lastAssert.value}" confirming the action completed successfully.`;
  }

  const patterns = [
    [['login','sign in'],  'The user is successfully authenticated and redirected to the dashboard page.'],
    [['logout'],           'The user is logged out and redirected to the login page.'],
    [['register','sign up'],'The account is created successfully and the user receives a confirmation.'],
    [['search'],           'Relevant search results are displayed matching the entered query.'],
    [['add','create'],     'The new record is created and appears in the list with correct data.'],
    [['edit','update'],    'The record is updated successfully and the changes are reflected in the UI.'],
    [['delete','remove'],  'The record is removed from the system and no longer appears in the list.'],
    [['checkout'],         'The order is placed successfully and a confirmation number is displayed.'],
    [['submit'],           'The form is submitted and a success confirmation message is displayed.'],
    [['upload'],           'The file is uploaded successfully and appears in the system.'],
  ];

  for (const [keywords, result] of patterns) {
    if (keywords.some(k => lower.includes(k))) return result;
  }

  return 'The action completes without errors and the expected state is reflected in the UI.';
}

// ── Extract Test Data table rows ──────────────────────────────
function extractTestData(steps) {
  const rows = [];
  const seen = new Set();

  steps.forEach(step => {
    if (!step.value || step.value === '••••••') return;
    if (step.type === 'input' && step.label) {
      const key = step.label.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        rows.push({
          field: step.label,
          value: step.inputType === 'password' ? '[secured — not shown]' : step.value
        });
      }
    }
    if (step.type === 'select' && step.label) {
      const key = step.label.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        rows.push({ field: step.label, value: step.value });
      }
    }
    if (step.type === 'file' && step.value) {
      rows.push({ field: 'Upload file', value: step.value });
    }
  });

  return rows;
}

// ── English syntax highlight (for popup pre element) ──────────
function syntaxHighlightEnglish(raw) {
  // Escape HTML first, then apply colour spans
  const escaped = raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  return escaped
    // ━━━ separator lines
    .replace(/(━+|─+)/g, '<span class="eng-sep">$1</span>')
    // Section headings (ALL CAPS standalone lines)
    .replace(/^([A-Z][A-Z\s]{3,})$/gm, '<span class="eng-section">$1</span>')
    // "KEY   : value" header meta lines
    .replace(/^(TEST CASE|Module|Priority|Test Type|URL)\s*(:)\s*(.*)$/gm,
      '<span class="eng-label">$1</span><span class="eng-sep">$2</span> <span class="eng-meta-val">$3</span>')
    // Step lines → Step NN   description
    .replace(/^(  Step\s+\d+)\s{3}(.*)$/gm,
      '<span class="eng-step-num">$1</span>   $2')
    // Bullet points
    .replace(/^(  •)/gm, '<span class="eng-bullet">$1</span>')
    // Quoted values inside steps
    .replace(/&quot;([^&]*)&quot;/g, '&quot;<span class="eng-value">$1</span>&quot;')
    // Generated by / Notes lines
    .replace(/^(  Generated by.*|  Total interactions.*)$/gm, '<span class="eng-note">$1</span>');
}