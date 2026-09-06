// Register Analysor tab in Chrome DevTools
chrome.devtools.panels.create(
  'Analysor',
  '../icons/icon-16.png',
  'devtools/panel.html',
  (_panel) => {
    // Panel created
  },
)
