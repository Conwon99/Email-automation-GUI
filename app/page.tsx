"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Progress } from "@/components/ui/progress"
import { Upload, FileText, Mail, Download, Play, Pause, Trash2, Eye, RefreshCw, Phone } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

interface LogEntry {
  timestamp: string
  level: "info" | "success" | "warning" | "error"
  message: string
}

interface ProcessingStats {
  totalFiles: number
  processedFiles: number
  totalRecords: number
  recordsWithEmails: number
  emailsSent: number
  duplicatesSkipped: number
}

export default function CSVProcessorGUI() {
  const [searchQuery, setSearchQuery] = useState("")
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [isWatching, setIsWatching] = useState(false)
  const [stats, setStats] = useState<ProcessingStats>({
    totalFiles: 0,
    processedFiles: 0,
    totalRecords: 0,
    recordsWithEmails: 0,
    emailsSent: 0,
    duplicatesSkipped: 0,
  })
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [masterFileData, setMasterFileData] = useState<any[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const logEndRef = useRef<HTMLDivElement>(null)
  const { toast } = useToast()

  const [companiesWithoutWebsites, setCompaniesWithoutWebsites] = useState<any[]>([])
  const [callFilter, setCallFilter] = useState<"all" | "not_called" | "called" | "no_answer" | "voicemail">("all")
  const [searchTerm, setSearchTerm] = useState("")

  const [masterData, setMasterData] = useState<any[]>([])
  const [filteredData, setFilteredData] = useState<any[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage] = useState(50)
  const [sortColumn, setSortColumn] = useState<string>("")
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc")
  const [dataSearchTerm, setDataSearchTerm] = useState("")
  const [selectedColumns, setSelectedColumns] = useState<string[]>(["Search_Query"])
  
  // Website browsing state
  const [currentWebsiteIndex, setCurrentWebsiteIndex] = useState(0)
  const [websitesToBrowse, setWebsitesToBrowse] = useState<any[]>([])
  const [lastDataUpdate, setLastDataUpdate] = useState<Date | null>(null)
  const previousDataRef = useRef<any[]>([])
  const [isRefreshing, setIsRefreshing] = useState(false)

  // Auto-scroll logs to bottom
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [logs])

  // Add keyboard shortcut for manual refresh
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'r') {
        event.preventDefault()
        console.log("🔄 Manual refresh triggered via keyboard shortcut")
        loadMasterData()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Auto-load master data when component mounts
  useEffect(() => {
    loadMasterData()
  }, [])

  // Auto-refresh master data every 2 seconds to catch browser extension updates
  useEffect(() => {
    const interval = setInterval(async () => {
      if (masterData.length > 0) {
        console.log("🔄 Auto-refreshing master data...")
        
        // Store current data to compare
        const previousData = previousDataRef.current
        const previousSentCount = previousData.filter((row: any) => row.Email_Status === 'Sent').length
        const previousSavedCount = previousData.filter((row: any) => row.View_Status === 'Saved for later').length
        const previousEmailSentCount = previousData.filter((row: any) => row.View_Status === 'Email sent').length
        
        await loadMasterData()
        
        // Check if data changed after the load
        if (previousData.length > 0) {
          const currentSentCount = masterData.filter((row: any) => row.Email_Status === 'Sent').length
          const currentSavedCount = masterData.filter((row: any) => row.View_Status === 'Saved for later').length
          const currentEmailSentCount = masterData.filter((row: any) => row.View_Status === 'Email sent').length
          
          console.log(`📊 Data comparison:`, {
            previousSent: previousSentCount,
            currentSent: currentSentCount,
            previousSaved: previousSavedCount,
            currentSaved: currentSavedCount,
            previousEmailSent: previousEmailSentCount,
            currentEmailSent: currentEmailSentCount
          })
          
          if (currentSentCount > previousSentCount) {
            console.log(`✅ Email status updates detected: +${currentSentCount - previousSentCount}`)
            toast({
              title: "Data Updated",
              description: `Browser extension updated ${currentSentCount - previousSentCount} email status(es)`,
            })
          }
          
          if (currentSavedCount > previousSavedCount) {
            console.log(`✅ Saved for later updates detected: +${currentSavedCount - previousSavedCount}`)
            toast({
              title: "Data Updated",
              description: `Browser extension saved ${currentSavedCount - previousSavedCount} business(es) for later`,
            })
          }
          
          if (currentEmailSentCount > previousEmailSentCount) {
            console.log(`✅ Email sent view status updates detected: +${currentEmailSentCount - previousEmailSentCount}`)
            toast({
              title: "Data Updated",
              description: `Browser extension marked ${currentEmailSentCount - previousEmailSentCount} business(es) as email sent`,
            })
          }
        }
        
        // Update the ref with current data
        previousDataRef.current = [...masterData]
      }
    }, 2000) // Refresh every 2 seconds (temporarily faster for testing)

    return () => clearInterval(interval)
  }, [masterData.length])

  const addLog = (level: LogEntry["level"], message: string) => {
    const newLog: LogEntry = {
      timestamp: new Date().toLocaleTimeString(),
      level,
      message,
    }
    setLogs((prev) => [...prev, newLog])
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    const csvFiles = files.filter((file) => file.name.endsWith(".csv"))

    if (csvFiles.length === 0) {
      toast({
        title: "Invalid files",
        description: "Please select CSV files only",
        variant: "destructive",
      })
      return
    }

    setUploadedFiles((prev) => [...prev, ...csvFiles])
    addLog("info", `Uploaded ${csvFiles.length} CSV file(s): ${csvFiles.map((f) => f.name).join(", ")}`)

    setStats((prev) => ({
      ...prev,
      totalFiles: prev.totalFiles + csvFiles.length,
    }))
  }

  const processCSVFiles = async () => {
    if (uploadedFiles.length === 0) {
      toast({
        title: "No files",
        description: "Please upload CSV files first",
        variant: "destructive",
      })
      return
    }

    setIsProcessing(true)
    addLog("info", `Starting to process ${uploadedFiles.length} CSV files...`)

    try {
      const formData = new FormData()
      uploadedFiles.forEach((file) => formData.append("files", file))
      if (searchQuery) {
        formData.append("searchQuery", searchQuery)
      }

      addLog("info", "Sending files to processing API...")
      const response = await fetch("/api/process-csv", {
        method: "POST",
        body: formData,
      })

      const result = await response.json()

      if (result.success) {
        addLog("success", result.message)
        
        // Add detailed processing logs
        if (result.processingDetails && result.processingDetails.length > 0) {
          addLog("info", "=== Processing Details ===")
          result.processingDetails.forEach((detail: string) => {
            if (detail.includes('❌')) {
              addLog("error", detail)
            } else if (detail.includes('✓')) {
              addLog("success", detail)
            } else {
              addLog("info", detail)
            }
          })
        }
        
        // Add Python script output if available
        if (result.stdout) {
          addLog("info", "=== Python Script Output ===")
          const lines = result.stdout.split('\n')
          lines.forEach((line: string) => {
            if (line.trim() && !line.includes('Enter search query')) {
              if (line.includes('❌')) {
                addLog("error", line)
              } else if (line.includes('✓')) {
                addLog("success", line)
              } else if (line.includes('===')) {
                addLog("info", line)
              } else {
                addLog("info", line)
              }
            }
          })
        }
        
        setStats((prev) => ({
          ...prev,
          processedFiles: prev.processedFiles + result.filesProcessed,
          totalRecords: prev.totalRecords + result.recordsAdded,
          duplicatesSkipped: prev.duplicatesSkipped + result.duplicatesSkipped,
        }))
        setUploadedFiles([])
        
        toast({
          title: "Processing complete",
          description: `Processed ${result.filesProcessed} files, added ${result.recordsAdded} records`,
        })
      } else {
        addLog("error", result.error || "Failed to process CSV files")
        toast({
          title: "Processing failed",
          description: result.error || "Failed to process CSV files",
          variant: "destructive",
        })
      }
    } catch (error) {
      addLog("error", `Error processing CSV files: ${error}`)
      toast({
        title: "Processing failed",
        description: "Failed to process CSV files",
        variant: "destructive",
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const extractEmails = async () => {
    setIsProcessing(true)
    addLog("info", "🔍 Starting email extraction from websites...")

    try {
      const response = await fetch("/api/extract-emails", {
        method: "POST",
      })

      const result = await response.json()

      if (result.success) {
        addLog("success", result.message)
        
        // Add detailed processing logs
        if (result.processingDetails && result.processingDetails.length > 0) {
          addLog("info", "=== Email Extraction Details ===")
          result.processingDetails.forEach((detail: string) => {
            if (detail.includes('Found email:')) {
              addLog("success", detail)
            } else if (detail.includes('No email found')) {
              addLog("warning", detail)
            } else {
              addLog("info", detail)
            }
          })
        }
        
        // Add Python script output if available
        if (result.stdout) {
          addLog("info", "=== Email Extraction Script Output ===")
          const lines = result.stdout.split('\n')
          lines.forEach((line: string) => {
            if (line.trim() && !line.includes('Enter search query')) {
              if (line.includes('Found email:')) {
                addLog("success", line)
              } else if (line.includes('No email found')) {
                addLog("warning", line)
              } else if (line.includes('===')) {
                addLog("info", line)
              } else {
                addLog("info", line)
              }
            }
          })
        }
        
        setStats((prev) => ({
          ...prev,
          recordsWithEmails: prev.recordsWithEmails + result.emailsFound,
        }))

        // Check if CSV was updated
        if (result.csvUpdated) {
          addLog("success", "✓ CSV file was updated with new emails")
        } else {
          addLog("warning", "⚠️ CSV file was not updated - emails may not be visible")
        }
        
        // Refresh the data to show the new emails
        addLog("info", "Refreshing data to show extracted emails...")
        await loadMasterData()

        toast({
          title: "Email extraction complete",
          description: `Found ${result.emailsFound} new email addresses`,
        })
      } else {
        addLog("error", result.error || "Failed to extract emails")
        toast({
          title: "Email extraction failed",
          description: result.error || "Failed to extract emails",
          variant: "destructive",
        })
      }
    } catch (error) {
      addLog("error", `Error extracting emails: ${error}`)
      toast({
        title: "Email extraction failed",
        description: "Failed to extract emails",
        variant: "destructive",
      })
    } finally {
      setIsProcessing(false)
    }
  }

  const sendEmails = async () => {
    if (stats.recordsWithEmails === 0) {
      toast({
        title: "No emails available",
        description: "Please extract emails first",
        variant: "destructive",
      })
      return
    }

    setIsProcessing(true)
    addLog("info", "📧 Starting email sending process...")

    try {
      // Get records with valid emails that haven't been sent yet
      const recordsWithEmails = masterData.filter(row => {
        const email = row.Email && row.Email.trim()
        if (!email || email === '') return false
        
        // Filter out invalid emails
        const invalidPatterns = [
          'core-js', 'bundle', 'cdn', 'jsdelivr', 'unpkg', 'npm',
          'webpack', 'babel', 'polyfill', 'runtime', 'vendor',
          'example.com', 'test.com', 'localhost', '127.0.0.1',
          'webpack-dev-server', 'hot-update', 'chunk', 'sentry.io',
          'ingest.sentry.io', 'o33994.ingest.sentry.io'
        ]
        
        const isInvalid = invalidPatterns.some(pattern => 
          email.toLowerCase().includes(pattern.toLowerCase())
        )
        
        return !isInvalid && (!row.Email_Status || row.Email_Status === '')
      })
      
      const emailsToSend = Math.min(10, recordsWithEmails.length)
      addLog("info", `Found ${recordsWithEmails.length} records with emails to send`)
      addLog("info", `Will process ${emailsToSend} emails`)
      
      // Debug: Show the first few records that will be processed
      addLog("info", "First 3 records to be processed:")
      recordsWithEmails.slice(0, 3).forEach((record, index) => {
        addLog("info", `  ${index + 1}. ${record.Name} - ${record.Email}`)
      })
      
      // Debug: Show all records with emails and their status
      addLog("info", "All records with emails:")
      masterData.forEach((record, index) => {
        if (record.Email && record.Email.trim() !== '') {
          addLog("info", `  ${index + 1}. ${record.Name} - ${record.Email} - Status: ${record.Email_Status || 'Not Sent'}`)
        }
      })

      // Process one email at a time
      for (let i = 0; i < emailsToSend; i++) {
        const record = recordsWithEmails[i]
        const recordId = record.id
        
        addLog("info", `Processing email ${i + 1}/${emailsToSend}: ${record.Name} (${record.Email})`)
        addLog("info", `Record ID: ${recordId}, Row index: ${i}`)
        
        // Open Gmail compose window first
        const emailBody = `Hello!

I came across your ${record.Profession} website and really admire the work you're doing having worked with ${record.Profession}'s myself. I'm a web developer from Ayrshire and decided to make you a new website for my portfolio! Am I okay to send it across to you? Can check out my previous work here!

https://connorsdesignsolutions.com/

If you like it you can keep it! otherwise I'll just throw it away- no problem :) 

Regards,
Connor`
        
        const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(record.Email)}&su=${encodeURIComponent('Website question')}&body=${encodeURIComponent(emailBody)}`
        
        // Open the Gmail compose window
        const emailWindow = window.open(gmailComposeUrl, '_blank')
        
        if (emailWindow) {
          addLog("success", `Opened Gmail compose window for ${record.Name}`)
          
          // Update email status to "Sending" after successful window open
          try {
            const response = await fetch('/api/update-email-status', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                recordId: recordId,
                emailStatus: 'Sending'
              })
            })
            
            if (response.ok) {
              addLog("success", `Updated record ${recordId} status to "Sending"`)
            } else {
              addLog("warning", `Failed to update status for record ${recordId}`)
            }
          } catch (error) {
            addLog("warning", `Could not update status for record ${recordId}: ${error}`)
          }
          
          // Wait for user to send the email before continuing
          addLog("info", `Please send the email for ${record.Name}, then click "Continue" to process the next email`)
          
          // Create a promise that resolves when user clicks continue
          await new Promise((resolve) => {
            // Add a continue button to the logs
            const continueButton = document.createElement('button')
            continueButton.textContent = 'Continue to Next Email'
            continueButton.className = 'ml-2 px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600'
            continueButton.onclick = () => {
              addLog("info", `Continuing to next email...`)
              resolve(null)
            }
            
            // Add the button to the log area
            const logArea = document.querySelector('.space-y-1')
            if (logArea) {
              logArea.appendChild(continueButton)
            }
          })
          
        } else {
          addLog("error", `Failed to open Gmail window for ${record.Name}`)
        }
      }

      addLog("success", `✓ Opened ${emailsToSend} Gmail compose windows`)
      addLog("info", "Please send the emails manually and update status to 'Sent' or 'Failed'")
      addLog("info", "You can manually update email status using the ✓ and ✗ buttons in the Data View tab")

      // Refresh data to show updated statuses
      await loadMasterData()

      toast({
        title: "Email windows opened",
        description: `${emailsToSend} Gmail compose windows have been opened`,
      })
    } catch (error) {
      addLog("error", `Error sending emails: ${error}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const toggleFileWatcher = () => {
    setIsWatching(!isWatching)
    if (!isWatching) {
      addLog("info", "🔍 File watcher started - monitoring for new CSV files")
      toast({
        title: "File watcher started",
        description: "Now monitoring for new CSV files",
      })
    } else {
      addLog("info", "⏹️ File watcher stopped")
      toast({
        title: "File watcher stopped",
        description: "No longer monitoring for new files",
      })
    }
  }

  const clearLogs = () => {
    setLogs([])
    addLog("info", "Debug log cleared")
  }

  const removeFile = (index: number) => {
    const removedFile = uploadedFiles[index]
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index))
    addLog("info", `Removed file: ${removedFile.name}`)
    setStats((prev) => ({
      ...prev,
      totalFiles: prev.totalFiles - 1,
    }))
  }

  const refreshFolder = async () => {
    addLog("info", "🔍 Checking folder for new CSV files...")

    try {
      // Simulate checking the folder for CSV files
      await new Promise((resolve) => setTimeout(resolve, 1000))

      // Simulate finding new CSV files in the folder
      const foundFiles = ["google_search_results.csv", "yelp_businesses.csv", "local_directory.csv"].filter(
        () => Math.random() > 0.6,
      ) // Randomly simulate finding files

      if (foundFiles.length > 0) {
        // Create mock File objects for the found files
        const mockFiles = foundFiles.map((filename) => {
          const mockFile = new File(["mock,csv,content"], filename, { type: "text/csv" })
          return mockFile
        })

        // Add found files to upload queue
        setUploadedFiles((prev) => {
          // Filter out duplicates
          const existingNames = prev.map((f) => f.name)
          const newFiles = mockFiles.filter((f) => !existingNames.includes(f.name))
          return [...prev, ...newFiles]
        })

        setStats((prev) => ({
          ...prev,
          totalFiles: prev.totalFiles + foundFiles.length,
        }))

        addLog("success", `✓ Found ${foundFiles.length} new CSV files: ${foundFiles.join(", ")}`)

        toast({
          title: "Files found",
          description: `Added ${foundFiles.length} CSV files from folder`,
        })
      } else {
        addLog("info", "No new CSV files found in folder")

        toast({
          title: "No new files",
          description: "No new CSV files found in the folder",
        })
      }
    } catch (error) {
      addLog("error", `Error checking folder: ${error}`)
      toast({
        title: "Refresh failed",
        description: "Failed to check folder for files",
        variant: "destructive",
      })
    }
  }

  const openMasterFile = () => {
    addLog("info", "Opening master Excel file...")
    
    // Try to open the file in a new window/tab
    // This will trigger the browser to open it with the default application
    const link = document.createElement('a')
    link.href = '/master_businesses.xlsx'
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.click()
    
    toast({
      title: "Master file",
      description: "Opening master Excel file in default application",
    })
  }

  const getLogColor = (level: LogEntry["level"]) => {
    switch (level) {
      case "success":
        return "text-green-600"
      case "warning":
        return "text-yellow-600"
      case "error":
        return "text-red-600"
      default:
        return "text-gray-600"
    }
  }

  const loadCompaniesWithoutWebsites = async () => {
    addLog("info", "Loading companies without websites from master file...")

    try {
      // Simulate loading data from master file
      await new Promise((resolve) => setTimeout(resolve, 1000))

      // Mock data for companies without websites
      const mockCompanies = [
        {
          id: 1,
          name: "Aberdeen Wellness Center",
          profession: "Naturopathic Doctor",
          phone: "+44 1224 123456",
          searchQuery: "Aberdeen naturopathic doctor",
          callStatus: "not_called",
          dateAdded: "2024-01-15",
          notes: "",
        },
        {
          id: 2,
          name: "Highland Health Clinic",
          profession: "Alternative Medicine",
          phone: "+44 1224 234567",
          searchQuery: "Aberdeen alternative medicine",
          callStatus: "called",
          dateAdded: "2024-01-14",
          notes: "Spoke with receptionist, interested in website",
        },
        {
          id: 3,
          name: "Natural Healing Practice",
          profession: "Holistic Therapist",
          phone: "+44 1224 345678",
          searchQuery: "Aberdeen holistic therapy",
          callStatus: "voicemail",
          dateAdded: "2024-01-13",
          notes: "Left voicemail, waiting for callback",
        },
        {
          id: 4,
          name: "Granite City Wellness",
          profession: "Naturopathic Doctor",
          phone: "+44 1224 456789",
          searchQuery: "Aberdeen naturopathic doctor",
          callStatus: "no_answer",
          dateAdded: "2024-01-12",
          notes: "No answer, try again later",
        },
        {
          id: 5,
          name: "Scottish Natural Health",
          profession: "Herbalist",
          phone: "+44 1224 567890",
          searchQuery: "Aberdeen herbalist",
          callStatus: "not_called",
          dateAdded: "2024-01-11",
          notes: "",
        },
      ]

      setCompaniesWithoutWebsites(mockCompanies)
      addLog("success", `✓ Loaded ${mockCompanies.length} companies without websites`)

      toast({
        title: "Data loaded",
        description: `Found ${mockCompanies.length} companies without websites`,
      })
    } catch (error) {
      addLog("error", `Error loading companies: ${error}`)
      toast({
        title: "Load failed",
        description: "Failed to load companies from master file",
        variant: "destructive",
      })
    }
  }

  const updateCallStatus = (companyId: number, newStatus: string, notes?: string) => {
    setCompaniesWithoutWebsites((prev) =>
      prev.map((company) =>
        company.id === companyId ? { ...company, callStatus: newStatus, notes: notes || company.notes } : company,
      ),
    )

    const company = companiesWithoutWebsites.find((c) => c.id === companyId)
    if (company) {
      addLog("info", `Updated call status for ${company.name}: ${newStatus}`)
    }
  }

  const getFilteredCompanies = () => {
    let filtered = companiesWithoutWebsites

    // Apply status filter
    if (callFilter !== "all") {
      filtered = filtered.filter((company) => company.callStatus === callFilter)
    }

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (company) =>
          company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          company.profession.toLowerCase().includes(searchTerm.toLowerCase()) ||
          company.phone.includes(searchTerm),
      )
    }

    return filtered
  }

  const getCallStats = () => {
    const total = companiesWithoutWebsites.length
    const notCalled = companiesWithoutWebsites.filter((c) => c.callStatus === "not_called").length
    const called = companiesWithoutWebsites.filter((c) => c.callStatus === "called").length
    const voicemail = companiesWithoutWebsites.filter((c) => c.callStatus === "voicemail").length
    const noAnswer = companiesWithoutWebsites.filter((c) => c.callStatus === "no_answer").length

    return { total, notCalled, called, voicemail, noAnswer }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "called":
        return "bg-green-100 text-green-800"
      case "voicemail":
        return "bg-yellow-100 text-yellow-800"
      case "no_answer":
        return "bg-orange-100 text-orange-800"
      case "not_called":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "called":
        return "Called"
      case "voicemail":
        return "Voicemail"
      case "no_answer":
        return "No Answer"
      case "not_called":
        return "Not Called"
      default:
        return "Unknown"
    }
  }

  const loadMasterData = async () => {
    setIsRefreshing(true)
    addLog("info", "Loading master businesses data...")

    try {
      // Add cache-busting parameter to ensure fresh data
      const timestamp = new Date().getTime()
      const response = await fetch(`/api/load-master-data?t=${timestamp}`, {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      })
      const result = await response.json()
      
      console.log("API response:", result)

      if (!result.success) {
        addLog("error", result.error || "Failed to load master data")
        toast({
          title: "Error",
          description: result.error || "Failed to load master data",
          variant: "destructive",
        })
        setIsRefreshing(false)
        return
      }

      console.log("Setting master data:", result.data)
      setMasterData(result.data)
      setFilteredData(result.data)
      setLastDataUpdate(new Date())
      previousDataRef.current = [...result.data]
      
      // Update stats with actual data
      const recordsWithEmails = result.data.filter((row: any) => row.Email && row.Email.trim() !== '').length
      setStats(prev => ({
        ...prev,
        totalRecords: result.totalRecords,
        recordsWithEmails: recordsWithEmails
      }))
      
      // Set default visible columns (Search_Query first, then Name, Website, Email, and View_Status)
      if (result.data.length > 0) {
        const defaultColumns = ['Search_Query', 'Name', 'Website', 'Email', 'View_Status']
        const availableColumns = Object.keys(result.data[0]).filter(key => key !== 'id')
        const columnsToShow = defaultColumns.filter(col => availableColumns.includes(col))
        setSelectedColumns(columnsToShow)
      }
      
      addLog("success", `Loaded ${result.totalRecords} records from master file`)
      addLog("info", `Found ${recordsWithEmails} records with emails`)
      
      toast({
        title: "Success",
        description: `Loaded ${result.totalRecords} records from master file`,
      })
    } catch (error) {
      console.error("Error loading master data:", error)
      addLog("error", "Failed to load master data")
      toast({
        title: "Error",
        description: "Failed to load master data",
        variant: "destructive",
      })
    } finally {
      setIsRefreshing(false)
    }
  }

  // Refresh function that can be called after updates
  const refreshMasterData = async () => {
    await loadMasterData()
  }

  const exportToCSV = () => {
    if (filteredData.length === 0) {
      toast({
        title: "No data",
        description: "No data available to export",
        variant: "destructive",
      })
      return
    }

    // Create CSV content
    const headers = selectedColumns.join(",")
    const rows = filteredData.map((row) => selectedColumns.map((col) => `"${row[col] || ""}"`).join(",")).join("\n")

    const csvContent = `${headers}\n${rows}`

    // Create and download file
    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `master_businesses_export_${new Date().toISOString().split("T")[0]}.csv`
    a.click()
    window.URL.revokeObjectURL(url)

    addLog("success", `✓ Exported ${filteredData.length} records to CSV`)
    toast({
      title: "Export complete",
      description: `Exported ${filteredData.length} records to CSV file`,
    })
  }

  const handleSort = (column: string) => {
    const direction = sortColumn === column && sortDirection === "asc" ? "desc" : "asc"
    setSortColumn(column)
    setSortDirection(direction)

    const sorted = [...filteredData].sort((a, b) => {
      const aVal = a[column] || ""
      const bVal = b[column] || ""

      if (direction === "asc") {
        return aVal.toString().localeCompare(bVal.toString())
      } else {
        return bVal.toString().localeCompare(aVal.toString())
      }
    })

    setFilteredData(sorted)
    setCurrentPage(1)
  }

  const handleSearch = (searchTerm: string) => {
    setDataSearchTerm(searchTerm)

    if (!searchTerm) {
      setFilteredData(masterData)
    } else {
      const filtered = masterData.filter((row) =>
        Object.values(row).some((value) => value?.toString().toLowerCase().includes(searchTerm.toLowerCase())),
      )
      setFilteredData(filtered)
    }
    setCurrentPage(1)
  }

  const toggleColumn = (column: string) => {
    setSelectedColumns((prev) => (prev.includes(column) ? prev.filter((col) => col !== column) : [...prev, column]))
  }

  const updateEmailStatus = async (recordName: string, emailStatus: string) => {
    try {
      const response = await fetch('/api/update-email-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recordName: recordName,
          emailStatus: emailStatus
        })
      })
      
      if (response.ok) {
        addLog("success", `Updated record "${recordName}" email status to: ${emailStatus}`)
        // Refresh data to show updated status
        await loadMasterData()
        toast({
          title: "Status updated",
          description: `Email status updated to: ${emailStatus}`,
        })
      } else {
        addLog("error", `Failed to update email status for record "${recordName}"`)
        toast({
          title: "Error",
          description: "Failed to update email status",
          variant: "destructive",
        })
      }
    } catch (error) {
      addLog("error", `Error updating email status: ${error}`)
      toast({
        title: "Error",
        description: "Failed to update email status",
        variant: "destructive",
      })
    }
  }

  // Function to refresh data after view status updates from browser extension
  const refreshAfterViewStatusUpdate = async () => {
    addLog("info", "Refreshing data after view status update...")
    await loadMasterData()
  }

  const startWebsiteBrowsing = () => {
    // Get all records with websites
    const recordsWithWebsites = masterData.filter(row => 
      row.Website && row.Website.trim() !== '' && row.Website !== 'http://' && row.Website !== 'https://'
    )
    
    if (recordsWithWebsites.length === 0) {
      toast({
        title: "No websites found",
        description: "No records with valid websites to browse",
        variant: "destructive",
      })
      return
    }
    
    setWebsitesToBrowse(recordsWithWebsites)
    setCurrentWebsiteIndex(0)
    addLog("info", `Started browsing ${recordsWithWebsites.length} websites`)
  }

  const navigateWebsite = (direction: 'prev' | 'next') => {
    if (websitesToBrowse.length === 0) return
    
    let newIndex = currentWebsiteIndex
    if (direction === 'prev') {
      newIndex = currentWebsiteIndex > 0 ? currentWebsiteIndex - 1 : websitesToBrowse.length - 1
    } else {
      newIndex = currentWebsiteIndex < websitesToBrowse.length - 1 ? currentWebsiteIndex + 1 : 0
    }
    
    setCurrentWebsiteIndex(newIndex)
  }

  const openCurrentWebsiteEmail = () => {
    if (websitesToBrowse.length === 0 || currentWebsiteIndex >= websitesToBrowse.length) return
    
    const currentRecord = websitesToBrowse[currentWebsiteIndex]
    
    if (!currentRecord.Email || currentRecord.Email.trim() === '') {
      toast({
        title: "No email available",
        description: "This contact doesn't have an email address",
        variant: "destructive",
      })
      return
    }
    
    // Create email body
    const emailBody = `Hello!

I came across your ${currentRecord.Profession} website and really admire the work you're doing having worked with ${currentRecord.Profession}'s myself. I'm a web developer from Ayrshire and decided to make you a new website for my portfolio! Am I okay to send it across to you? Can check out my previous work here!

https://connorsdesignsolutions.com/

If you like it you can keep it! otherwise I'll just throw it away- no problem :) 

Regards,
Connor`
    
    const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(currentRecord.Email)}&su=${encodeURIComponent('Website question')}&body=${encodeURIComponent(emailBody)}`
    
    const emailWindow = window.open(gmailComposeUrl, '_blank')
    
    if (emailWindow) {
      addLog("success", `Opened Gmail compose for ${currentRecord.Name}`)
    } else {
      addLog("error", `Failed to open Gmail for ${currentRecord.Name}`)
    }
  }

  const getPaginatedData = () => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredData.slice(startIndex, endIndex)
  }

  const getTotalPages = () => {
    return Math.ceil(filteredData.length / itemsPerPage)
  }

  // Check if a record was recently updated (within last 30 seconds)
  const isRecentlyUpdated = (record: any) => {
    if (!lastDataUpdate) return false
    const now = new Date()
    const timeDiff = now.getTime() - lastDataUpdate.getTime()
    return timeDiff < 30000 // 30 seconds
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">CSV Processor GUI</h1>
          <p className="text-gray-600 mt-2">Process CSV files, extract emails, and manage your business database</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-blue-600">{stats.totalFiles}</div>
              <div className="text-sm text-gray-600">Total Files</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-green-600">{stats.processedFiles}</div>
              <div className="text-sm text-gray-600">Processed</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-purple-600">{stats.totalRecords}</div>
              <div className="text-sm text-gray-600">Total Records</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-orange-600">{stats.recordsWithEmails}</div>
              <div className="text-sm text-gray-600">With Emails</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-red-600">{stats.emailsSent}</div>
              <div className="text-sm text-gray-600">Emails Sent</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-gray-600">{stats.duplicatesSkipped}</div>
              <div className="text-sm text-gray-600">Duplicates</div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Main Controls */}
          <div className="space-y-6">
            <Tabs defaultValue="upload" className="w-full">
              <TabsList className="grid w-full grid-cols-7">
                <TabsTrigger value="upload">Upload & Process</TabsTrigger>
                <TabsTrigger value="data">Data View</TabsTrigger>
                <TabsTrigger value="calls">Phone Calls</TabsTrigger>
                <TabsTrigger value="saved">Saved for Later</TabsTrigger>
                <TabsTrigger value="leads">Potential Leads</TabsTrigger>
                <TabsTrigger value="debug">Debug Log</TabsTrigger>
                <TabsTrigger value="settings">Settings</TabsTrigger>
              </TabsList>

              <TabsContent value="upload" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Upload className="h-5 w-5" />
                      Upload & Process CSV Files
                    </CardTitle>
                    <CardDescription>Upload CSV files and process them into the master database</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Search Query (Optional)</label>
                      <Input
                        placeholder="e.g., Aberdeen naturopathic doctor"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>

                    <div className="space-y-4">
                      <div className="flex gap-2">
                        <Button onClick={() => fileInputRef.current?.click()} variant="outline" className="flex-1">
                          <Upload className="h-4 w-4 mr-2" />
                          Select Files
                        </Button>
                        <Button onClick={refreshFolder} variant="outline" disabled={isProcessing}>
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Refresh Folder
                        </Button>
                      </div>

                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept=".csv"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                        <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600 mb-2">Drop CSV files here or use the buttons above</p>
                        <p className="text-sm text-gray-500">
                          Click "Refresh Folder" to check for new CSV files in the working directory
                        </p>
                      </div>
                    </div>

                    {uploadedFiles.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="font-medium">Uploaded Files:</h4>
                        {uploadedFiles.map((file, index) => (
                          <div key={index} className="flex items-center justify-between p-2 bg-gray-100 rounded">
                            <span className="text-sm">{file.name}</span>
                            <Button size="sm" variant="ghost" onClick={() => removeFile(index)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Processing Controls */}
                    <div className="border-t pt-4">
                      <div className="flex gap-2">
                        <Button
                          onClick={processCSVFiles}
                          disabled={isProcessing || uploadedFiles.length === 0}
                          className="flex-1"
                        >
                          <Play className="h-4 w-4 mr-2" />
                          Process CSV Files
                        </Button>
                        <Button variant="outline" onClick={openMasterFile}>
                          <Eye className="h-4 w-4 mr-2" />
                          View Master File
                        </Button>
                      </div>

                      {stats.processedFiles > 0 && (
                        <div className="space-y-2 mt-4">
                          <div className="flex justify-between text-sm">
                            <span>Processing Progress</span>
                            <span>
                              {stats.processedFiles}/{stats.totalFiles}
                            </span>
                          </div>
                          <Progress value={(stats.processedFiles / stats.totalFiles) * 100} />
                        </div>
                      )}

                      <div className="flex items-center justify-between p-3 bg-blue-50 rounded mt-4">
                        <div>
                          <p className="font-medium">File Watcher</p>
                          <p className="text-sm text-gray-600">Automatically process new CSV files</p>
                        </div>
                        <Button variant={isWatching ? "destructive" : "default"} onClick={toggleFileWatcher}>
                          {isWatching ? <Pause className="h-4 w-4 mr-2" /> : <Play className="h-4 w-4 mr-2" />}
                          {isWatching ? "Stop Watching" : "Start Watching"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>





              <TabsContent value="calls" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Phone className="h-5 w-5" />
                      Phone Call Management
                    </CardTitle>
                    <CardDescription>Follow up with companies that don't have websites</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex gap-2">
                      <Button onClick={loadCompaniesWithoutWebsites} disabled={isProcessing} variant="outline">
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Load Companies
                      </Button>
                      <div className="flex-1" />
                      <Input
                        placeholder="Search companies..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="max-w-xs"
                      />
                    </div>

                    {/* Call Statistics */}
                    {companiesWithoutWebsites.length > 0 && (
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                        <div className="p-3 bg-blue-50 rounded text-center">
                          <div className="text-lg font-bold text-blue-600">{getCallStats().total}</div>
                          <div className="text-xs text-blue-600">Total</div>
                        </div>
                        <div className="p-3 bg-gray-50 rounded text-center">
                          <div className="text-lg font-bold text-gray-600">{getCallStats().notCalled}</div>
                          <div className="text-xs text-gray-600">Not Called</div>
                        </div>
                        <div className="p-3 bg-green-50 rounded text-center">
                          <div className="text-lg font-bold text-green-600">{getCallStats().called}</div>
                          <div className="text-xs text-green-600">Called</div>
                        </div>
                        <div className="p-3 bg-yellow-50 rounded text-center">
                          <div className="text-lg font-bold text-yellow-600">{getCallStats().voicemail}</div>
                          <div className="text-xs text-yellow-600">Voicemail</div>
                        </div>
                        <div className="p-3 bg-orange-50 rounded text-center">
                          <div className="text-lg font-bold text-orange-600">{getCallStats().noAnswer}</div>
                          <div className="text-xs text-orange-600">No Answer</div>
                        </div>
                      </div>
                    )}

                    {/* Filter Buttons */}
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        size="sm"
                        variant={callFilter === "all" ? "default" : "outline"}
                        onClick={() => setCallFilter("all")}
                      >
                        All
                      </Button>
                      <Button
                        size="sm"
                        variant={callFilter === "not_called" ? "default" : "outline"}
                        onClick={() => setCallFilter("not_called")}
                      >
                        Not Called
                      </Button>
                      <Button
                        size="sm"
                        variant={callFilter === "called" ? "default" : "outline"}
                        onClick={() => setCallFilter("called")}
                      >
                        Called
                      </Button>
                      <Button
                        size="sm"
                        variant={callFilter === "voicemail" ? "default" : "outline"}
                        onClick={() => setCallFilter("voicemail")}
                      >
                        Voicemail
                      </Button>
                      <Button
                        size="sm"
                        variant={callFilter === "no_answer" ? "default" : "outline"}
                        onClick={() => setCallFilter("no_answer")}
                      >
                        No Answer
                      </Button>
                    </div>

                    {/* Companies List */}
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {getFilteredCompanies().length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                          {companiesWithoutWebsites.length === 0 ? (
                            <div>
                              <p>No companies loaded yet.</p>
                              <p className="text-sm">Click "Load Companies" to get started.</p>
                            </div>
                          ) : (
                            <p>No companies match the current filter.</p>
                          )}
                        </div>
                      ) : (
                        getFilteredCompanies().map((company) => (
                          <Card key={company.id} className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <h4 className="font-medium">{company.name}</h4>
                                  <Badge className={getStatusColor(company.callStatus)}>
                                    {getStatusLabel(company.callStatus)}
                                  </Badge>
                                </div>
                                <p className="text-sm text-gray-600">{company.profession}</p>
                                <p className="text-sm font-mono text-blue-600">{company.phone}</p>
                                {company.notes && <p className="text-xs text-gray-500 mt-1 italic">{company.notes}</p>}
                              </div>
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant={company.callStatus === "called" ? "default" : "outline"}
                                  onClick={() => updateCallStatus(company.id, "called")}
                                >
                                  Called
                                </Button>
                                <Button
                                  size="sm"
                                  variant={company.callStatus === "voicemail" ? "default" : "outline"}
                                  onClick={() => updateCallStatus(company.id, "voicemail")}
                                >
                                  Voicemail
                                </Button>
                                <Button
                                  size="sm"
                                  variant={company.callStatus === "no_answer" ? "default" : "outline"}
                                  onClick={() => updateCallStatus(company.id, "no_answer")}
                                >
                                  No Answer
                                </Button>
                              </div>
                            </div>
                          </Card>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="debug" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Debug Log
                    </CardTitle>
                    <CardDescription>View processing logs and system status</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={clearLogs}>
                          Clear Logs
                        </Button>
                      </div>
                      <div className="flex gap-4 text-sm">
                        <div className="flex items-center gap-2">
                          <span>Processing:</span>
                          <Badge variant={isProcessing ? "default" : "secondary"}>
                            {isProcessing ? "Active" : "Idle"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <span>File Watcher:</span>
                          <Badge variant={isWatching ? "default" : "secondary"}>
                            {isWatching ? "Watching" : "Stopped"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <span>Files Queued:</span>
                          <Badge variant="outline">{uploadedFiles.length}</Badge>
                        </div>
                      </div>
                    </div>

                    <div className="border rounded-lg overflow-hidden">
                      <ScrollArea className="h-[500px] p-4">
                        <div className="space-y-1">
                          {logs.length === 0 ? (
                            <p className="text-gray-500 text-sm">No logs yet. Start by uploading CSV files.</p>
                          ) : (
                            logs.map((log, index) => (
                              <div key={index} className="text-xs font-mono">
                                <span className="text-gray-400">[{log.timestamp}]</span>
                                <span className={`ml-2 ${getLogColor(log.level)}`}>{log.message}</span>
                              </div>
                            ))
                          )}
                          <div ref={logEndRef} />
                        </div>
                      </ScrollArea>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="data" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Master Businesses Data
                    </CardTitle>
                    <CardDescription>View and manage your master businesses database</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Auto-load data when tab is opened */}
                    {masterData.length === 0 && (
                      <div className="text-center py-8">
                        <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600 mb-4">No data loaded yet</p>
                        <Button onClick={loadMasterData} disabled={isProcessing}>
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Load Data
                        </Button>
                      </div>
                    )}

                    {/* Controls */}
                    {masterData.length > 0 && (
                      <div className="space-y-4">
                        <div className="flex gap-2 items-center flex-wrap">
                          <Button onClick={loadMasterData} disabled={isProcessing || isRefreshing} variant="outline">
                            <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                            {isRefreshing ? 'Refreshing...' : 'Refresh Data'}
                          </Button>
                          {lastDataUpdate && (
                            <span className="text-xs text-gray-500">
                              Last updated: {lastDataUpdate.toLocaleTimeString()}
                            </span>
                          )}
                          <Button onClick={exportToCSV} disabled={filteredData.length === 0} variant="outline">
                            <Download className="h-4 w-4 mr-2" />
                            Export CSV
                          </Button>
                          <div className="flex-1" />
                          <Input
                            placeholder="Search all data..."
                            value={dataSearchTerm}
                            onChange={(e) => handleSearch(e.target.value)}
                            className="max-w-xs"
                          />
                        </div>
                        
                        {/* Email Management */}
                        <div className="border-t pt-4">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-medium">Email Management</h4>
                            <div className="flex gap-2 text-sm text-gray-600">
                              <span>Emails: {stats.recordsWithEmails}</span>
                              <span>Sent: {stats.emailsSent}</span>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button onClick={extractEmails} disabled={isProcessing} variant="outline">
                              <Download className="h-4 w-4 mr-2" />
                              Extract Emails
                            </Button>
                            <Button onClick={sendEmails} disabled={isProcessing || masterData.filter((row: any) => row.Email && row.Email.trim() !== '').length === 0}>
                              <Mail className="h-4 w-4 mr-2" />
                              Send Emails
                            </Button>
                          </div>
                          
                          {/* Website Browsing */}
                          <div className="border-t pt-4 mt-4">
                            <div className="flex items-center justify-between mb-2">
                              <h4 className="font-medium">Website Browsing</h4>
                              <div className="flex gap-2 text-sm text-gray-600">
                                <span>Websites: {websitesToBrowse.length}</span>
                                <span>Current: {currentWebsiteIndex + 1}</span>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button onClick={startWebsiteBrowsing} disabled={isProcessing || masterData.length === 0} variant="outline">
                                <Eye className="h-4 w-4 mr-2" />
                                Start Browsing
                              </Button>
                            </div>
                            
                            {/* Website Browser Interface */}
                            {websitesToBrowse.length > 0 && (
                              <div className="border rounded-lg p-4 mt-4 bg-gray-50">
                                <div className="flex items-center justify-between mb-4">
                                  <div>
                                    <h5 className="font-medium text-lg">{websitesToBrowse[currentWebsiteIndex]?.Name}</h5>
                                    <p className="text-sm text-gray-600">{websitesToBrowse[currentWebsiteIndex]?.Profession}</p>
                                    <p className="text-sm text-blue-600">{websitesToBrowse[currentWebsiteIndex]?.Website}</p>
                                  </div>
                                  <div className="flex gap-2">
                                    <Button 
                                      onClick={() => navigateWebsite('prev')} 
                                      variant="outline" 
                                      size="sm"
                                    >
                                      ← Previous
                                    </Button>
                                    <Button 
                                      onClick={() => navigateWebsite('next')} 
                                      variant="outline" 
                                      size="sm"
                                    >
                                      Next →
                                    </Button>
                                  </div>
                                </div>
                                
                                <div className="flex gap-2">
                                  <Button 
                                    onClick={() => window.open(websitesToBrowse[currentWebsiteIndex]?.Website, '_blank')}
                                    variant="outline"
                                    className="flex-1"
                                  >
                                    <Eye className="h-4 w-4 mr-2" />
                                    Open Website
                                  </Button>
                                  <Button 
                                    onClick={openCurrentWebsiteEmail}
                                    disabled={!websitesToBrowse[currentWebsiteIndex]?.Email}
                                    className="flex-1"
                                  >
                                    <Mail className="h-4 w-4 mr-2" />
                                    Send Email
                                  </Button>
                                </div>
                                
                                <div className="mt-2 text-xs text-gray-500">
                                  {currentWebsiteIndex + 1} of {websitesToBrowse.length} websites
                                </div>
                              </div>
                            )}
                          </div>
                          {stats.recordsWithEmails > 0 && (
                            <div className="space-y-2 mt-2">
                              <div className="flex justify-between text-sm">
                                <span>Email Progress</span>
                                <span>
                                  {stats.emailsSent}/{stats.recordsWithEmails}
                                </span>
                              </div>
                              <Progress value={(stats.emailsSent / stats.recordsWithEmails) * 100} />
                            </div>
                          )}
                          <div className="p-3 bg-yellow-50 rounded mt-2">
                            <p className="text-sm text-yellow-800">
                              <strong>Note:</strong> Emails will open in Gmail compose windows. Send them manually and the
                              system will track the progress.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Column Selection */}
                    {masterData.length > 0 && (
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Visible Columns:</label>
                        <div className="flex gap-2 flex-wrap">
                          {Object.keys(masterData[0] || {})
                            .filter((key) => key !== "id")
                            .map((column) => (
                              <Button
                                key={column}
                                size="sm"
                                variant={selectedColumns.includes(column) ? "default" : "outline"}
                                onClick={() => toggleColumn(column)}
                              >
                                {column.replace(/_/g, " ")}
                              </Button>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Data Stats */}
                    {masterData.length > 0 && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-50 rounded">
                        <div className="text-center">
                          <div className="text-lg font-bold text-blue-600">{masterData.length}</div>
                          <div className="text-sm text-gray-600">Total Records</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-bold text-green-600">{filteredData.length}</div>
                          <div className="text-sm text-gray-600">Filtered Results</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-bold text-orange-600">
                            {masterData.filter((row) => row.Has_Website === "Yes").length}
                          </div>
                          <div className="text-sm text-gray-600">With Websites</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-bold text-purple-600">
                            {masterData.filter((row) => row.Email && row.Email !== "").length}
                          </div>
                          <div className="text-sm text-gray-600">With Emails</div>
                        </div>
                      </div>
                    )}

                    {/* Debug Panel */}
                    {masterData.length > 0 && (
                      <div className="border rounded-lg p-4 bg-yellow-50">
                        <h4 className="font-medium text-yellow-800 mb-2">Debug Info</h4>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <span className="font-medium">Email Status:</span>
                            <div>Sent: {masterData.filter((row: any) => row.Email_Status === 'Sent').length}</div>
                            <div>Not Sent: {masterData.filter((row: any) => !row.Email_Status || row.Email_Status === '').length}</div>
                          </div>
                          <div>
                            <span className="font-medium">View Status:</span>
                            <div>Saved: {masterData.filter((row: any) => row.View_Status === 'Saved for later').length}</div>
                            <div>Unlikely: {masterData.filter((row: any) => row.View_Status === 'Unlikely').length}</div>
                            <div>Email sent: {masterData.filter((row: any) => row.View_Status === 'Email sent').length}</div>
                          </div>
                          <div>
                            <span className="font-medium">Auto-refresh:</span>
                            <div>Every 2 seconds</div>
                            <div>Last: {lastDataUpdate ? lastDataUpdate.toLocaleTimeString() : 'Never'}</div>
                          </div>
                          <div>
                            <span className="font-medium">Keyboard:</span>
                            <div>Ctrl+R to refresh</div>
                            <div>Status: {isRefreshing ? 'Refreshing...' : 'Ready'}</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Data Table */}
                    {filteredData.length > 0 ? (
                      <div className="space-y-4">
                        <div className="border rounded-lg overflow-hidden">
                          <div className="overflow-x-auto">
                            <table className="w-full">
                              <thead className="bg-gray-50">
                                <tr>
                                  {selectedColumns.map((column) => (
                                    <th
                                      key={column}
                                      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                                      onClick={() => handleSort(column)}
                                    >
                                      <div className="flex items-center gap-1">
                                        {column.replace(/_/g, " ")}
                                        {sortColumn === column && (
                                          <span className="text-blue-500">{sortDirection === "asc" ? "↑" : "↓"}</span>
                                        )}
                                      </div>
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="bg-white divide-y divide-gray-200">
                                {getPaginatedData().map((row, index) => (
                                  <tr 
                                    key={`${row.Name || 'row'}-${index}`} 
                                    className={`${index % 2 === 0 ? "bg-white" : "bg-gray-50"} ${
                                      isRecentlyUpdated(row) ? "ring-2 ring-green-200 bg-green-50" : ""
                                    }`}
                                  >
                                    {selectedColumns.map((column) => (
                                      <td key={`${row.Name || 'row'}-${index}-${column}`} className="px-4 py-3 text-sm">
                                        {column === "Website" && row[column] ? (
                                          <a
                                            href={row[column]}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-blue-600 hover:underline truncate block max-w-xs"
                                          >
                                            {row[column]}
                                          </a>
                                        ) : column === "Email" && row[column] ? (
                                          <a href={`mailto:${row[column]}`} className="text-blue-600 hover:underline">
                                            {row[column]}
                                          </a>
                                        ) : column === "Has_Website" ? (
                                          <Badge variant={row[column] === "Yes" ? "default" : "secondary"}>
                                            {row[column]}
                                          </Badge>
                                        ) : column === "Email_Status" ? (
                                          <div className="flex items-center gap-1">
                                            <Badge variant={
                                              row[column] === "Sent" ? "default" : 
                                              row[column] === "Sending" ? "secondary" :
                                              row[column] === "Failed" ? "destructive" : "outline"
                                            }>
                                              {row[column] || "Not Sent"}
                                            </Badge>
                                            {row.Email && row.Email.trim() !== '' && (
                                              <div className="flex gap-1">
                                                <Button
                                                  size="sm"
                                                  variant="outline"
                                                  onClick={() => updateEmailStatus(row.Name, "Sent")}
                                                  className="h-6 px-2 text-xs"
                                                >
                                                  ✓
                                                </Button>
                                                <Button
                                                  size="sm"
                                                  variant="outline"
                                                  onClick={() => updateEmailStatus(row.Name, "Failed")}
                                                  className="h-6 px-2 text-xs"
                                                >
                                                  ✗
                                                </Button>
                                              </div>
                                            )}
                                          </div>
                                        ) : column === "View_Status" ? (
                                          <Badge variant={
                                            row[column] === "Saved for later" ? "secondary" : 
                                            row[column] === "Unlikely" ? "destructive" :
                                            row[column] === "Email sent" ? "default" :
                                            "outline"
                                          }
                                          className={
                                            row[column] === "Saved for later" ? "bg-yellow-100 text-yellow-800 border-yellow-200" : 
                                            row[column] === "Email sent" ? "bg-green-500 text-white" : ""
                                          }>
                                            {row[column] || "Not Reviewed"}
                                          </Badge>
                                        ) : column === "Email_Sent" ? (
                                          <Badge variant={row[column] === "Yes" ? "default" : "outline"}>
                                            {row[column] || "No"}
                                          </Badge>
                                        ) : (
                                          <span className="truncate block max-w-xs" title={row[column]}>
                                            {row[column] || "-"}
                                          </span>
                                        )}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Pagination */}
                        {getTotalPages() > 1 && (
                          <div className="flex items-center justify-between">
                            <div className="text-sm text-gray-600">
                              Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                              {Math.min(currentPage * itemsPerPage, filteredData.length)} of {filteredData.length}{" "}
                              results
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                                disabled={currentPage === 1}
                              >
                                Previous
                              </Button>
                              <span className="px-3 py-1 text-sm">
                                Page {currentPage} of {getTotalPages()}
                              </span>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setCurrentPage((prev) => Math.min(getTotalPages(), prev + 1))}
                                disabled={currentPage === getTotalPages()}
                              >
                                Next
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : masterData.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                        <p>No data loaded yet.</p>
                        <p className="text-sm">Click "Load Data" to view your master businesses file.</p>
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <p>No results found for "{dataSearchTerm}"</p>
                        <p className="text-sm">Try adjusting your search terms.</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="saved" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Saved for Later
                    </CardTitle>
                    <CardDescription>Review businesses saved for later consideration</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Button onClick={loadMasterData} disabled={isProcessing} variant="outline" size="sm">
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Refresh
                      </Button>
                      {lastDataUpdate && (
                        <span className="text-xs text-gray-500">
                          Last updated: {lastDataUpdate.toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                    {masterData.filter((row: any) => row.View_Status === 'Saved for later').length > 0 ? (
                      <div className="space-y-4">
                        <div className="text-sm text-gray-600">
                          Found {masterData.filter((row: any) => row.View_Status === 'Saved for later').length} saved businesses
                        </div>
                        <div className="grid gap-4">
                          {masterData
                            .filter((row: any) => row.View_Status === 'Saved for later')
                            .map((row: any, index: number) => (
                              <div key={`saved-${row.Name || 'row'}-${index}`} className="border rounded-lg p-4 space-y-2">
                                <div className="font-medium">{row.Name}</div>
                                <div className="text-sm text-gray-600">{row.Profession}</div>
                                {row.Website && (
                                  <div className="text-sm">
                                    <a href={row.Website} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                                      {row.Website}
                                    </a>
                                  </div>
                                )}
                                {row.Email && (
                                  <div className="text-sm text-gray-600">{row.Email}</div>
                                )}
                              </div>
                            ))}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                        <p>No businesses saved for later yet</p>
                        <p className="text-sm">Use the browser extension to save businesses for later review</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="leads" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Potential Leads
                    </CardTitle>
                    <CardDescription>Track businesses where emails have been sent</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Button onClick={loadMasterData} disabled={isProcessing} variant="outline" size="sm">
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Refresh
                      </Button>
                      {lastDataUpdate && (
                        <span className="text-xs text-gray-500">
                          Last updated: {lastDataUpdate.toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                    {masterData.filter((row: any) => row.Email_Status === 'Sent').length > 0 ? (
                      <div className="space-y-4">
                        <div className="text-sm text-gray-600">
                          Found {masterData.filter((row: any) => row.Email_Status === 'Sent').length} businesses where emails have been sent
                        </div>
                        <div className="grid gap-4">
                          {masterData
                            .filter((row: any) => row.Email_Status === 'Sent')
                            .map((row: any, index: number) => (
                              <div key={`lead-${row.Name || 'row'}-${index}`} className="border rounded-lg p-4 space-y-2">
                                <div className="font-medium">{row.Name}</div>
                                <div className="text-sm text-gray-600">{row.Profession}</div>
                                {row.Website && (
                                  <div className="text-sm">
                                    <a href={row.Website} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                                      {row.Website}
                                    </a>
                                  </div>
                                )}
                                {row.Email && (
                                  <div className="text-sm text-gray-600">{row.Email}</div>
                                )}
                                <div className="text-sm text-green-600 font-medium">✓ Email Sent</div>
                              </div>
                            ))}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                        <p>No potential leads yet</p>
                        <p className="text-sm">Use the browser extension to mark emails as sent</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="settings" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Settings & Configuration</CardTitle>
                    <CardDescription>Configure processing options and file locations</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Master File Name</label>
                      <Input defaultValue="master_businesses.xlsx" />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Processed Files Folder</label>
                      <Input defaultValue="processed_csvs" />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Email Subject</label>
                      <Input defaultValue="Website question" />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">From Email</label>
                      <Input defaultValue="connor@connorsdesignsolutions.com" />
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  )
}
