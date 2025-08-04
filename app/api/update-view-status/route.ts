import { NextRequest, NextResponse } from "next/server"
import { promises as fs } from "fs"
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

export async function POST(request: NextRequest) {
  try {
    const { recordId, viewStatus } = await request.json()
    
    console.log("=== Update View Status API ===")
    console.log("Record ID:", recordId)
    console.log("View Status:", viewStatus)
    
    // Add CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    }
    
    // Call Python script to update view status
    const pythonScript = path.join(process.cwd(), "scripts", "update_view_status.py")
    const command = `python "${pythonScript}" "${recordId}" "${viewStatus}"`
    
    console.log("Executing command:", command)
    
    const { stdout, stderr } = await execAsync(command)
    
    console.log("Python script stdout:", stdout)
    if (stderr) {
      console.log("Python script stderr:", stderr)
    }
    
    return NextResponse.json({
      success: true,
      message: `Updated view status to ${viewStatus} for record ${recordId}`,
      stdout: stdout
    }, { headers: corsHeaders })
    
  } catch (error) {
    console.error("Error updating view status:", error)
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    }
    return NextResponse.json({ 
      success: false, 
      error: "Failed to update view status" 
    }, { status: 500, headers: corsHeaders })
  }
} 