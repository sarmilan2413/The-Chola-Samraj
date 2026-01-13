#!/bin/bash

echo "CHOLA Backend Integration Test"
echo "=============================="
echo

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test function
test_endpoint() {
    local endpoint=$1
    local method=${2:-GET}
    local data=$3
    local expected_status=${4:-200}
    
    echo -n "Testing $method $endpoint... "
    
    if [ "$method" = "POST" ] && [ -n "$data" ]; then
        response=$(curl -s -w "%{http_code}" -X $method \
            -H "Content-Type: application/json" \
            -d "$data" \
            "http://localhost:5000$endpoint")
    else
        response=$(curl -s -w "%{http_code}" "http://localhost:5000$endpoint")
    fi
    
    http_code="${response: -3}"
    body="${response%???}"
    
    if [ "$http_code" = "$expected_status" ]; then
        echo -e "${GREEN}PASS${NC} (HTTP $http_code)"
        return 0
    else
        echo -e "${RED}FAIL${NC} (HTTP $http_code)"
        echo "Response: $body"
        return 1
    fi
}

# Check if backend is running
echo "Checking if backend server is running..."
if ! curl -s http://localhost:5000/health > /dev/null; then
    echo -e "${RED}Error: Backend server is not running on http://localhost:5000${NC}"
    echo "Please start the backend server first:"
    echo "  cd backend && npm run dev"
    exit 1
fi

echo -e "${GREEN}Backend server is running${NC}"
echo

# Test health endpoint
test_endpoint "/health"

# Test menu endpoint
test_endpoint "/api/menu"

# Test categories endpoint
test_endpoint "/api/menu/categories/all"

# Test promotions endpoint
test_endpoint "/api/promotions"

# Test user registration
echo "Testing user registration..."
registration_data='{
    "email": "test@example.com",
    "password": "testpassword123",
    "name": "Test User",
    "phone": "+94123456789",
    "role": "customer"
}'

test_endpoint "/api/auth/register" "POST" "$registration_data" "201"

# Test user login
echo "Testing user login..."
login_data='{
    "email": "test@example.com",
    "password": "testpassword123"
}'

login_response=$(curl -s -X POST \
    -H "Content-Type: application/json" \
    -d "$login_data" \
    "http://localhost:5000/api/auth/login")

if echo "$login_response" | grep -q '"success":true'; then
    echo -e "Login test: ${GREEN}PASS${NC}"
    
    # Extract token for authenticated tests
    token=$(echo "$login_response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    
    if [ -n "$token" ]; then
        echo "Testing authenticated endpoints..."
        
        # Test profile endpoint
        echo -n "Testing GET /api/auth/profile... "
        profile_response=$(curl -s -w "%{http_code}" \
            -H "Authorization: Bearer $token" \
            "http://localhost:5000/api/auth/profile")
        
        profile_http_code="${profile_response: -3}"
        if [ "$profile_http_code" = "200" ]; then
            echo -e "${GREEN}PASS${NC} (HTTP $profile_http_code)"
        else
            echo -e "${RED}FAIL${NC} (HTTP $profile_http_code)"
        fi
        
        # Test user's orders endpoint
        echo -n "Testing GET /api/orders/my-orders... "
        orders_response=$(curl -s -w "%{http_code}" \
            -H "Authorization: Bearer $token" \
            "http://localhost:5000/api/orders/my-orders")
        
        orders_http_code="${orders_response: -3}"
        if [ "$orders_http_code" = "200" ]; then
            echo -e "${GREEN}PASS${NC} (HTTP $orders_http_code)"
        else
            echo -e "${RED}FAIL${NC} (HTTP $orders_http_code)"
        fi
        
        # Test user's reservations endpoint
        echo -n "Testing GET /api/reservations/my-reservations... "
        reservations_response=$(curl -s -w "%{http_code}" \
            -H "Authorization: Bearer $token" \
            "http://localhost:5000/api/reservations/my-reservations")
        
        reservations_http_code="${reservations_response: -3}"
        if [ "$reservations_http_code" = "200" ]; then
            echo -e "${GREEN}PASS${NC} (HTTP $reservations_http_code)"
        else
            echo -e "${RED}FAIL${NC} (HTTP $reservations_http_code)"
        fi
    fi
else
    echo -e "Login test: ${RED}FAIL${NC}"
fi

echo
echo "Integration test completed!"
echo
echo "Next steps:"
echo "1. Start the frontend: npm run dev"
echo "2. Open http://localhost:5173 in your browser"
echo "3. Register a new account or login with admin@cholasamraj.lk / admin123"
echo "4. Test the full application functionality"