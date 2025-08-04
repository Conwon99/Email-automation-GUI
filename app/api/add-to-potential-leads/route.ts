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
    const { record } = await request.json()
    
    console.log("=== Add to Potential Leads API ===")
    console.log("Record:", record)
    
    // Add CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    }
    
    // Call Python script to add to potential leads
    const pythonScript = path.join(process.cwd(), "scripts", "add_to_potential_leads.py")
    const command = `python "${pythonScript}" "${record.Name}" "${record.Email || ''}" "${record.Website || ''}" "${record.Profession || ''}"`
    
    console.log("Executing command:", command)
    
    const { stdout, stderr } = await execAsync(command)
    
    console.log("Python script stdout:", stdout)
    if (stderr) {
      console.log("Python script stderr:", stderr)
    }
    
    return NextResponse.json({
      success: true,
      message: `Added ${record.Name} to potential leads`,
      stdout: stdout
    }, { headers: corsHeaders })
    
  } catch (error) {
    console.error("Error adding to potential leads:", error)
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    }
    return NextResponse.json({ 
      success: false, 
      error: "Failed to add to potential leads" 
    }, { status: 500, headers: corsHeaders })
  }
} 