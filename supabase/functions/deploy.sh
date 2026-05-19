#!/bin/bash

# XStake Edge Functions Deployment Script
# This script helps deploy Supabase Edge Functions with proper configuration

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    print_error "Supabase CLI is not installed"
    print_info "Install it with: npm install -g supabase"
    exit 1
fi

# Check if we're in the correct directory
if [ ! -f "supabase/config.toml" ]; then
    print_error "Must be run from the xstake-platform root directory"
    exit 1
fi

# Parse command line arguments
FUNCTION_NAME=""
ENVIRONMENT="production"

while [[ $# -gt 0 ]]; do
    case $1 in
        --function|-f)
            FUNCTION_NAME="$2"
            shift 2
            ;;
        --environment|-e)
            ENVIRONMENT="$2"
            shift 2
            ;;
        --help|-h)
            echo "Usage: ./deploy.sh [OPTIONS]"
            echo ""
            echo "Options:"
            echo "  -f, --function NAME     Deploy specific function (default: all)"
            echo "  -e, --environment ENV   Target environment (default: production)"
            echo "  -h, --help             Show this help message"
            echo ""
            echo "Examples:"
            echo "  ./deploy.sh                           # Deploy all functions"
            echo "  ./deploy.sh -f health-check          # Deploy specific function"
            echo "  ./deploy.sh -e staging                # Deploy to staging"
            exit 0
            ;;
        *)
            print_error "Unknown option: $1"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

print_info "Starting Edge Functions deployment..."
print_info "Environment: $ENVIRONMENT"

# Check if project is linked
if ! supabase status &> /dev/null; then
    print_warning "Supabase project not linked or not running"
    print_info "Run 'supabase link' to link your project"
    print_info "Or run 'supabase start' for local development"
    exit 1
fi

# Deploy functions
if [ -z "$FUNCTION_NAME" ]; then
    print_info "Deploying all Edge Functions..."
    
    # Get list of function directories (excluding _shared)
    FUNCTIONS=$(find supabase/functions -maxdepth 1 -type d ! -name functions ! -name _shared -exec basename {} \;)
    
    for func in $FUNCTIONS; do
        print_info "Deploying function: $func"
        if supabase functions deploy "$func"; then
            print_info "✓ Successfully deployed: $func"
        else
            print_error "✗ Failed to deploy: $func"
            exit 1
        fi
    done
    
    print_info "All functions deployed successfully!"
else
    print_info "Deploying function: $FUNCTION_NAME"
    
    # Check if function exists
    if [ ! -d "supabase/functions/$FUNCTION_NAME" ]; then
        print_error "Function '$FUNCTION_NAME' not found"
        print_info "Available functions:"
        find supabase/functions -maxdepth 1 -type d ! -name functions ! -name _shared -exec basename {} \;
        exit 1
    fi
    
    if supabase functions deploy "$FUNCTION_NAME"; then
        print_info "✓ Successfully deployed: $FUNCTION_NAME"
    else
        print_error "✗ Failed to deploy: $FUNCTION_NAME"
        exit 1
    fi
fi

print_info "Deployment complete!"
print_info ""
print_info "Next steps:"
print_info "1. Test your functions: curl https://YOUR_PROJECT.supabase.co/functions/v1/FUNCTION_NAME"
print_info "2. View logs: supabase functions logs FUNCTION_NAME"
print_info "3. Monitor performance in Supabase Dashboard"
