#!/usr/bin/env python3
"""
Local test script for the Lambda function
This allows you to test the Lambda function locally before deploying to AWS
"""

import json
import sys
import os

# Add the lambda-deployment directory to the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'lambda-deployment'))

from lambda_function import lambda_handler

def test_lambda_function():
    """Test the Lambda function with sample events"""
    
    print("🧪 Testing Lambda Function Locally")
    print("=" * 50)
    
    # Test 1: Basic GET request
    print("\n📋 Test 1: Basic GET request")
    event1 = {
        "httpMethod": "GET",
        "queryStringParameters": None
    }
    
    try:
        response1 = lambda_handler(event1, {})
        print(f"✅ Status Code: {response1['statusCode']}")
        print(f"📊 Response Headers: {response1['headers']}")
        
        body = json.loads(response1['body'])
        print(f"📈 Total Records: {body.get('total_records', 'N/A')}")
        print(f"🕒 Timestamp: {body.get('timestamp', 'N/A')}")
        
        if 'data' in body and len(body['data']) > 0:
            print(f"🔍 Sample Record: {json.dumps(body['data'][0], indent=2)}")
        
    except Exception as e:
        print(f"❌ Error: {e}")
    
    # Test 2: GET request with limit
    print("\n📋 Test 2: GET request with limit=5")
    event2 = {
        "httpMethod": "GET",
        "queryStringParameters": {
            "limit": "5"
        }
    }
    
    try:
        response2 = lambda_handler(event2, {})
        print(f"✅ Status Code: {response2['statusCode']}")
        
        body = json.loads(response2['body'])
        print(f"📊 Records Returned: {len(body.get('data', []))}")
        
    except Exception as e:
        print(f"❌ Error: {e}")
    
    # Test 3: OPTIONS request (CORS preflight)
    print("\n📋 Test 3: OPTIONS request (CORS preflight)")
    event3 = {
        "httpMethod": "OPTIONS",
        "queryStringParameters": None
    }
    
    try:
        response3 = lambda_handler(event3, {})
        print(f"✅ Status Code: {response3['statusCode']}")
        print(f"🌐 CORS Headers: {response3['headers']}")
        
    except Exception as e:
        print(f"❌ Error: {e}")
    
    # Test 4: Pagination test
    print("\n📋 Test 4: Pagination test (limit=3, offset=2)")
    event4 = {
        "httpMethod": "GET",
        "queryStringParameters": {
            "limit": "3",
            "offset": "2"
        }
    }
    
    try:
        response4 = lambda_handler(event4, {})
        print(f"✅ Status Code: {response4['statusCode']}")
        
        body = json.loads(response4['body'])
        print(f"📊 Records Returned: {len(body.get('data', []))}")
        
        if 'data' in body and len(body['data']) > 0:
            print(f"🔍 First Record: {json.dumps(body['data'][0], indent=2)}")
        
    except Exception as e:
        print(f"❌ Error: {e}")
    
    print("\n🎉 Local testing completed!")
    print("\n📝 Next steps:")
    print("1. Run: .\\lambda-deployment\\deploy.ps1")
    print("2. Deploy to AWS Lambda")
    print("3. Create API Gateway")
    print("4. Test the live endpoint")

if __name__ == "__main__":
    test_lambda_function()
