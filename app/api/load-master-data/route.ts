import { NextRequest, NextResponse } from "next/server"
import { promises as fs } from "fs"
import fsSync from "fs"
import path from "path"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

// Handle CORS preflight requests
export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}

export async function GET(request: NextRequest) {
  try {
    console.log("=== Load Master Data API ===")
    
    // Add CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    }
    
    // Path to master CSV file
    const csvPath = path.join(process.cwd(), "master_businesses.csv")
    
    if (!fsSync.existsSync(csvPath)) {
      console.log("Master CSV file not found")
      return NextResponse.json({ 
        success: false, 
        error: "Master CSV file not found" 
      }, { status: 404, headers: corsHeaders })
    }
    
    // Read CSV file
    const csvContent = await fs.readFile(csvPath, 'utf-8')
    const lines = csvContent.split('\n')
    const headers = lines[0].split(',')
    
    // Parse CSV data
    const data = []
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim()) {
        const values = lines[i].split(',')
        const row: any = {}
        headers.forEach((header, index) => {
          row[header.trim()] = values[index] ? values[index].trim() : ''
        })
        data.push(row)
      }
    }
    
    console.log(`Loaded ${data.length} records from master CSV`)
    
    return NextResponse.json({
      success: true,
      data: data,
      totalRecords: data.length,
      columns: headers.map(h => h.trim())
    }, { headers: corsHeaders })
    
  } catch (error) {
    console.error("Error loading master data:", error)
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    }
    return NextResponse.json({ 
      success: false, 
      error: "Failed to load master data" 
    }, { status: 500, headers: corsHeaders })
  }
} 