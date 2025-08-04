import { type NextRequest, NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function POST(request: NextRequest) {
  try {
    console.log("=== CSV Processing API Started ===")
    
    const formData = await request.formData()
    const files = formData.getAll("files") as File[]
    const searchQuery = formData.get("searchQuery") as string

    console.log(`Received ${files.length} files for processing`)
    console.log(`Search query: "${searchQuery}"`)

    if (files.length === 0) {
      console.log("No files provided")
      return NextResponse.json({ success: false, error: "No files provided" }, { status: 400 })
    }

    // Save uploaded files to disk
    const savedFiles = []
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer())
      const filePath = path.join(process.cwd(), file.name)
      await fs.writeFile(filePath, buffer)
      savedFiles.push(filePath)
      console.log(`✓ Saved uploaded file: ${filePath} (${buffer.length} bytes)`)
    }

    // Call the Python CSV processor script with the uploaded files
    const scriptPath = path.join(process.cwd(), "scripts", "csv_processor.py")
    const searchQueryArg = searchQuery ? `"${searchQuery}"` : ""
    
    // Pass the uploaded files to the Python script
    const fileArgs = savedFiles.map(f => `"${f}"`).join(" ")
    const command = `python "${scriptPath}" ${searchQueryArg} ${fileArgs}`
    
    console.log("=== Executing Python Script ===")
    console.log("Script path:", scriptPath)
    console.log("Search query arg:", searchQueryArg)
    console.log("File arguments:", fileArgs)
    console.log("Full command:", command)
    
    const { stdout, stderr } = await execAsync(command, {
      cwd: process.cwd(),
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    })

    console.log("=== Python Script Output ===")
    console.log("STDOUT:", stdout)
    if (stderr) {
      console.error("STDERR:", stderr)
    }

    // Parse the Python output to extract key information
    const lines = stdout.split('\n')
    let recordsAdded = 0
    let duplicatesSkipped = 0
    let processingDetails = []

    for (const line of lines) {
      if (line.includes('Added') && line.includes('new unique records')) {
        const match = line.match(/Added (\d+) new unique records/)
        if (match) recordsAdded = parseInt(match[1])
      }
      if (line.includes('Skipped') && line.includes('duplicate records')) {
        const match = line.match(/Skipped (\d+) duplicate records/)
        if (match) duplicatesSkipped = parseInt(match[1])
      }
      if (line.includes('✓') || line.includes('❌') || line.includes('===')) {
        processingDetails.push(line)
      }
    }

    console.log("Parsed results:", { recordsAdded, duplicatesSkipped, processingDetails })

    // Clean up uploaded files
    for (const filePath of savedFiles) {
      try {
        await fs.unlink(filePath)
        console.log(`✓ Cleaned up: ${filePath}`)
      } catch (error) {
        console.error(`Failed to delete ${filePath}:`, error)
      }
    }

    const results = {
      success: true,
      filesProcessed: files.length,
      recordsAdded: recordsAdded,
      duplicatesSkipped: duplicatesSkipped,
      message: `Successfully processed ${files.length} files`,
      stdout: stdout,
      stderr: stderr,
      processingDetails: processingDetails
    }

    return NextResponse.json(results)
  } catch (error) {
    console.error("Error processing CSV files:", error)
    return NextResponse.json({ success: false, error: "Failed to process CSV files" }, { status: 500 })
  }
}
