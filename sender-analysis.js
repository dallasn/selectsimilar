// Sender Analysis Popup Script

let senderData = null;
let currentFolder = null;
let selectedSender = null;

// Load the sender data
async function loadData() {
  try {
    const result = await browser.storage.local.get('senderAnalysis');
    
    if (!result.senderAnalysis) {
      document.getElementById('senderList').innerHTML = 
        '<div class="empty">No sender data available</div>';
      return;
    }
    
    senderData = result.senderAnalysis.senders;
    currentFolder = result.senderAnalysis.folder;
    const totalMessages = result.senderAnalysis.totalMessages;
    
    // Update stats
    document.getElementById('stats').textContent = 
      `Folder: ${currentFolder.path} | ${totalMessages} messages | ${senderData.length} unique senders`;
    
    // Render the list
    renderSenderList(senderData);
    
  } catch (error) {
    console.error('Error loading data:', error);
    document.getElementById('senderList').innerHTML = 
      '<div class="empty">Error loading sender data</div>';
  }
}

// Render the sender list
function renderSenderList(senders) {
  const listEl = document.getElementById('senderList');
  listEl.innerHTML = '';
  
  if (senders.length === 0) {
    listEl.innerHTML = '<div class="empty">No senders found</div>';
    return;
  }
  
  senders.forEach(sender => {
    const item = document.createElement('div');
    item.className = 'sender-item';
    item.dataset.email = sender.email;
    item.dataset.author = sender.author;
    
    item.innerHTML = `
      <div class="sender-info">
        <div class="sender-name">${escapeHtml(sender.name)}</div>
        <div class="sender-email">${escapeHtml(sender.email)}</div>
      </div>
      <div class="sender-count">${sender.count}</div>
    `;
    
    // Click to select
    item.addEventListener('click', (e) => {
      document.querySelectorAll('.sender-item').forEach(el => el.classList.remove('selected'));
      item.classList.add('selected');
      selectedSender = sender;
      updateToolbarButtons();
    });
    
    // Double-click to select all messages from sender
    item.addEventListener('dblclick', async (e) => {
      selectedSender = sender;
      await selectAllFromSender();
    });
    
    // Right-click for context menu
    item.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      selectedSender = sender;
      showContextMenu(e.clientX, e.clientY);
    });
    
    listEl.appendChild(item);
  });
}

// Show context menu
function showContextMenu(x, y) {
  const menu = document.getElementById('contextMenu');
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
  menu.classList.add('show');
}

// Hide context menu
function hideContextMenu() {
  document.getElementById('contextMenu').classList.remove('show');
}

// Search functionality
document.getElementById('searchBox').addEventListener('input', (e) => {
  const searchTerm = e.target.value.toLowerCase();
  
  if (!searchTerm) {
    renderSenderList(senderData);
    return;
  }
  
  const filtered = senderData.filter(sender => 
    sender.name.toLowerCase().includes(searchTerm) ||
    sender.email.toLowerCase().includes(searchTerm)
  );
  
  renderSenderList(filtered);
});

// Helper function to remove sender from list
function removeSenderFromList() {
  if (!selectedSender) return;
  
  // Find by email since object references might differ
  const index = senderData.findIndex(s => s.email === selectedSender.email);
  if (index > -1) {
    senderData.splice(index, 1);
    
    // Re-render the entire list with updated data
    const searchBox = document.getElementById('searchBox');
    if (searchBox.value) {
      // If there's a search term, reapply it
      const searchTerm = searchBox.value.toLowerCase();
      const filtered = senderData.filter(sender => 
        sender.name.toLowerCase().includes(searchTerm) ||
        sender.email.toLowerCase().includes(searchTerm)
      );
      renderSenderList(filtered);
    } else {
      renderSenderList(senderData);
    }
  }
  
  // Update stats
  const totalMessages = senderData.reduce((sum, s) => sum + s.count, 0);
  document.getElementById('stats').textContent = 
    `Folder: ${currentFolder.path} | ${totalMessages} messages | ${senderData.length} unique senders`;
}

// Function to select all messages from sender and close dialog (FAST)
async function selectAllFromSender() {
  if (!selectedSender) return;
  
  const statusBar = document.getElementById('statusBar');
  statusBar.textContent = `Selecting ${selectedSender.count} messages from ${selectedSender.name}...`;
  
  try {
    // Use cached message IDs for instant selection
    const response = await browser.runtime.sendMessage({
      action: 'selectAllFromSender',
      senderEmail: selectedSender.email,
      messageIds: selectedSender.messageIds || [], // Fast path with cached IDs
      folderInfo: currentFolder
    });
    
    if (response && response.success) {
      // Close the popup window
      window.close();
    } else {
      statusBar.textContent = `✗ Error: ${response?.error || 'Unknown error'}`;
    }
    
  } catch (error) {
    console.error('Error selecting messages:', error);
    statusBar.textContent = `✗ Error: ${error.message}`;
  }
}

// Refresh button handler
document.getElementById('refreshBtn').addEventListener('click', async () => {
  const statusBar = document.getElementById('statusBar');
  statusBar.textContent = 'Refreshing...';
  document.getElementById('senderList').innerHTML = '<div class="loading">Refreshing sender data...</div>';
  
  // Re-analyze the folder
  try {
    const response = await browser.runtime.sendMessage({
      action: 'refreshSenderAnalysis',
      folderInfo: currentFolder
    });
    
    if (response.success) {
      // Reload the data
      await loadData();
      statusBar.textContent = 'Refreshed!';
      setTimeout(() => {
        statusBar.textContent = 'Click to select | Right-click or use toolbar to move/delete | Double-click to select all from sender';
      }, 2000);
    } else {
      statusBar.textContent = `✗ Error refreshing: ${response.error}`;
    }
  } catch (error) {
    console.error('Error refreshing:', error);
    statusBar.textContent = `✗ Error: ${error.message}`;
  }
});

// Context menu action: Move to Folder
document.getElementById('moveToFolder').addEventListener('click', async () => {
  hideContextMenu();
  
  if (!selectedSender) return;
  
  const statusBar = document.getElementById('statusBar');
  statusBar.textContent = `Moving ${selectedSender.count} messages from ${selectedSender.name}...`;
  
  try {
    const response = await browser.runtime.sendMessage({
      action: 'moveAllFromSender',
      senderEmail: selectedSender.email,
      senderAuthor: selectedSender.author,
      folderInfo: currentFolder
    });
    
    if (response.success) {
      statusBar.textContent = `✓ Moved ${response.moved} messages to folder "${response.folderName}"`;
      removeSenderFromList();
    } else {
      statusBar.textContent = `✗ Error: ${response.error}`;
    }
    
  } catch (error) {
    console.error('Error moving messages:', error);
    statusBar.textContent = `✗ Error: ${error.message}`;
  }
});

// Context menu action: Move to Trash
document.getElementById('moveToTrash').addEventListener('click', async () => {
  hideContextMenu();
  
  if (!selectedSender) return;
  
  const statusBar = document.getElementById('statusBar');
  statusBar.textContent = `Moving ${selectedSender.count} messages from ${selectedSender.name} to trash...`;
  
  try {
    const response = await browser.runtime.sendMessage({
      action: 'moveAllToTrash',
      senderEmail: selectedSender.email,
      folderInfo: currentFolder
    });
    
    if (response.success) {
      statusBar.textContent = `✓ Moved ${response.moved} messages from ${selectedSender.name} to trash`;
      removeSenderFromList();
    } else {
      statusBar.textContent = `✗ Error: ${response.error}`;
    }
    
  } catch (error) {
    console.error('Error moving to trash:', error);
    statusBar.textContent = `✗ Error: ${error.message}`;
  }
});

// Hide context menu when clicking elsewhere
document.addEventListener('click', hideContextMenu);

// Update toolbar button states
function updateToolbarButtons() {
  const moveToFolderBtn = document.getElementById('toolbarMoveToFolder');
  const moveToTrashBtn = document.getElementById('toolbarMoveToTrash');
  
  if (selectedSender) {
    moveToFolderBtn.disabled = false;
    moveToTrashBtn.disabled = false;
  } else {
    moveToFolderBtn.disabled = true;
    moveToTrashBtn.disabled = true;
  }
}

// Toolbar button: Move to Folder
document.getElementById('toolbarMoveToFolder').addEventListener('click', async () => {
  if (!selectedSender) return;
  
  const statusBar = document.getElementById('statusBar');
  statusBar.textContent = `Moving ${selectedSender.count} messages from ${selectedSender.name}...`;
  
  try {
    const response = await browser.runtime.sendMessage({
      action: 'moveAllFromSender',
      senderEmail: selectedSender.email,
      senderAuthor: selectedSender.author,
      folderInfo: currentFolder
    });
    
    if (response.success) {
      statusBar.textContent = `✓ Moved ${response.moved} messages to folder "${response.folderName}"`;
      removeSenderFromList();
      selectedSender = null;
      updateToolbarButtons();
    } else {
      statusBar.textContent = `✗ Error: ${response.error}`;
    }
    
  } catch (error) {
    console.error('Error moving messages:', error);
    statusBar.textContent = `✗ Error: ${error.message}`;
  }
});

// Toolbar button: Move to Trash
document.getElementById('toolbarMoveToTrash').addEventListener('click', async () => {
  if (!selectedSender) return;
  
  const statusBar = document.getElementById('statusBar');
  statusBar.textContent = `Moving ${selectedSender.count} messages from ${selectedSender.name} to trash...`;
  
  try {
    const response = await browser.runtime.sendMessage({
      action: 'moveAllToTrash',
      senderEmail: selectedSender.email,
      folderInfo: currentFolder
    });
    
    if (response.success) {
      statusBar.textContent = `✓ Moved ${response.moved} messages from ${selectedSender.name} to trash`;
      removeSenderFromList();
      selectedSender = null;
      updateToolbarButtons();
    } else {
      statusBar.textContent = `✗ Error: ${response.error}`;
    }
    
  } catch (error) {
    console.error('Error moving to trash:', error);
    statusBar.textContent = `✗ Error: ${error.message}`;
  }
});

// Utility function to escape HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Initialize
loadData();

