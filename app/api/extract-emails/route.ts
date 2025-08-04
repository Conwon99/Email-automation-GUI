import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"
import path from "path"

const execAsync = promisify(exec)

export async function POST() {
  try {
    console.log("=== Email Extraction API Started ===")
    
    // Call the Python email extraction script
    const scriptPath = "scripts/extract_emails.py"
    
    console.log("Executing email extraction script:", scriptPath)
    
    const { stdout, stderr } = await execAsync(`python "${scriptPath}"`, {
      cwd: process.cwd(),
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    })

    console.log("=== Email Extraction Script Output ===")
    console.log("STDOUT:", stdout)
    if (stderr) {
      console.error("STDERR:", stderr)
    }

    // Parse the output to extract key information
    const lines = stdout.split('\n')
    let emailsFound = 0
    let recordsProcessed = 0
    let processingDetails = []

    for (const line of lines) {
      if (line.includes('Found') && line.includes('new email addresses')) {
        const match = line.match(/Found (\d+) new email addresses/)
        if (match) emailsFound = parseInt(match[1])
      }
      if (line.includes('records to process for email extraction')) {
        const match = line.match(/Found (\d+) records to process/)
        if (match) recordsProcessed = parseInt(match[1])
      }
      if (line.includes('Found email:') || line.includes('No email found') || line.includes('Processing:')) {
        processingDetails.push(line)
      }
    }

    console.log("Parsed results:", { emailsFound, recordsProcessed, processingDetails })

    // Check if CSV file was updated
    const fs = require('fs')
    const csvPath = path.join(process.cwd(), 'master_businesses.csv')
    let csvUpdated = false
    let csvContent = ''
    
    try {
      if (fs.existsSync(csvPath)) {
        csvContent = fs.readFileSync(csvPath, 'utf-8')
        const lines = csvContent.split('\n')
        const emailColumnIndex = lines[0].split(',').indexOf('Email')
        if (emailColumnIndex !== -1) {
          const emailsInCsv = lines.slice(1).filter(line => {
            const values = line.split(',')
            return values[emailColumnIndex] && values[emailColumnIndex].trim() !== ''
          }).length
          console.log(`CSV file contains ${emailsInCsv} records with emails`)
          csvUpdated = emailsInCsv > 0
        }
      }
    } catch (error) {
      console.error("Error checking CSV file:", error)
    }

    const results = {
      success: true,
      emailsFound: emailsFound,
      recordsProcessed: recordsProcessed,
      csvUpdated: csvUpdated,
      message: `Email extraction completed. Found ${emailsFound} new email addresses.`,
      stdout: stdout,
      stderr: stderr,
      processingDetails: processingDetails
    }

    return NextResponse.json(results)
  } catch (error) {
    console.error("Error in email extraction:", error)
    return NextResponse.json({ 
      success: false, 
      error: "Failed to extract emails" 
    }, { status: 500 })
  }
}
