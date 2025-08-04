// Content script for CSV Processor Website Helper
(function() {
  'use strict';

  // Global variables
  let currentWebsiteIndex = 0;
  let websitesList = [];
  let currentRecord = null;
  let navigationHistory = [];
  let isManualNavigation = false; // Flag to prevent auto-detection during manual navigation

  // Load navigation history from localStorage
  try {
    const savedHistory = localStorage.getItem('csvNavigationHistory');
    if (savedHistory) {
      navigationHistory = JSON.parse(savedHistory);
      console.log('Loaded navigation history from localStorage:', navigationHistory.length, 'entries');
    }
  } catch (error) {
    console.log('Could not load navigation history:', error);
    navigationHistory = [];
  }

  // Load websites from CSV data
  async function loadWebsitesFromCSV() {
    try {
      console.log('=== Loading CSV Data ===');
      
      // Try to get data from the main application
      const response = await fetch('http://localhost:3000/api/load-master-data');
      const result = await response.json();
      
      console.log('API Response:', result);
      
      if (result.success) {
        console.log('Total records loaded:', result.data.length);
        console.log('Sample records:', result.data.slice(0, 3));
        
        // Show all records first
        console.log('All records:');
        result.data.forEach((row, index) => {
          console.log(`${index + 1}. ${row.Name} - ${row.Website || 'No website'}`);
        });
        
        // Less strict filtering - include records with websites or names
        websitesList = result.data.filter(row => 
          (row.Website && row.Website.trim() !== '' && 
           row.Website !== 'http://' && row.Website !== 'https://') ||
          (row.Name && row.Name.trim() !== '')
        );
        
        console.log('Filtered to', websitesList.length, 'websites/records from CSV');
        console.log('Sample filtered records:', websitesList.slice(0, 3));
        
        // Log how many have websites vs just names
        const withWebsites = websitesList.filter(row => row.Website && row.Website.trim() !== '');
        const withNamesOnly = websitesList.filter(row => !row.Website || row.Website.trim() === '');
        
        console.log('Records with websites:', withWebsites.length);
        console.log('Records with names only:', withNamesOnly.length);
        
        // Show filtered records
        console.log('Filtered records:');
        websitesList.forEach((row, index) => {
          console.log(`${index + 1}. ${row.Name} - ${row.Website || 'No website'}`);
        });
        
        return true;
      } else {
        console.log('API returned error:', result.error);
      }
    } catch (error) {
      console.log('Could not load CSV data:', error);
    }
    return false;
  }

  // Find current website in the list
  function findCurrentWebsite() {
    // Don't override manual navigation
    if (isManualNavigation) {
      console.log('=== Skipping findCurrentWebsite due to manual navigation ===');
      return;
    }
    
    const currentUrl = window.location.href;
    console.log('=== Finding Current Website ===');
    console.log('Current URL:', currentUrl);
    console.log('Total websites in list:', websitesList.length);
    console.log('Current index before search:', currentWebsiteIndex);
    
    // First, try to find by exact URL match
    let foundIndex = websitesList.findIndex(record => {
      if (!record.Website) return false;
      return record.Website.trim() === currentUrl;
    });
    
    if (foundIndex !== -1) {
      console.log('Found exact URL match at index:', foundIndex);
      // Only update if we found a different record than current
      if (foundIndex !== currentWebsiteIndex) {
        console.log(`Updating index from ${currentWebsiteIndex} to ${foundIndex}`);
        currentWebsiteIndex = foundIndex;
        currentRecord = websitesList[currentWebsiteIndex];
        updateWidgetInfo();
      } else {
        console.log('Found match but index is already correct, no change needed');
      }
      return;
    }
    
    // If no exact match, try domain matching
    try {
      const currentDomain = new URL(currentUrl).hostname;
      console.log('Current domain:', currentDomain);
      
      foundIndex = websitesList.findIndex(record => {
        if (!record.Website) return false;
        try {
          const websiteDomain = new URL(record.Website).hostname;
          // Handle both www and non-www versions
          const normalizedWebsiteDomain = websiteDomain.replace(/^www\./, '');
          const normalizedCurrentDomain = currentDomain.replace(/^www\./, '');
          const match = normalizedWebsiteDomain === normalizedCurrentDomain;
          console.log(`Comparing ${websiteDomain} (${normalizedWebsiteDomain}) with ${currentDomain} (${normalizedCurrentDomain}): ${match}`);
          return match;
        } catch (e) {
          console.log(`Error parsing website URL: ${record.Website}`);
          return false;
        }
      });
      
      if (foundIndex !== -1) {
        console.log('Found domain match at index:', foundIndex);
        // Only update if we found a different record than current
        if (foundIndex !== currentWebsiteIndex) {
          console.log(`Updating index from ${currentWebsiteIndex} to ${foundIndex}`);
          currentWebsiteIndex = foundIndex;
          currentRecord = websitesList[currentWebsiteIndex];
          updateWidgetInfo();
        } else {
          console.log('Found match but index is already correct, no change needed');
        }
        return;
      }
      
      // Fallback: try to find by domain substring matching
      foundIndex = websitesList.findIndex(record => {
        if (!record.Website) return false;
        try {
          const websiteDomain = new URL(record.Website).hostname;
          const normalizedWebsiteDomain = websiteDomain.replace(/^www\./, '');
          const normalizedCurrentDomain = currentDomain.replace(/^www\./, '');
          // Check if either domain contains the other
          const match = normalizedWebsiteDomain.includes(normalizedCurrentDomain) || 
                       normalizedCurrentDomain.includes(normalizedWebsiteDomain);
          console.log(`Fallback comparing ${websiteDomain} (${normalizedWebsiteDomain}) with ${currentDomain} (${normalizedCurrentDomain}): ${match}`);
          return match;
        } catch (e) {
          console.log(`Error parsing website URL: ${record.Website}`);
          return false;
        }
      });
      
      if (foundIndex !== -1) {
        console.log('Found fallback domain match at index:', foundIndex);
        // Only update if we found a different record than current
        if (foundIndex !== currentWebsiteIndex) {
          console.log(`Updating index from ${currentWebsiteIndex} to ${foundIndex}`);
          currentWebsiteIndex = foundIndex;
          currentRecord = websitesList[currentWebsiteIndex];
          updateWidgetInfo();
        } else {
          console.log('Found match but index is already correct, no change needed');
        }
        return;
      }
    } catch (e) {
      console.log('Error parsing current URL:', e);
    }
    
    // If no match found, don't change the current index
    // This prevents jumping back to incorrect records
    console.log('No matching website found, keeping current index:', currentWebsiteIndex);
    if (currentWebsiteIndex >= 0 && currentWebsiteIndex < websitesList.length) {
      currentRecord = websitesList[currentWebsiteIndex];
      updateWidgetInfo();
    } else {
      // Only reset to 0 if we're completely out of bounds
      console.log('Current index out of bounds, resetting to 0');
      currentWebsiteIndex = 0;
      currentRecord = websitesList[currentWebsiteIndex];
      updateWidgetInfo();
    }
  }

  // Create overlay widget
  function createOverlayWidget() {
    const widget = document.createElement('div');
    widget.id = 'csv-processor-widget';
    widget.innerHTML = `
      <div class="csv-widget-header">
        <span>CSV Processor Helper</span>
        <button id="csv-widget-close">×</button>
      </div>
      <div class="csv-widget-content">
        <div class="csv-widget-info">
          <p><strong>Current Website:</strong></p>
          <p id="csv-current-website">${window.location.href}</p>
          <p id="csv-current-record">Loading...</p>
        </div>
        <div class="csv-widget-actions">
          <button id="csv-send-email" class="csv-btn csv-btn-primary">
            📧 Send Email
          </button>
          <button id="csv-email-sent" class="csv-btn csv-btn-success">
            ✅ Email Sent
          </button>
          <button id="csv-save-later" class="csv-btn csv-btn-warning">
            💾 Save for Later
          </button>
          <button id="csv-unlikely-next" class="csv-btn csv-btn-danger">
            ❌ Unlikely - Next
          </button>
          <button id="csv-next-website" class="csv-btn csv-btn-secondary">
            ➡️ Next Website
          </button>
          <button id="csv-prev-website" class="csv-btn csv-btn-secondary">
            ⬅️ Previous Website
          </button>
        </div>
        <div class="csv-widget-status">
          <p id="csv-status">Loading CSV data...</p>
          <button id="csv-copy-log" class="csv-btn csv-btn-secondary" style="margin-top: 8px; width: 100%;">
            📋 Copy Debug Log
          </button>
          <button id="csv-test-nav" class="csv-btn csv-btn-secondary" style="margin-top: 4px; width: 100%;">
            🧪 Test Navigation
          </button>
          <button id="csv-clear-history" class="csv-btn csv-btn-secondary" style="margin-top: 4px; width: 100%;">
            🗑️ Clear History
          </button>
          <button id="csv-reset-nav" class="csv-btn csv-btn-secondary" style="margin-top: 4px; width: 100%;">
            🔄 Reset Navigation
          </button>
          <button id="csv-set-index" class="csv-btn csv-btn-secondary" style="margin-top: 4px; width: 100%;">
            🎯 Set Index (Debug)
          </button>
        </div>
      </div>
    `;

    // Add event listeners
    widget.querySelector('#csv-widget-close').addEventListener('click', () => {
      widget.style.display = 'none';
    });

    widget.querySelector('#csv-send-email').addEventListener('click', () => {
      sendEmailFromWebsite();
    });

    widget.querySelector('#csv-email-sent').addEventListener('click', () => {
      markEmailAsSent();
    });

    widget.querySelector('#csv-save-later').addEventListener('click', () => {
      console.log('Save for Later button clicked!');
      saveForLater();
    });

    widget.querySelector('#csv-unlikely-next').addEventListener('click', () => {
      console.log('Unlikely Next button clicked!');
      markAsUnlikelyAndNext();
    });

    widget.querySelector('#csv-next-website').addEventListener('click', () => {
      navigateToNextWebsite();
    });

    widget.querySelector('#csv-prev-website').addEventListener('click', () => {
      navigateToPreviousWebsite();
    });

    widget.querySelector('#csv-copy-log').addEventListener('click', () => {
      console.log('Copy Debug Log button clicked!');
      copyDebugLog();
    });

    widget.querySelector('#csv-test-nav').addEventListener('click', () => {
      console.log('Test Navigation button clicked!');
      testNavigation();
    });

    widget.querySelector('#csv-clear-history').addEventListener('click', () => {
      console.log('Clear History button clicked!');
      clearNavigationHistory();
    });

    widget.querySelector('#csv-reset-nav').addEventListener('click', () => {
      console.log('Reset Navigation button clicked!');
      resetNavigationState();
    });

    widget.querySelector('#csv-set-index').addEventListener('click', () => {
      console.log('Set Index button clicked!');
      const indexInput = prompt('Enter the index to set (0 to ' + (websitesList.length - 1) + '):');
      if (indexInput !== null && indexInput !== '') {
        const newIndex = parseInt(indexInput, 10);
        if (!isNaN(newIndex) && newIndex >= 0 && newIndex < websitesList.length) {
          currentWebsiteIndex = newIndex;
          currentRecord = websitesList[currentWebsiteIndex];
          updateWidgetInfo();
          console.log('Manually set current index to:', currentWebsiteIndex);
          console.log('Current record:', currentRecord?.Name);
        } else {
          alert('Please enter a valid index between 0 and ' + (websitesList.length - 1));
        }
      }
    });

    return widget;
  }

  // Update widget information
  function updateWidgetInfo() {
    const recordEl = document.getElementById('csv-current-record');
    const statusEl = document.getElementById('csv-status');
    
    if (currentRecord) {
      const websiteInfo = currentRecord.Website && currentRecord.Website.trim() !== '' 
        ? `<br>Website: ${currentRecord.Website}` 
        : '<br>Website: Not available';
      
      recordEl.innerHTML = `
        <strong>${currentRecord.Name}</strong><br>
        <em>${currentRecord.Profession}</em><br>
        Email: ${currentRecord.Email || 'Not found'}${websiteInfo}
      `;
      statusEl.textContent = `Record ${currentWebsiteIndex + 1} of ${websitesList.length}`;
    } else {
      recordEl.textContent = 'No matching record found';
      statusEl.textContent = 'Website not in CSV data';
    }
  }

  // Send email function
  function sendEmailFromWebsite() {
    const statusEl = document.getElementById('csv-status');
    
    if (!currentRecord || !currentRecord.Email) {
      statusEl.textContent = 'No email found for this contact';
      return;
    }
    
    statusEl.textContent = 'Opening Gmail compose...';
    
    const emailBody = `Hello!

I came across your ${currentRecord.Profession} website and really admire the work you're doing having worked with ${currentRecord.Profession}'s myself. I'm a web developer from Ayrshire and decided to make you a new website for my portfolio! Am I okay to send it across to you? Can check out my previous work here!

https://connorsdesignsolutions.com/

If you like it you can keep it! otherwise I'll just throw it away- no problem :) 

Regards,
Connor`;
    
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(currentRecord.Email)}&su=${encodeURIComponent('Website question')}&body=${encodeURIComponent(emailBody)}`;
    
    window.open(gmailUrl, '_blank');
    statusEl.textContent = 'Gmail compose opened!';
  }

  // Mark email as sent
  async function markEmailAsSent() {
    if (!currentRecord) {
      document.getElementById('csv-status').textContent = 'No record selected';
      return;
    }

    const statusEl = document.getElementById('csv-status');
    statusEl.textContent = 'Updating email status...';

    try {
      // Update master CSV using record name instead of ID
      const response = await fetch('http://localhost:3000/api/update-email-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recordName: currentRecord.Name, // Use name instead of ID
          emailStatus: 'Sent'
        })
      });

      if (response.ok) {
        const result = await response.json();
        console.log('Email status update result:', result);
        statusEl.textContent = 'Email marked as sent!';
        
        // Also update View_Status to "Email sent"
        const viewStatusResponse = await fetch('http://localhost:3000/api/update-view-status', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            recordId: currentRecord.Name,
            viewStatus: 'Email sent'
          })
        });

        if (viewStatusResponse.ok) {
          console.log('View status updated to "Email sent"');
        } else {
          console.log('Failed to update view status');
        }
        
        // Add to PotentialLeads CSV
        const leadsResponse = await fetch('http://localhost:3000/api/add-to-potential-leads', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            record: currentRecord
          })
        });

        if (leadsResponse.ok) {
          console.log('Added to potential leads');
        } else {
          console.log('Failed to add to potential leads');
        }
      } else {
        console.error('Failed to update email status');
        statusEl.textContent = 'Failed to update email status';
      }
    } catch (error) {
      console.error('Error updating email status:', error);
      statusEl.textContent = 'Error updating email status';
    }
  }

  // Save for later
  async function saveForLater() {
    console.log('=== Save for Later Debug ===');
    
    if (!currentRecord) {
      console.log('No current record found');
      document.getElementById('csv-status').textContent = 'No record selected';
      return;
    }

    const statusEl = document.getElementById('csv-status');
    statusEl.textContent = 'Saving for later...';

    console.log('Current record:', currentRecord);
    console.log('Record name:', currentRecord.Name);
    console.log('Current website index:', currentWebsiteIndex);
    console.log('Total websites loaded:', websitesList.length);

    const requestBody = {
      recordId: currentRecord.Name,
      viewStatus: 'Saved for later'
    };
    
    console.log('Request body:', requestBody);
    console.log('Request URL:', 'http://localhost:3000/api/update-view-status');

    try {
      console.log('Making fetch request...');
      
      // Update master CSV with View Status
      const response = await fetch('http://localhost:3000/api/update-view-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      console.log('Response received');
      console.log('Response status:', response.status);
      console.log('Response headers:', Object.fromEntries(response.headers.entries()));
      
      const responseData = await response.json();
      console.log('Response data:', responseData);

      if (response.ok) {
        console.log('Success: Saved for later');
        statusEl.textContent = 'Saved for later!';
      } else {
        console.log('Error: Failed to save for later');
        statusEl.textContent = 'Failed to save for later: ' + (responseData.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Exception in saveForLater:', error);
      console.error('Error name:', error.name);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      statusEl.textContent = 'Error saving: ' + error.message;
    }
  }

  // Mark as unlikely and move to next
  async function markAsUnlikelyAndNext() {
    if (!currentRecord) {
      document.getElementById('csv-status').textContent = 'No record selected';
      return;
    }

    const statusEl = document.getElementById('csv-status');
    statusEl.textContent = 'Marking as unlikely...';

    console.log('Current record:', currentRecord);
    console.log('Record name:', currentRecord.Name);

    try {
      // Update master CSV with View Status
      const response = await fetch('http://localhost:3000/api/update-view-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recordId: currentRecord.Name,
          viewStatus: 'Unlikely'
        })
      });

      console.log('Response status:', response.status);
      const responseData = await response.json();
      console.log('Response data:', responseData);

      if (response.ok) {
        statusEl.textContent = 'Marked as unlikely, moving to next...';
        // Navigate to next website immediately
        navigateToNextWebsite();
      } else {
        statusEl.textContent = 'Failed to update view status: ' + (responseData.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Error in markAsUnlikelyAndNext:', error);
      statusEl.textContent = 'Error updating status: ' + error.message;
    }
  }

  // Navigation functions
  function navigateToNextWebsite() {
    const statusEl = document.getElementById('csv-status');
    
    console.log('=== Navigate to Next ===');
    console.log('Current index:', currentWebsiteIndex);
    console.log('Total websites:', websitesList.length);
    console.log('Current record:', currentRecord);
    
    if (websitesList.length === 0) {
      statusEl.textContent = 'No websites loaded';
      console.log('No websites loaded');
      return;
    }
    
    // Set manual navigation flag
    isManualNavigation = true;
    
    // Calculate next index
    const nextIndex = (currentWebsiteIndex + 1) % websitesList.length;
    const nextRecord = websitesList[nextIndex];
    
    console.log('=== Navigation Details ===');
    console.log('Current index:', currentWebsiteIndex);
    console.log('Next index:', nextIndex);
    console.log('Current record name:', currentRecord?.Name);
    console.log('Next record name:', nextRecord?.Name);
    console.log('Next record website:', nextRecord?.Website);
    console.log('Current page URL:', window.location.href);
    console.log('Manual navigation flag set to:', isManualNavigation);
    
    // Log the navigation attempt
    console.log('=== Navigation Attempt ===');
    console.log(`Attempting to navigate from "${currentRecord?.Name}" to "${nextRecord?.Name}"`);
    console.log(`From URL: ${window.location.href}`);
    console.log(`To URL: ${nextRecord?.Website || 'No website'}`);
    
    // Track navigation history BEFORE updating current record
    const navigationEntry = {
      timestamp: new Date().toISOString(),
      fromIndex: currentWebsiteIndex,
      toIndex: nextIndex,
      fromRecord: currentRecord?.Name,
      toRecord: nextRecord?.Name,
      fromURL: window.location.href,
      toURL: nextRecord?.Website || 'No website'
    };
    navigationHistory.push(navigationEntry);
    
    // Save to localStorage to persist across page navigations
    localStorage.setItem('csvNavigationHistory', JSON.stringify(navigationHistory));
    
    console.log('=== Navigation History ===');
    console.log('Total navigation attempts:', navigationHistory.length);
    console.log('Recent navigation history:');
    navigationHistory.slice(-5).forEach((entry, index) => {
      console.log(`${index + 1}. ${entry.fromRecord} → ${entry.toRecord} (${entry.fromIndex} → ${entry.toIndex}) - ${entry.timestamp}`);
    });
    
    // Update to next record AFTER tracking history
    currentWebsiteIndex = nextIndex;
    currentRecord = nextRecord;
    
    console.log('=== State Update ===');
    console.log('Updated currentWebsiteIndex to:', currentWebsiteIndex);
    console.log('Updated currentRecord to:', currentRecord?.Name);
    console.log('Manual navigation flag remains:', isManualNavigation);
    
    // Navigate to the website if available
    if (nextRecord && nextRecord.Website && nextRecord.Website.trim() !== '') {
      statusEl.textContent = `Navigating to: ${nextRecord.Website}`;
      
      try {
        // Try to navigate
        console.log('Setting window.location.href to:', nextRecord.Website);
        window.location.href = nextRecord.Website;
        console.log('Navigation command sent');
        
        // Check if navigation actually happened after a short delay
        setTimeout(() => {
          console.log('=== Navigation Verification ===');
          console.log('Current URL after navigation:', window.location.href);
          console.log('Expected URL:', nextRecord.Website);
          if (window.location.href !== nextRecord.Website) {
            console.log('❌ Navigation may have failed or been blocked');
            statusEl.textContent = 'Navigation may have been blocked';
            // Clear manual navigation flag immediately if navigation failed
            isManualNavigation = false;
            console.log('Manual navigation flag cleared due to failed navigation');
          } else {
            console.log('✅ Navigation successful');
            // Keep manual navigation flag active longer for successful navigation
            setTimeout(() => {
              isManualNavigation = false;
              console.log('Manual navigation flag cleared after successful navigation');
            }, 3000); // Increased delay to 3 seconds
          }
        }, 1000);
        
      } catch (error) {
        console.error('❌ Navigation error:', error);
        statusEl.textContent = `Navigation failed: ${error.message}`;
        isManualNavigation = false;
      }
    } else {
      statusEl.textContent = `No website for: ${nextRecord?.Name || 'Unknown'}`;
      console.log('❌ No website URL found for record:', nextRecord);
      // Still update the widget info even without navigation
      updateWidgetInfo();
      isManualNavigation = false;
    }
  }

  function navigateToPreviousWebsite() {
    const statusEl = document.getElementById('csv-status');
    
    if (websitesList.length === 0) {
      statusEl.textContent = 'No websites loaded';
      return;
    }
    
    console.log('Current index:', currentWebsiteIndex, 'Total websites:', websitesList.length);
    
    currentWebsiteIndex = currentWebsiteIndex > 0 ? currentWebsiteIndex - 1 : websitesList.length - 1;
    currentRecord = websitesList[currentWebsiteIndex];
    
    console.log('New index:', currentWebsiteIndex, 'New record:', currentRecord);
    
    // Navigate to the website if available
    if (currentRecord && currentRecord.Website && currentRecord.Website.trim() !== '') {
      statusEl.textContent = `Navigating to: ${currentRecord.Website}`;
      console.log('Navigating to:', currentRecord.Website);
      window.location.href = currentRecord.Website;
    } else {
      statusEl.textContent = `No website for: ${currentRecord?.Name || 'Unknown'}`;
      console.log('No website URL found for record:', currentRecord);
      // Still update the widget info even without navigation
      updateWidgetInfo();
    }
  }

  // Copy debug log to clipboard
  function copyDebugLog() {
    const statusEl = document.getElementById('csv-status');
    statusEl.textContent = 'Copying debug log...';
    
    try {
      // Get all console logs (this is a simplified approach)
      const debugInfo = {
        timestamp: new Date().toISOString(),
        totalRecords: websitesList.length,
        currentIndex: currentWebsiteIndex,
        currentRecord: currentRecord,
        allRecords: websitesList.map((record, index) => ({
          index: index + 1,
          name: record.Name,
          website: record.Website,
          profession: record.Profession,
          email: record.Email
        }))
      };
      
      const debugText = `=== CSV Processor Debug Log ===
Timestamp: ${debugInfo.timestamp}
Total Records: ${debugInfo.totalRecords}
Current Index: ${currentWebsiteIndex}
Current Record: ${currentRecord ? currentRecord.Name : 'None'}

Navigation History (${navigationHistory.length} attempts):
${navigationHistory.map((entry, index) => 
  `${index + 1}. ${entry.fromRecord} → ${entry.toRecord} (${entry.fromIndex} → ${entry.toIndex}) - ${entry.timestamp}`
).join('\n')}

All Records:
${debugInfo.allRecords.map(record => 
  `${record.index}. ${record.name} - ${record.website || 'No website'} - ${record.profession}`
).join('\n')}

=== End Debug Log ===`;

      // Copy to clipboard
      navigator.clipboard.writeText(debugText).then(() => {
        statusEl.textContent = 'Debug log copied to clipboard!';
        console.log('Debug log copied to clipboard');
      }).catch(err => {
        console.error('Failed to copy debug log:', err);
        statusEl.textContent = 'Failed to copy debug log';
      });
      
    } catch (error) {
      console.error('Error copying debug log:', error);
      statusEl.textContent = 'Error copying debug log';
    }
  }

  // Test navigation function
  function testNavigation() {
    const statusEl = document.getElementById('csv-status');
    statusEl.textContent = 'Testing navigation...';
    
    console.log('=== Test Navigation ===');
    console.log('Current index:', currentWebsiteIndex);
    console.log('Total records:', websitesList.length);
    
    // Test navigation to next 5 records
    for (let i = 0; i < 5; i++) {
      const testIndex = (currentWebsiteIndex + i + 1) % websitesList.length;
      const testRecord = websitesList[testIndex];
      console.log(`Test ${i + 1}: Index ${testIndex} - ${testRecord.Name} - ${testRecord.Website || 'No website'}`);
    }
    
    // Test if we can navigate to a specific record
    const testRecord = websitesList[1]; // Try the second record
    if (testRecord && testRecord.Website) {
      console.log('Testing navigation to:', testRecord.Website);
      statusEl.textContent = `Testing navigation to: ${testRecord.Name}`;
      
      // Try to open in new tab instead
      try {
        window.open(testRecord.Website, '_blank');
        console.log('Opened in new tab');
        statusEl.textContent = 'Opened test website in new tab';
      } catch (error) {
        console.error('Failed to open in new tab:', error);
        statusEl.textContent = 'Failed to open test website';
      }
    } else {
      console.log('No test record with website found');
      statusEl.textContent = 'No test record with website found';
    }
  }

  // Clear navigation history function
  function clearNavigationHistory() {
    navigationHistory = [];
    localStorage.removeItem('csvNavigationHistory');
    console.log('=== Navigation History Cleared ===');
    console.log('Navigation history has been reset');
    
    const statusEl = document.getElementById('csv-status');
    if (statusEl) {
      statusEl.textContent = 'Navigation history cleared';
    }
  }

  // Reset navigation state function
  function resetNavigationState() {
    console.log('=== Resetting Navigation State ===');
    currentWebsiteIndex = 0;
    currentRecord = websitesList[0];
    isManualNavigation = false;
    navigationHistory = [];
    localStorage.removeItem('csvNavigationHistory');
    updateWidgetInfo();
    console.log('Navigation state reset to index 0');
  }

  // Set current index manually (for debugging)
  function setCurrentIndex(index) {
    if (index >= 0 && index < websitesList.length) {
      console.log(`=== Setting Current Index to ${index} ===`);
      currentWebsiteIndex = index;
      currentRecord = websitesList[index];
      isManualNavigation = true; // Set manual flag when manually setting index
      updateWidgetInfo();
      console.log(`Current index set to ${index}: ${currentRecord?.Name}`);
      
      // Clear manual flag after a delay
      setTimeout(() => {
        isManualNavigation = false;
        console.log('Manual navigation flag cleared after manual index set');
      }, 2000);
    } else {
      console.log(`Invalid index: ${index}. Valid range: 0-${websitesList.length - 1}`);
    }
  }

  // Initialize widget
  async function initWidget() {
    console.log('=== CSV Processor Extension Initialized ===');
    console.log('Version: 1.0.1 - Debug Mode');
    
    const widget = createOverlayWidget();
    document.body.appendChild(widget);
    
    // Load CSV data
    const dataLoaded = await loadWebsitesFromCSV();
    
    if (dataLoaded && websitesList.length > 0) {
      console.log('=== Initial State Setup ===');
      console.log('Total websites loaded:', websitesList.length);
      console.log('Initial currentWebsiteIndex:', currentWebsiteIndex);
      
      // Try to find current website
      findCurrentWebsite();
      
      console.log('After findCurrentWebsite - currentWebsiteIndex:', currentWebsiteIndex);
      console.log('After findCurrentWebsite - currentRecord:', currentRecord?.Name);
      
      // If we still don't have a valid current record, set to first
      if (!currentRecord && websitesList.length > 0) {
        console.log('No current record found, setting to first record');
        currentWebsiteIndex = 0;
        currentRecord = websitesList[currentWebsiteIndex];
        updateWidgetInfo();
      }
      
      console.log('Final state - currentWebsiteIndex:', currentWebsiteIndex);
      console.log('Final state - currentRecord:', currentRecord?.Name);
    } else {
      console.log('Failed to load CSV data or no websites found');
    }
    
    // Make widget draggable
    let isDragging = false;
    let currentX;
    let currentY;
    let initialX;
    let initialY;
    let xOffset = 0;
    let yOffset = 0;

    widget.addEventListener('mousedown', dragStart);
    document.addEventListener('mousemove', drag);
    document.addEventListener('mouseup', dragEnd);

    function dragStart(e) {
      if (e.target.closest('.csv-widget-content')) return;
      
      initialX = e.clientX - xOffset;
      initialY = e.clientY - yOffset;
      
      if (e.target === widget || widget.contains(e.target)) {
        isDragging = true;
      }
    }

    function drag(e) {
      if (isDragging) {
        e.preventDefault();
        currentX = e.clientX - initialX;
        currentY = e.clientY - initialY;
        xOffset = currentX;
        yOffset = currentY;
        
        setTranslate(currentX, currentY, widget);
      }
    }

    function setTranslate(xPos, yPos, el) {
      el.style.transform = `translate3d(${xPos}px, ${yPos}px, 0)`;
    }

    function dragEnd() {
      initialX = currentX;
      initialY = currentY;
      isDragging = false;
    }
  }

  // Start the widget
  initWidget();
})(); 