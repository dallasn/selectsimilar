# Select Similar Messages - Thunderbird Extension

A Thunderbird extension that allows you to quickly select all similar messages in the same folder based on sender, subject, or both criteria.

## Features

- **Context Menu Integration**: Right-click on selected messages to access the "Select Similar Messages" menu
- **Multiple Matching Criteria**:
  - By Same Sender
  - By Same Subject
  - By Same Sender AND Subject
  - Using Default Settings (customizable)
- **Smart Subject Matching**: Optionally ignore "Re:", "Fwd:" prefixes to match entire conversation threads
- **Configurable Settings**: Customize default behavior through the preferences panel

## Installation

### Method 1: Install from Source (for development/testing)

1. Open Thunderbird
2. Go to **Tools** → **Add-ons and Themes** (or press `Ctrl+Shift+A`)
3. Click the gear icon ⚙️ and select **Debug Add-ons**
4. Click **Load Temporary Add-on**
5. Navigate to this folder and select the `manifest.json` file
6. The extension will be loaded temporarily (until Thunderbird restarts)

### Method 2: Create and Install XPI Package

1. Create a ZIP file of all the extension files:
   ```powershell
   # From PowerShell in the extension directory:
   Compress-Archive -Path manifest.json,background.js,options.html,options.js,icons,README.md -DestinationPath selectsimilar.zip
   
   # Rename to .xpi
   Rename-Item selectsimilar.zip selectsimilar.xpi
   ```

2. In Thunderbird:
   - Go to **Tools** → **Add-ons and Themes**
   - Click the gear icon ⚙️ and select **Install Add-on From File**
   - Select the `selectsimilar.xpi` file

## Usage

1. **Select Messages**: Click on one or more messages in your mail folder
2. **Right-Click**: Open the context menu
3. **Choose Criteria**: 
   - Select **"Select Similar Messages"** → Choose your matching criteria:
     - **By Same Sender**: Selects all messages from the same sender(s)
     - **By Same Subject**: Selects all messages with the same subject
     - **By Sender AND Subject**: Selects messages matching both criteria
     - **Using Default Settings**: Uses your configured default preference
4. **Result**: All similar messages in the current folder will be selected

## Configuration

Access settings via:
- **Tools** → **Add-ons and Themes** → Find "Select Similar Messages" → Click **Preferences**

Or:
- Right-click the extension in the add-ons list and select **Options**

### Available Settings

- **Default Match Criteria**: Choose the default behavior (sender, subject, or both)
- **Ignore Reply/Forward Prefixes**: When enabled, "Subject" and "Re: Subject" are treated as identical (useful for thread selection)

## Use Cases

### Example 1: Select All Messages from a Sender
You receive multiple emails from a colleague and want to move them all to a folder:
1. Select one message from that sender
2. Right-click → **Select Similar Messages** → **By Same Sender**
3. All messages from that sender are now selected
4. Drag to your target folder or press `M` to move

### Example 2: Select Entire Email Thread
You want to archive or delete an entire conversation:
1. Enable **"Ignore Reply/Forward Prefixes"** in settings
2. Select any message from the thread
3. Right-click → **Select Similar Messages** → **By Same Subject**
4. All messages in the thread are selected

### Example 3: Find Related Messages
You want to find all messages from a specific sender about a specific topic:
1. Select a message from that sender with that subject
2. Right-click → **Select Similar Messages** → **By Sender AND Subject**
3. Only messages matching both criteria are selected

## Icon Setup

**Important**: This extension requires icons to display properly. Create two PNG icon files:

- `icons/icon-48.png` (48x48 pixels)
- `icons/icon-96.png` (96x96 pixels)

You can create simple icons using any image editor or use placeholder images. The icons should represent the concept of selecting or grouping similar items.

### Quick Icon Creation

You can use online tools like:
- [Favicon.io](https://favicon.io/) - Generate simple icons
- [Flaticon](https://www.flaticon.com/) - Download free icons
- Any image editor to create a simple icon with text or symbols

Or create placeholder icons using PowerShell and ImageMagick (if installed):
```powershell
# Or just use any existing PNG file as a placeholder
copy some-icon.png icons\icon-48.png
copy some-icon.png icons\icon-96.png
```

## Technical Details

### Permissions Required

- `messagesRead`: Read message properties (sender, subject, etc.)
- `accountsRead`: Access mail folders
- `storage`: Save user preferences
- `menus`: Create context menu items

### Compatibility

- **Minimum Thunderbird Version**: 102.0 (Supernova and later)
- Compatible with Thunderbird 115+ (latest stable)

## Troubleshooting

### Extension doesn't appear in context menu
- Make sure you're right-clicking on a selected message in the message list
- Restart Thunderbird after installation

### No messages are selected
- Ensure you're in the same folder as the original message
- Check if the matching criteria are correct (e.g., subjects might differ slightly)
- Try enabling "Ignore Reply/Forward Prefixes" for subject matching

### Icons not showing
- Make sure `icons/icon-48.png` and `icons/icon-96.png` exist in the icons folder
- The extension will still work without icons, but won't look as polished

## Development

To modify this extension:

1. Edit the source files
2. Reload the extension in Thunderbird's Debug Add-ons page
3. Test your changes

### File Structure

```
selectsimilar/
├── manifest.json       # Extension metadata and permissions
├── background.js       # Main logic for finding and selecting messages
├── options.html        # Settings UI
├── options.js          # Settings logic
├── icons/              # Extension icons
│   ├── icon-48.png
│   └── icon-96.png
└── README.md           # This file
```

## License

Free to use and modify as needed.

## Contributing

Feel free to enhance this extension! Some ideas for future features:
- Include subfolders in search
- Match by date range
- Match by tags/labels
- More advanced filtering options
- Keyboard shortcuts

## Credits

Created for managing large email volumes in Thunderbird.

