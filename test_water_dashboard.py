#!/usr/bin/env python3
"""
Test script for FlowVeda Water Management Dashboard
This script tests the backend API endpoints and data access layer.
"""

import requests
import json
import sys
import os

# Add backend to Python path
sys.path.append(os.path.join(os.path.dirname(__file__), 'backend'))

API_BASE_URL = 'http://localhost:8000/api'

def test_api_endpoint(endpoint, method='GET', data=None):
    """Test an API endpoint and return the response"""
    url = f"{API_BASE_URL}/{endpoint}"
    
    try:
        if method == 'GET':
            response = requests.get(url, timeout=10)
        elif method == 'POST':
            response = requests.post(url, json=data, timeout=10)
        
        print(f"✅ {method} {url}")
        print(f"   Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"   Response: {json.dumps(data, indent=2)[:200]}...")
        else:
            print(f"   Error: {response.text}")
        
        return response.status_code == 200
        
    except requests.exceptions.ConnectionError:
        print(f"❌ {method} {url}")
        print(f"   Error: Connection refused - Is the Django server running?")
        return False
    except Exception as e:
        print(f"❌ {method} {url}")
        print(f"   Error: {str(e)}")
        return False

def test_data_access_layer():
    """Test the S3 data access layer directly"""
    print("\n🧪 Testing Data Access Layer...")
    
    try:
        from backend.api.s3_data_access import s3_data_access
        
        # Test water quality data
        print("📊 Testing water quality data...")
        water_quality = s3_data_access.get_water_quality_data()
        print(f"   Found {len(water_quality)} water quality records")
        
        # Test latest water quality
        latest = s3_data_access.get_latest_water_quality()
        if latest:
            print(f"   Latest reading: pH={latest.get('pH')}, TDS={latest.get('TDS')}, Level={latest.get('contamination_level')}")
        
        # Test billing data
        print("💰 Testing billing data...")
        billing = s3_data_access.get_billing_data()
        print(f"   Found {len(billing)} billing records")
        
        # Test household billing
        household_billing = s3_data_access.get_household_billing('HH001')
        if household_billing:
            print(f"   HH001: {household_billing.get('litres_used')}L, ₹{household_billing.get('amount_payable')}")
        
        # Test consumption data
        print("📈 Testing consumption data...")
        consumption = s3_data_access.get_zone_consumption_data()
        print(f"   Found {len(consumption)} consumption records")
        
        # Test tampering detection
        print("🚨 Testing tampering detection...")
        is_tampering, alert_data = s3_data_access.check_tampering_alert(10)
        print(f"   Tampering detected: {is_tampering}")
        if alert_data:
            print(f"   Difference: {alert_data['difference_percent']:.1f}%")
        
        return True
        
    except Exception as e:
        print(f"❌ Data access layer test failed: {str(e)}")
        return False

def main():
    """Run all tests"""
    print("🚀 FlowVeda Water Management Dashboard - Test Suite")
    print("=" * 60)
    
    # Test data access layer first
    data_access_ok = test_data_access_layer()
    
    print("\n🌐 Testing API Endpoints...")
    print("-" * 40)
    
    # Test API endpoints
    endpoints = [
        ('water-quality/', 'GET'),
        ('billing/HH001/', 'GET'),
        ('zone-consumption/', 'GET'),
        ('tampering-alert/?threshold=10', 'GET'),
    ]
    
    api_tests_passed = 0
    for endpoint, method in endpoints:
        if test_api_endpoint(endpoint, method):
            api_tests_passed += 1
        print()
    
    # Test payment endpoint
    payment_data = {
        'household_id': 'HH001',
        'amount': 450.00
    }
    if test_api_endpoint('pay-bill/', 'POST', payment_data):
        api_tests_passed += 1
    
    # Summary
    print("📋 Test Summary")
    print("=" * 30)
    print(f"Data Access Layer: {'✅ PASS' if data_access_ok else '❌ FAIL'}")
    print(f"API Endpoints: {api_tests_passed}/{len(endpoints) + 1} passed")
    
    if data_access_ok and api_tests_passed == len(endpoints) + 1:
        print("\n🎉 All tests passed! The water management dashboard is ready.")
        print("\n📱 Next steps:")
        print("   1. Start the Django server: python backend/manage.py runserver")
        print("   2. Start the React app: cd frontend && npm start")
        print("   3. Open http://localhost:3000")
        print("   4. Use the login toggle to switch between Resident and Admin views")
    else:
        print("\n⚠️  Some tests failed. Please check the errors above.")
        print("\n🔧 Troubleshooting:")
        print("   1. Make sure Django server is running: python backend/manage.py runserver")
        print("   2. Check that CSV files exist in the data/ directory")
        print("   3. Verify all dependencies are installed: pip install -r backend/requirements.txt")

if __name__ == '__main__':
    main()
