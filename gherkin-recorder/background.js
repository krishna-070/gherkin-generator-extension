// Service Worker -
// Manages recording state, navigation tracking, message routing

'use strict';

// Global State 
let state = {
  isRecording: false,
  isPaused: false,
  tabId: null,
  startTime: null,
  steps: []
};

// ----- Tab Navigation Tracking -----
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!state.isRecording || state.isPaused) return;
  if (tabId !== state.tabId) return;

  // Capture actual page navigation (not resource loads)
  if (changeInfo.status === 'loading' && changeInfo.url) {
    // Skip chrome:// and extension pages
    if (changeInfo.url.startsWith('chrome') || changeInfo.url.startsWith('extension')) return;

    // Avoid duplicate consecutive navigate steps to the same URL
    const lastStep = state.steps[state.steps.length - 1];
    if (lastStep && lastStep.type === 'navigate' && lastStep.url === changeInfo.url) return;

    addStep({
      type: 'navigate',
      url: changeInfo.url,
      timestamp: Date.now()
    });
  }
});

// When user switches tabs mid-recording, update tracked tab
chrome.tabs.onActivated.addListener((activeInfo) => {
  if (state.isRecording) {
    state.tabId = activeInfo.tabId;
  }
});

// ----- Message Handler -----
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handlers = {
    // Popup requests full state dump
    GET_STATE: () => {
      sendResponse({ ...state });
    },

    // Content script asks if currently recording
    GET_RECORDING_STATE: () => {
      sendResponse({ isRecording: state.isRecording && !state.isPaused });
    },

    // Start fresh recording session
    START_RECORDING: () => {
      state.steps = [];
      state.isRecording = true;
      state.isPaused = false;
      state.startTime = Date.now();

      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          state.tabId = tabs[0].id;

          // Inject content script if not already present
          chrome.scripting.executeScript({
            target: { tabId: tabs[0].id },
            files: ['content.js']
          }).catch(() => {}); // Already injected = fine

          // Record starting URL
          if (tabs[0].url && !tabs[0].url.startsWith('chrome')) {
            addStep({
              type: 'navigate',
              url: tabs[0].url,
              timestamp: Date.now()
            });
          }

          // Tell content script to start recording
          chrome.tabs.sendMessage(tabs[0].id, {
            type: 'SET_RECORDING_STATE',
            isRecording: true
          }).catch(() => {});
        }
      });

      sendResponse({ success: true });
    },

    // Stop recording
    STOP_RECORDING: () => {
      state.isRecording = false;
      state.isPaused = false;

      if (state.tabId) {
        chrome.tabs.sendMessage(state.tabId, {
          type: 'SET_RECORDING_STATE',
          isRecording: false
        }).catch(() => {});
      }

      sendResponse({ success: true, steps: state.steps });
    },

    // Toggle pause
    PAUSE_RECORDING: () => {
      state.isPaused = !state.isPaused;

      if (state.tabId) {
        chrome.tabs.sendMessage(state.tabId, {
          type: 'SET_RECORDING_STATE',
          isRecording: state.isRecording && !state.isPaused
        }).catch(() => {});
      }

      sendResponse({ isPaused: state.isPaused });
    },

    // Clear all steps
    CLEAR_STEPS: () => {
      state.steps = [];
      state.startTime = state.isRecording ? Date.now() : null;
      broadcastUpdate();
      sendResponse({ success: true });
    },

    // New action from content script
    RECORD_ACTION: () => {
      if (state.isRecording && !state.isPaused) {
        addStep(message.action);
        sendResponse({ success: true });
      } else {
        sendResponse({ ignored: true });
      }
    },

    // Delete a specific step by index
    DELETE_STEP: () => {
      if (message.index >= 0 && message.index < state.steps.length) {
        state.steps.splice(message.index, 1);
        broadcastUpdate();
        sendResponse({ success: true, steps: state.steps });
      } else {
        sendResponse({ success: false });
      }
    },

    // Edit a step's label/value
    UPDATE_STEP: () => {
      if (state.steps[message.index]) {
        state.steps[message.index] = {
          ...state.steps[message.index],
          ...message.updates
        };
        broadcastUpdate();
        sendResponse({ success: true, steps: state.steps });
      } else {
        sendResponse({ success: false });
      }
    },

    // Save a scenario to chrome.storage
    SAVE_SCENARIO: () => {
      const { scenario } = message;
      chrome.storage.local.get(['scenarios'], (result) => {
        const scenarios = result.scenarios || [];
        scenarios.push({ ...scenario, id: Date.now() });
        chrome.storage.local.set({ scenarios }, () => {
          sendResponse({ success: true, scenarios });
        });
      });
    },

    // Load all saved scenarios
    GET_SCENARIOS: () => {
      chrome.storage.local.get(['scenarios'], (result) => {
        sendResponse({ scenarios: result.scenarios || [] });
      });
    },

    // Delete a saved scenario
    DELETE_SCENARIO: () => {
      chrome.storage.local.get(['scenarios'], (result) => {
        const scenarios = (result.scenarios || []).filter(s => s.id !== message.id);
        chrome.storage.local.set({ scenarios }, () => {
          sendResponse({ success: true, scenarios });
        });
      });
    }
  };

  if (handlers[message.type]) {
    handlers[message.type]();
  } else {
    sendResponse({ error: 'Unknown message type: ' + message.type });
  }

  return true; // Keep channel open for async responses
});

// ----- Helpers -----
function addStep(step) {
  state.steps.push(step);
  broadcastUpdate();
}

function broadcastUpdate() {
  // Notify popup (if open) of state changes
  chrome.runtime.sendMessage({
    type: 'STATE_UPDATE',
    steps: state.steps,
    isRecording: state.isRecording,
    isPaused: state.isPaused,
    startTime: state.startTime
  }).catch(() => {}); // Popup might be closed — that's fine
}
