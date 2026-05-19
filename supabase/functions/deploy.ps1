# XStake Edge Functions Deployment Script (PowerShell)
# This script helps deploy Supabase Edge Functions with proper configuration

param(
    [string]$Function = "",
    [string]$Environment = "production"
)

# Colors for output
function Write-Info {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor Green
}

function Write-Warning {
    param([string]$Message)
    Write-Host "[WARNING] $Message" -ForegroundColor Yellow
}

function Write-Error {
    param([string]$Message)
    Write-Host "[ERROR] $Message" -ForegroundColor Red
}

# Check if Supabase CLI is installed
if (-not (Get-Command supabase -ErrorAction SilentlyContinue)) {
    Write-Error "Supabase CLI is not installed"
    Write-Info "Install it with: npm install -g supabase"
    exit 1
}

# Check if we're in the correct directory
if (-not (Test-Path "supabase/config.toml")) {
    Write-Error "Must be run from the xstake-platform root directory"
    exit 1
}

Write-Info "Starting Edge Functions deployment..."
Write-Info "Environment: $Environment"

# Check if project is linked
try {
    supabase status 2>&1 | Out-Null
} catch {
    Write-Warning "Supabase project not linked or not running"
    Write-Info "Run 'supabase link' to link your project"
    Write-Info "Or run 'supabase start' for local development"
    exit 1
}

# Deploy functions
if ([string]::IsNullOrEmpty($Function)) {
    Write-Info "Deploying all Edge Functions..."
    
    # Get list of function directories (excluding _shared)
    $functions = Get-ChildItem -Path "supabase/functions" -Directory | 
                 Where-Object { $_.Name -ne "_shared" } |
                 Select-Object -ExpandProperty Name
    
    foreach ($func in $functions) {
        Write-Info "Deploying function: $func"
        $result = supabase functions deploy $func
        if ($LASTEXITCODE -eq 0) {
            Write-Info "✓ Successfully deployed: $func"
        } else {
            Write-Error "✗ Failed to deploy: $func"
            exit 1
        }
    }
    
    Write-Info "All functions deployed successfully!"
} else {
    Write-Info "Deploying function: $Function"
    
    # Check if function exists
    if (-not (Test-Path "supabase/functions/$Function")) {
        Write-Error "Function '$Function' not found"
        Write-Info "Available functions:"
        Get-ChildItem -Path "supabase/functions" -Directory | 
            Where-Object { $_.Name -ne "_shared" } |
            Select-Object -ExpandProperty Name
        exit 1
    }
    
    $result = supabase functions deploy $Function
    if ($LASTEXITCODE -eq 0) {
        Write-Info "✓ Successfully deployed: $Function"
    } else {
        Write-Error "✗ Failed to deploy: $Function"
        exit 1
    }
}

Write-Info "Deployment complete!"
Write-Info ""
Write-Info "Next steps:"
Write-Info "1. Test your functions: curl https://YOUR_PROJECT.supabase.co/functions/v1/FUNCTION_NAME"
Write-Info "2. View logs: supabase functions logs FUNCTION_NAME"
Write-Info "3. Monitor performance in Supabase Dashboard"
