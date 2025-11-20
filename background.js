// Background script for Select Similar Messages extension

// Default settings
const DEFAULT_SETTINGS = {
  matchBy: 'sender', // 'sender', 'subject', 'both'
  ignoreReplyPrefix: true,
  includeSubfolders: false
};

let settings = { ...DEFAULT_SETTINGS };

// Load settings on startup
browser.storage.local.get('settings').then(result => {
  if (result.settings) {
    settings = { ...DEFAULT_SETTINGS, ...result.settings };
  }
});

// Listen for settings changes
browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) {
    settings = { ...DEFAULT_SETTINGS, ...changes.settings.newValue };
  }
});

// Create context menu
browser.menus.create({
  id: "select-similar",
  title: "Select Similar Messages",
  contexts: ["message_list"]
});

// Create sub-menu items
browser.menus.create({
  id: "select-similar-sender",
  title: "By Same Sender",
  contexts: ["message_list"],
  parentId: "select-similar"
});

browser.menus.create({
  id: "select-similar-subject",
  title: "By Same Subject",
  contexts: ["message_list"],
  parentId: "select-similar"
});

browser.menus.create({
  id: "select-similar-both",
  title: "By Sender AND Subject",
  contexts: ["message_list"],
  parentId: "select-similar"
});

browser.menus.create({
  id: "select-similar-separator",
  type: "separator",
  contexts: ["message_list"],
  parentId: "select-similar"
});

browser.menus.create({
  id: "select-similar-default",
  title: "Using Default Settings",
  contexts: ["message_list"],
  parentId: "select-similar"
});

browser.menus.create({
  id: "select-similar-separator2",
  type: "separator",
  contexts: ["message_list"],
  parentId: "select-similar"
});

browser.menus.create({
  id: "move-sender-to-folder",
  title: "Move All from Sender to Folder",
  contexts: ["message_list"],
  parentId: "select-similar"
});

browser.menus.create({
  id: "auto-organize-to-existing",
  title: "Auto-Organize to Existing Folders",
  contexts: ["message_list"],
  parentId: "select-similar"
});

browser.menus.create({
  id: "analyze-senders",
  title: "Analyze Senders in Folder...",
  contexts: ["message_list"],
  parentId: "select-similar"
});

browser.menus.create({
  id: "move-spam-to-junk",
  title: "Move All [SPAM] to Junk",
  contexts: ["message_list"],
  parentId: "select-similar"
});

// Handle context menu clicks
browser.menus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId.startsWith("select-similar")) {
    let matchBy = settings.matchBy;
    
    // Override with specific menu choice
    if (info.menuItemId === "select-similar-sender") {
      matchBy = 'sender';
    } else if (info.menuItemId === "select-similar-subject") {
      matchBy = 'subject';
    } else if (info.menuItemId === "select-similar-both") {
      matchBy = 'both';
    }
    
    await selectSimilarMessages(info.selectedMessages, matchBy);
  } else if (info.menuItemId === "move-sender-to-folder") {
    await moveAllFromSenderToFolder(info.selectedMessages);
  } else if (info.menuItemId === "auto-organize-to-existing") {
    await autoOrganizeToExistingFolders(info.selectedMessages);
  } else if (info.menuItemId === "analyze-senders") {
    await analyzeSenders(info.selectedMessages);
  } else if (info.menuItemId === "move-spam-to-junk") {
    await moveSpamToJunk(info.selectedMessages);
  }
});

/**
 * Normalize subject by removing reply/forward prefixes
 */
function normalizeSubject(subject) {
  if (!subject) return '';
  
  // Remove Re:, RE:, Fwd:, FW:, etc.
  let normalized = subject.replace(/^(Re|RE|Fwd|FW|Fw):\s*/gi, '');
  
  // Keep removing prefixes in case of multiple Re: Re: Re:
  while (normalized !== subject) {
    subject = normalized;
    normalized = subject.replace(/^(Re|RE|Fwd|FW|Fw):\s*/gi, '');
  }
  
  return normalized.trim().toLowerCase();
}

/**
 * Normalize email address for comparison
 */
function normalizeEmail(email) {
  if (!email) return '';
  
  // Extract email from "Name <email@domain.com>" format
  const match = email.match(/<(.+?)>/);
  if (match) {
    return match[1].toLowerCase().trim();
  }
  
  return email.toLowerCase().trim();
}

/**
 * Check if two messages match based on criteria
 */
function messagesMatch(msg1, msg2, matchBy, ignoreReplyPrefix) {
  if (msg1.id === msg2.id) return false; // Don't match the same message
  
  let senderMatch = false;
  let subjectMatch = false;
  
  // Check sender
  if (matchBy === 'sender' || matchBy === 'both') {
    const sender1 = normalizeEmail(msg1.author);
    const sender2 = normalizeEmail(msg2.author);
    senderMatch = sender1 === sender2 && sender1 !== '';
  }
  
  // Check subject
  if (matchBy === 'subject' || matchBy === 'both') {
    let subject1 = msg1.subject || '';
    let subject2 = msg2.subject || '';
    
    if (ignoreReplyPrefix) {
      subject1 = normalizeSubject(subject1);
      subject2 = normalizeSubject(subject2);
    } else {
      subject1 = subject1.toLowerCase().trim();
      subject2 = subject2.toLowerCase().trim();
    }
    
    subjectMatch = subject1 === subject2 && subject1 !== '';
  }
  
  // Return based on match type
  if (matchBy === 'sender') return senderMatch;
  if (matchBy === 'subject') return subjectMatch;
  if (matchBy === 'both') return senderMatch && subjectMatch;
  
  return false;
}

/**
 * Main function to select similar messages
 */
async function selectSimilarMessages(selectedMessages, matchBy) {
  try {
    if (!selectedMessages || selectedMessages.messages.length === 0) {
      console.log("No messages selected");
      return;
    }
    
    // Get the full details of selected messages
    const selectedMsgDetails = [];
    for (const msg of selectedMessages.messages) {
      const fullMsg = await browser.messages.get(msg.id);
      selectedMsgDetails.push(fullMsg);
    }
    
    // Get the folder of the first selected message
    const firstMsg = selectedMsgDetails[0];
    const folder = firstMsg.folder;
    
    if (!folder) {
      console.log("Could not determine folder");
      return;
    }
    
    // Get all messages in the folder
    let page = await browser.messages.list(folder.id);
    let allMessages = page.messages;
    
    // Continue paging if there are more messages
    while (page.id) {
      page = await browser.messages.continueList(page.id);
      allMessages = allMessages.concat(page.messages);
    }
    
    console.log(`Checking ${allMessages.length} messages in folder`);
    
    // Find matching messages
    const matchingIds = [];
    
    for (const msg of allMessages) {
      // Check if this message matches any of the selected messages
      for (const selectedMsg of selectedMsgDetails) {
        if (messagesMatch(msg, selectedMsg, matchBy, settings.ignoreReplyPrefix)) {
          matchingIds.push(msg.id);
          break; // Don't add the same message multiple times
        }
      }
    }
    
    console.log(`Found ${matchingIds.length} matching messages`);
    
    // Select the matching messages
    if (matchingIds.length > 0) {
      // Get the current mail tab
      const mailTabs = await browser.mailTabs.query({ active: true, currentWindow: true });
      if (mailTabs.length === 0) {
        console.error("No active mail tab found");
        return;
      }
      const currentTab = mailTabs[0];
      
      // We need to include the originally selected messages too
      const allSelectedIds = selectedMsgDetails.map(m => m.id).concat(matchingIds);
      const uniqueIds = [...new Set(allSelectedIds)];
      
      await browser.mailTabs.setSelectedMessages(currentTab.id, uniqueIds);
      
      // Show notification
      browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Select Similar Messages",
        message: `Selected ${uniqueIds.length} similar messages (including ${selectedMsgDetails.length} original)`
      });
    } else {
      browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Select Similar Messages",
        message: "No similar messages found"
      });
    }
    
  } catch (error) {
    console.error("Error selecting similar messages:", error);
    browser.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-48.png",
      title: "Select Similar Messages",
      message: `Error: ${error.message}`
    });
  }
}

/**
 * Extract sender name from email address
 */
function getSenderName(author) {
  if (!author) return 'Unknown Sender';
  
  // Check if it's in "Name <email@domain.com>" format
  const nameMatch = author.match(/^(.+?)\s*<.+?>$/);
  if (nameMatch) {
    return nameMatch[1].trim();
  }
  
  // If just an email address, extract the part before @
  const emailMatch = author.match(/^([^@]+)@/);
  if (emailMatch) {
    return emailMatch[1].replace(/[._-]/g, ' ').trim();
  }
  
  return author.trim();
}

/**
 * Sanitize folder name (remove invalid characters)
 */
function sanitizeFolderName(name) {
  // Remove or replace characters that might be invalid in folder names
  let sanitized = name
    .replace(/[<>:"/\\|?*]/g, '') // Remove invalid chars
    .replace(/\./g, '_')           // Replace dots with underscores
    .replace(/\s+/g, ' ')          // Normalize spaces
    .trim();
  
  // Limit length to reasonable size
  if (sanitized.length > 50) {
    sanitized = sanitized.substring(0, 50).trim();
  }
  
  return sanitized || 'Messages';
}

/**
 * Find or create a subfolder with the given name
 */
async function findOrCreateFolder(parentFolder, folderName) {
  try {
    // Get all subfolders of the parent by getting the account and traversing folders
    const accounts = await browser.accounts.list();
    
    // Find the account that contains this folder
    let targetAccount = null;
    let targetParentFolder = null;
    
    for (const account of accounts) {
      const found = await findFolderInAccount(account.folders, parentFolder.id);
      if (found) {
        targetAccount = account;
        targetParentFolder = found;
        break;
      }
    }
    
    if (!targetParentFolder) {
      console.error("Could not find parent folder in account structure");
      return null;
    }
    
    // Check if subfolder already exists (case-insensitive)
    if (targetParentFolder.subFolders) {
      for (const subfolder of targetParentFolder.subFolders) {
        if (subfolder.name.toLowerCase() === folderName.toLowerCase()) {
          console.log(`Found existing folder: ${subfolder.name}`);
          return subfolder;
        }
      }
    }
    
    // Folder doesn't exist, create it using the correct API
    console.log(`Creating new folder: ${folderName}`);
    
    // Try to create the folder - use parent folder ID, not object
    try {
      const newFolder = await browser.folders.create(targetParentFolder.id, folderName);
      console.log(`Folder created successfully: ${folderName}`);
      return newFolder;
    } catch (createError) {
      console.error("browser.folders.create failed:", createError);
      // Fallback: The API might not be available, return null
      return null;
    }
    
  } catch (error) {
    console.error("Error finding/creating folder:", error);
    return null;
  }
}

/**
 * Helper function to find a folder by ID in account folder tree
 */
async function findFolderInAccount(folders, folderId) {
  if (!folders) return null;
  
  for (const folder of folders) {
    if (folder.id === folderId) {
      return folder;
    }
    if (folder.subFolders && folder.subFolders.length > 0) {
      const found = await findFolderInAccount(folder.subFolders, folderId);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Move all messages from the same sender to a folder named after them
 */
async function moveAllFromSenderToFolder(selectedMessages) {
  try {
    if (!selectedMessages || selectedMessages.messages.length === 0) {
      console.log("No messages selected");
      return;
    }
    
    // Get the full details of the first selected message
    const firstMsg = await browser.messages.get(selectedMessages.messages[0].id);
    const sender = firstMsg.author;
    const currentFolder = firstMsg.folder;
    
    if (!sender || !currentFolder) {
      browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Move to Sender Folder",
        message: "Could not determine sender or folder"
      });
      return;
    }
    
    // Extract and sanitize sender name for folder
    const senderName = getSenderName(sender);
    const folderName = sanitizeFolderName(senderName);
    
    console.log(`Processing messages from: ${sender}`);
    console.log(`Target folder name: ${folderName}`);
    
    // Find or create the folder
    const targetFolder = await findOrCreateFolder(currentFolder, folderName);
    
    if (!targetFolder) {
      // Folder creation failed - try selecting messages instead
      console.log("Folder creation not available, selecting messages instead");
      
      // Get all messages in the current folder
      let page = await browser.messages.list(currentFolder.id);
      let allMessages = page.messages;
      
      // Continue paging if there are more messages
      while (page.id) {
        page = await browser.messages.continueList(page.id);
        allMessages = allMessages.concat(page.messages);
      }
      
      // Find all messages from the same sender
      const senderEmail = normalizeEmail(sender);
      const matchingIds = [];
      
      for (const msg of allMessages) {
        const msgSender = normalizeEmail(msg.author);
        if (msgSender === senderEmail && msgSender !== '') {
          matchingIds.push(msg.id);
        }
      }
      
      if (matchingIds.length > 0) {
        // Get the current mail tab and select messages
        const mailTabs = await browser.mailTabs.query({ active: true, currentWindow: true });
        if (mailTabs.length > 0) {
          await browser.mailTabs.setSelectedMessages(mailTabs[0].id, matchingIds);
        }
        
        browser.notifications.create({
          type: "basic",
          iconUrl: "icons/icon-48.png",
          title: "Select Similar Messages",
          message: `Selected ${matchingIds.length} messages from "${senderName}". Please create folder "${folderName}" manually and move them.`
        });
      } else {
        browser.notifications.create({
          type: "basic",
          iconUrl: "icons/icon-48.png",
          title: "Select Similar Messages",
          message: "No messages found from this sender"
        });
      }
      return;
    }
    
    // Get all messages in the current folder
    let page = await browser.messages.list(currentFolder.id);
    let allMessages = page.messages;
    
    // Continue paging if there are more messages
    while (page.id) {
      page = await browser.messages.continueList(page.id);
      allMessages = allMessages.concat(page.messages);
    }
    
    console.log(`Checking ${allMessages.length} messages in folder`);
    
    // Find all messages from the same sender
    const senderEmail = normalizeEmail(sender);
    const messagesToMove = [];
    
    for (const msg of allMessages) {
      const msgSender = normalizeEmail(msg.author);
      if (msgSender === senderEmail && msgSender !== '') {
        messagesToMove.push(msg.id);
      }
    }
    
    console.log(`Found ${messagesToMove.length} messages from sender`);
    
    if (messagesToMove.length === 0) {
      browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Move to Sender Folder",
        message: "No messages found from this sender"
      });
      return;
    }
    
    // Move all messages to the target folder
    await browser.messages.move(messagesToMove, targetFolder.id);
    
    console.log(`Moved ${messagesToMove.length} messages to ${folderName}`);
    
    // Show success notification
    browser.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-48.png",
      title: "Move to Sender Folder",
      message: `Moved ${messagesToMove.length} messages from "${senderName}" to folder "${folderName}"`
    });
    
  } catch (error) {
    console.error("Error moving messages to sender folder:", error);
    browser.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-48.png",
      title: "Move to Sender Folder",
      message: `Error: ${error.message}`
    });
  }
}

/**
 * Auto-organize all messages in current folder to existing sender folders
 * Optimized for large folders (10k+ messages)
 */
async function autoOrganizeToExistingFolders(selectedMessages) {
  try {
    if (!selectedMessages || selectedMessages.messages.length === 0) {
      console.log("No messages selected");
      return;
    }
    
    // Get the folder from the first selected message
    const firstMsg = await browser.messages.get(selectedMessages.messages[0].id);
    const currentFolder = firstMsg.folder;
    
    if (!currentFolder) {
      console.log("Could not determine folder");
      return;
    }
    
    console.log(`Starting auto-organize in folder: ${currentFolder.path}`);
    
    // Step 1: Build a map of existing subfolders (cache for fast lookups)
    const accounts = await browser.accounts.list();
    let targetParentFolder = null;
    
    for (const account of accounts) {
      const found = await findFolderInAccount(account.folders, currentFolder.id);
      if (found) {
        targetParentFolder = found;
        break;
      }
    }
    
    if (!targetParentFolder) {
      console.error("Could not find folder in account structure");
      browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Auto-Organize",
        message: "Could not access folder structure"
      });
      return;
    }
    
    // Build folder map: normalized sender name -> folder
    const folderMap = new Map();
    if (targetParentFolder.subFolders) {
      for (const subfolder of targetParentFolder.subFolders) {
        const normalizedName = subfolder.name.toLowerCase().trim();
        folderMap.set(normalizedName, subfolder);
      }
    }
    
    console.log(`Found ${folderMap.size} existing subfolders`);
    
    if (folderMap.size === 0) {
      browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Auto-Organize",
        message: "No existing subfolders found to organize into"
      });
      return;
    }
    
    // Step 2: Get all messages in the folder (optimized paging)
    console.log("Loading messages...");
    let page = await browser.messages.list(currentFolder.id);
    let allMessages = page.messages;
    
    while (page.id) {
      page = await browser.messages.continueList(page.id);
      allMessages = allMessages.concat(page.messages);
    }
    
    console.log(`Loaded ${allMessages.length} messages`);
    
    // Step 3: Group messages by sender and match to existing folders
    const moveOperations = new Map(); // folder -> [message IDs]
    let matchedCount = 0;
    
    for (const msg of allMessages) {
      const senderEmail = normalizeEmail(msg.author);
      if (!senderEmail) continue;
      
      // Extract sender name and try to match to folder
      const senderName = getSenderName(msg.author);
      const normalizedSenderName = sanitizeFolderName(senderName).toLowerCase().trim();
      
      // Check if a folder exists for this sender
      if (folderMap.has(normalizedSenderName)) {
        const targetFolder = folderMap.get(normalizedSenderName);
        
        if (!moveOperations.has(targetFolder.id)) {
          moveOperations.set(targetFolder.id, {
            folder: targetFolder,
            messageIds: []
          });
        }
        
        moveOperations.get(targetFolder.id).messageIds.push(msg.id);
        matchedCount++;
      }
    }
    
    console.log(`Matched ${matchedCount} messages to ${moveOperations.size} folders`);
    
    if (matchedCount === 0) {
      browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Auto-Organize",
        message: `No messages matched to existing folders. Scanned ${allMessages.length} messages.`
      });
      return;
    }
    
    // Step 4: Perform batch moves (this is the fast part!)
    let totalMoved = 0;
    let foldersMoved = 0;
    
    for (const [folderId, operation] of moveOperations) {
      try {
        await browser.messages.move(operation.messageIds, operation.folder);
        totalMoved += operation.messageIds.length;
        foldersMoved++;
        console.log(`Moved ${operation.messageIds.length} messages to ${operation.folder.name}`);
      } catch (moveError) {
        console.error(`Error moving to ${operation.folder.name}:`, moveError);
      }
    }
    
    // Show success notification
    browser.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-48.png",
      title: "Auto-Organize Complete",
      message: `Organized ${totalMoved} messages into ${foldersMoved} folders! (${allMessages.length - totalMoved} left in folder)`
    });
    
    console.log(`Auto-organize complete: ${totalMoved} messages moved to ${foldersMoved} folders`);
    
  } catch (error) {
    console.error("Error in auto-organize:", error);
    browser.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-48.png",
      title: "Auto-Organize Error",
      message: `Error: ${error.message}`
    });
  }
}

/**
 * Analyze senders in folder and show popup with frequency list
 */
async function analyzeSenders(selectedMessages) {
  try {
    if (!selectedMessages || selectedMessages.messages.length === 0) {
      console.log("No messages selected");
      return;
    }
    
    // Get the folder from the first selected message
    const firstMsg = await browser.messages.get(selectedMessages.messages[0].id);
    const currentFolder = firstMsg.folder;
    
    if (!currentFolder) {
      console.log("Could not determine folder");
      return;
    }
    
    console.log(`Analyzing senders in folder: ${currentFolder.path}`);
    
    // Load all messages
    let page = await browser.messages.list(currentFolder.id);
    let allMessages = page.messages;
    
    while (page.id) {
      page = await browser.messages.continueList(page.id);
      allMessages = allMessages.concat(page.messages);
    }
    
    console.log(`Analyzing ${allMessages.length} messages`);
    
    // Count messages by sender and cache message IDs for fast selection
    const senderStats = new Map(); // email -> { name, email, count, messageIds }
    
    for (const msg of allMessages) {
      const email = normalizeEmail(msg.author);
      if (!email) continue;
      
      if (!senderStats.has(email)) {
        senderStats.set(email, {
          name: getSenderName(msg.author),
          email: email,
          author: msg.author, // Keep original format
          count: 0,
          messageIds: [] // Cache IDs for fast selection
        });
      }
      
      const senderData = senderStats.get(email);
      senderData.count++;
      senderData.messageIds.push(msg.id);
    }
    
    // Convert to array and sort by count (descending)
    const senderList = Array.from(senderStats.values())
      .sort((a, b) => b.count - a.count);
    
    console.log(`Found ${senderList.length} unique senders`);
    
    // Store the data globally for the popup to access
    browser.storage.local.set({
      senderAnalysis: {
        folder: currentFolder,
        senders: senderList,
        totalMessages: allMessages.length,
        timestamp: Date.now()
      }
    });
    
    // Open the popup window
    const popup = await browser.windows.create({
      url: browser.runtime.getURL("sender-analysis.html"),
      type: "popup",
      width: 700,
      height: 600
    });
    
    console.log("Opened sender analysis popup");
    
  } catch (error) {
    console.error("Error analyzing senders:", error);
    browser.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-48.png",
      title: "Sender Analysis Error",
      message: `Error: ${error.message}`
    });
  }
}

/**
 * Move all messages tagged as [SPAM] to Junk folder
 */
async function moveSpamToJunk(selectedMessages) {
  try {
    if (!selectedMessages || selectedMessages.messages.length === 0) {
      console.log("No messages selected");
      return;
    }
    
    // Get the folder from the first selected message
    const firstMsg = await browser.messages.get(selectedMessages.messages[0].id);
    const currentFolder = firstMsg.folder;
    
    if (!currentFolder) {
      console.log("Could not determine folder");
      return;
    }
    
    console.log(`Scanning for [SPAM] messages in: ${currentFolder.path}`);
    
    // Get all messages in the folder
    let page = await browser.messages.list(currentFolder.id);
    let allMessages = page.messages;
    
    while (page.id) {
      page = await browser.messages.continueList(page.id);
      allMessages = allMessages.concat(page.messages);
    }
    
    console.log(`Checking ${allMessages.length} messages`);
    
    // Find messages with [SPAM] in subject
    const spamMessages = [];
    for (const msg of allMessages) {
      if (msg.subject && msg.subject.includes('[SPAM]')) {
        spamMessages.push(msg.id);
      }
    }
    
    console.log(`Found ${spamMessages.length} spam messages`);
    
    if (spamMessages.length === 0) {
      browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Move SPAM to Junk",
        message: "No messages with [SPAM] tag found"
      });
      return;
    }
    
    // Find the Junk/Spam folder
    const accounts = await browser.accounts.list();
    let junkFolder = null;
    
    for (const account of accounts) {
      const folderInAccount = await findFolderInAccount(account.folders, currentFolder.id);
      if (folderInAccount) {
        // Search for junk folder in this account
        junkFolder = await findFolderByType(account.folders, 'junk');
        break;
      }
    }
    
    if (!junkFolder) {
      browser.notifications.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Move SPAM to Junk",
        message: "Could not find Junk folder"
      });
      return;
    }
    
    // Move spam messages to Junk
    await browser.messages.move(spamMessages, junkFolder);
    
    console.log(`Moved ${spamMessages.length} spam messages to Junk`);
    
    browser.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-48.png",
      title: "Move SPAM to Junk",
      message: `Moved ${spamMessages.length} [SPAM] messages to Junk folder`
    });
    
  } catch (error) {
    console.error("Error moving spam to junk:", error);
    browser.notifications.create({
      type: "basic",
      iconUrl: "icons/icon-48.png",
      title: "Move SPAM Error",
      message: `Error: ${error.message}`
    });
  }
}

/**
 * Find trash folder for an account
 */
async function findTrashFolder(folderId) {
  const accounts = await browser.accounts.list();
  
  for (const account of accounts) {
    // Find which account this folder belongs to
    const folderInAccount = await findFolderInAccount(account.folders, folderId);
    if (folderInAccount) {
      // Search for trash folder in this account
      const trash = await findFolderByType(account.folders, 'trash');
      return trash;
    }
  }
  
  return null;
}

/**
 * Find folder by type (e.g., 'trash', 'junk')
 */
async function findFolderByType(folders, type) {
  if (!folders) return null;
  
  for (const folder of folders) {
    // Check type or special use
    if (folder.type === type || folder.specialUse?.includes(type)) {
      return folder;
    }
    
    // Check by name as fallback
    const name = folder.name.toLowerCase();
    if (type === 'trash' && (name === 'trash' || name === 'deleted' || name === 'bin')) {
      return folder;
    }
    if (type === 'junk' && (name === 'junk' || name === 'spam' || name === 'bulk mail')) {
      return folder;
    }
    
    // Search subfolders recursively
    if (folder.subFolders && folder.subFolders.length > 0) {
      const found = await findFolderByType(folder.subFolders, type);
      if (found) return found;
    }
  }
  
  return null;
}

// Listen for messages from the popup
browser.runtime.onMessage.addListener(async (message, sender, sendResponse) => {
  if (message.action === "moveAllFromSender") {
    // Move all messages from a specific sender to a folder
    try {
      const { senderEmail, senderAuthor, folderInfo } = message;
      
      // Get the current folder
      const folder = folderInfo;
      
      // Load all messages from the folder
      let page = await browser.messages.list(folder.id);
      let allMessages = page.messages;
      
      while (page.id) {
        page = await browser.messages.continueList(page.id);
        allMessages = allMessages.concat(page.messages);
      }
      
      // Find messages from this sender
      const messagesToMove = [];
      for (const msg of allMessages) {
        if (normalizeEmail(msg.author) === senderEmail) {
          messagesToMove.push(msg.id);
        }
      }
      
      if (messagesToMove.length === 0) {
        sendResponse({ success: false, error: "No messages found from this sender" });
        return;
      }
      
      // Create or find folder
      const senderName = getSenderName(senderAuthor);
      const folderName = sanitizeFolderName(senderName);
      
      // Get account structure
      const accounts = await browser.accounts.list();
      let targetParentFolder = null;
      
      for (const account of accounts) {
        const found = await findFolderInAccount(account.folders, folder.id);
        if (found) {
          targetParentFolder = found;
          break;
        }
      }
      
      if (!targetParentFolder) {
        sendResponse({ success: false, error: "Could not find folder in account structure" });
        return;
      }
      
      // Find or create the target folder
      const targetFolder = await findOrCreateFolder(folder, folderName);
      
      if (!targetFolder) {
        sendResponse({ success: false, error: "Could not create folder" });
        return;
      }
      
      // Move the messages
      await browser.messages.move(messagesToMove, targetFolder);
      
      sendResponse({ 
        success: true, 
        moved: messagesToMove.length,
        folderName: folderName
      });
      
    } catch (error) {
      console.error("Error moving from popup:", error);
      sendResponse({ success: false, error: error.message });
    }
    
    return true; // Keep channel open for async response
  }
  
  if (message.action === "moveAllToTrash") {
    // Move all messages from a sender to trash
    try {
      const { senderEmail, folderInfo } = message;
      
      // Load all messages from the folder
      let page = await browser.messages.list(folderInfo.id);
      let allMessages = page.messages;
      
      while (page.id) {
        page = await browser.messages.continueList(page.id);
        allMessages = allMessages.concat(page.messages);
      }
      
      // Find messages from this sender
      const messagesToMove = [];
      for (const msg of allMessages) {
        if (normalizeEmail(msg.author) === senderEmail) {
          messagesToMove.push(msg.id);
        }
      }
      
      if (messagesToMove.length === 0) {
        sendResponse({ success: false, error: "No messages found from this sender" });
        return;
      }
      
      // Find the trash folder
      const trashFolder = await findTrashFolder(folderInfo.id);
      
      if (!trashFolder) {
        sendResponse({ success: false, error: "Could not find trash folder" });
        return;
      }
      
      // Move messages to trash
      await browser.messages.move(messagesToMove, trashFolder);
      
      sendResponse({ 
        success: true, 
        moved: messagesToMove.length
      });
      
    } catch (error) {
      console.error("Error moving to trash:", error);
      sendResponse({ success: false, error: error.message });
    }
    
    return true;
  }
  
  if (message.action === "deleteAllFromSender") {
    // Permanently delete all messages from a sender
    try {
      const { senderEmail, folderInfo } = message;
      
      // Load all messages from the folder
      let page = await browser.messages.list(folderInfo.id);
      let allMessages = page.messages;
      
      while (page.id) {
        page = await browser.messages.continueList(page.id);
        allMessages = allMessages.concat(page.messages);
      }
      
      // Find messages from this sender
      const messagesToDelete = [];
      for (const msg of allMessages) {
        if (normalizeEmail(msg.author) === senderEmail) {
          messagesToDelete.push(msg.id);
        }
      }
      
      if (messagesToDelete.length === 0) {
        sendResponse({ success: false, error: "No messages found from this sender" });
        return;
      }
      
      // Thunderbird doesn't have messages.delete API in WebExtensions
      // Instead, move to trash first, then user can empty trash
      // Find trash folder
      const trashFolder = await findTrashFolder(folderInfo.id);
      
      if (trashFolder) {
        // Move to trash
        await browser.messages.move(messagesToDelete, trashFolder);
        
        sendResponse({ 
          success: true, 
          deleted: messagesToDelete.length,
          note: "Messages moved to trash"
        });
      } else {
        sendResponse({ 
          success: false, 
          error: "Could not find trash folder. Please delete manually." 
        });
      }
      
    } catch (error) {
      console.error("Error deleting messages:", error);
      sendResponse({ success: false, error: error.message });
    }
    
    return true;
  }
  
  if (message.action === "selectAllFromSender") {
    // Select all messages from a sender in the mail tab (FAST - uses cached IDs)
    (async () => {
      try {
        const { senderEmail, messageIds } = message;
        
        // Use cached message IDs if provided (fast path)
        if (messageIds && messageIds.length > 0) {
          // Get the current mail tab and select messages
          const mailTabs = await browser.mailTabs.query({ active: true, currentWindow: true });
          if (mailTabs.length > 0) {
            await browser.mailTabs.setSelectedMessages(mailTabs[0].id, messageIds);
          }
          
          sendResponse({ 
            success: true, 
            selected: messageIds.length
          });
          return;
        }
        
        // Fallback: scan folder if no cached IDs (slower)
        const { folderInfo } = message;
        
        let page = await browser.messages.list(folderInfo.id);
        let allMessages = page.messages;
        
        while (page.id) {
          page = await browser.messages.continueList(page.id);
          allMessages = allMessages.concat(page.messages);
        }
        
        // Find messages from this sender
        const matchingIds = [];
        for (const msg of allMessages) {
          if (normalizeEmail(msg.author) === senderEmail) {
            matchingIds.push(msg.id);
          }
        }
        
        if (matchingIds.length === 0) {
          sendResponse({ success: false, error: "No messages found from this sender" });
          return;
        }
        
        // Get the current mail tab and select messages
        const mailTabs = await browser.mailTabs.query({ active: true, currentWindow: true });
        if (mailTabs.length > 0) {
          await browser.mailTabs.setSelectedMessages(mailTabs[0].id, matchingIds);
        }
        
        sendResponse({ 
          success: true, 
          selected: matchingIds.length
        });
        
      } catch (error) {
        console.error("Error selecting messages:", error);
        sendResponse({ success: false, error: error.message });
      }
    })();
    
    return true; // Keep channel open for async response
  }
  
  if (message.action === "refreshSenderAnalysis") {
    // Re-analyze the folder and update storage
    try {
      const { folderInfo } = message;
      
      // Load all messages
      let page = await browser.messages.list(folderInfo.id);
      let allMessages = page.messages;
      
      while (page.id) {
        page = await browser.messages.continueList(page.id);
        allMessages = allMessages.concat(page.messages);
      }
      
      // Count messages by sender and cache message IDs
      const senderStats = new Map();
      
      for (const msg of allMessages) {
        const email = normalizeEmail(msg.author);
        if (!email) continue;
        
        if (!senderStats.has(email)) {
          senderStats.set(email, {
            name: getSenderName(msg.author),
            email: email,
            author: msg.author,
            count: 0,
            messageIds: []
          });
        }
        
        const senderData = senderStats.get(email);
        senderData.count++;
        senderData.messageIds.push(msg.id);
      }
      
      // Convert to array and sort
      const senderList = Array.from(senderStats.values())
        .sort((a, b) => b.count - a.count);
      
      // Update storage
      await browser.storage.local.set({
        senderAnalysis: {
          folder: folderInfo,
          senders: senderList,
          totalMessages: allMessages.length,
          timestamp: Date.now()
        }
      });
      
      sendResponse({ 
        success: true,
        senders: senderList.length,
        messages: allMessages.length
      });
      
    } catch (error) {
      console.error("Error refreshing analysis:", error);
      sendResponse({ success: false, error: error.message });
    }
    
    return true;
  }
});

