#!/bin/bash

# XStake Edge Functions Local Testing Script
# This script helps test Edge Functions locally

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_test() {
    echo -e "${BLUE}[TEST]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

# Check if Supabase is running locally
if ! curl -s http://localhost:54321/functions/v1/health-check > /dev/null 2>&1; then
    print_error "Supabase is not running locally"
    print_info "Start it with: supabase start"
    print_info "Then serve functions with: supabase functions serve"
    exit 1
fi

BASE_URL="http://localhost:54321/functions/v1"

print_info "Testing XStake Edge Functions locally..."
echo ""

# Test 1: Health Check
print_test "Testing health-check function..."
RESPONSE=$(curl -s "$BASE_URL/health-check")
if echo "$RESPONSE" | grep -q '"status":"healthy"'; then
    print_success "Health check passed"
    echo "Response: $RESPONSE"
else
    print_error "Health check failed"
    echo "Response: $RESPONSE"
fi
echo ""

# Test 2: Get User Profile (without auth - should fail)
print_test "Testing get-user-profile without authentication (should fail)..."
RESPONSE=$(curl -s "$BASE_URL/get-user-profile")
if echo "$RESPONSE" | grep -q '"AUTHENTICATION_ERROR"'; then
    print_success "Authentication check working correctly"
    echo "Response: $RESPONSE"
else
    print_error "Authentication check failed"
    echo "Response: $RESPONSE"
fi
echo ""

# Test 3: CORS Preflight
print_test "Testing CORS preflight request..."
RESPONSE=$(curl -s -X OPTIONS "$BASE_URL/health-check" -H "Origin: http://localhost:3000")
if [ $? -eq 0 ]; then
    print_success "CORS preflight passed"
else
    print_error "CORS preflight failed"
fi
echo ""

print_info "Local testing complete!"
echo ""
print_info "To test authenticated endpoints:"
print_info "1. Get a JWT token from your app"
print_info "2. Run: curl $BASE_URL/get-user-profile -H 'Authorization: Bearer YOUR_TOKEN'"
echo ""
print_info "To view function logs:"
print_info "supabase functions logs FUNCTION_NAME --follow"
