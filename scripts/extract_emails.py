import csv
import requests
from bs4 import BeautifulSoup
import re
import pandas as pd
import os

INPUT_FILE = 'master_businesses.xlsx'
EMAIL_REGEX = r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+'

def extract_email_from_html(html):
    """Find all emails in the HTML"""
    emails = re.findall(EMAIL_REGEX, html)
    # Return the first email found, or empty string
    return emails[0] if emails else ''

def get_email_from_website(url):
    """Extract email from website URL"""
    if not url or not url.startswith('http'):
        return ''
    
    # Clean the URL (remove trailing spaces and fix common issues)
    url = url.strip()
    if url.endswith('%20'):
        url = url[:-3]
    
    try:
        # Use a more robust request with better error handling
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        
        # Try with SSL verification disabled for problematic sites
        resp = requests.get(url, timeout=10, headers=headers, verify=False)
        if resp.status_code != 200:
            return ''
        
        soup = BeautifulSoup(resp.text, 'html.parser')
        
        # Try to find mailto links first
        mailtos = soup.select('a[href^=mailto]')
        if mailtos:
            for tag in mailtos:
                href = tag.get('href', '')
                match = re.search(EMAIL_REGEX, href)
                if match:
                    email = match.group(0).lower()
                    # Validate the email
                    if not any(invalid in email for invalid in [
                        'core-js', 'bundle', 'cdn', 'jsdelivr', 'unpkg', 'npm',
                        'webpack', 'babel', 'polyfill', 'runtime', 'vendor',
                        'example.com', 'test.com', 'localhost', '127.0.0.1',
                        'webpack-dev-server', 'hot-update', 'chunk'
                    ]) and len(email) >= 5 and '/' not in email and '\\' not in email:
                        return email
        
        # Otherwise, search the whole HTML
        return extract_email_from_html(resp.text)
    except Exception as e:
        print(f"Error extracting email from {url}: {e}")
        return ''

def main():
    """Extract emails from websites in the master file"""
    try:
        # Read the master CSV file (primary source)
        csv_file = os.path.join(os.path.dirname(INPUT_FILE), 'master_businesses.csv')
        
        if not os.path.exists(csv_file):
            print(f"Master CSV file not found: {csv_file}")
            return
        
        df = pd.read_csv(csv_file)
        print(f"Loaded {len(df)} records from master CSV file")
        
        # Process records that have websites but no emails
        records_to_process = df[
            (df['Has_Website'] == 'Yes') & 
            (df['Website'].notna()) & 
            (df['Website'] != '') &
            ((df['Email'].isna()) | (df['Email'] == ''))
        ]
        
        print(f"Found {len(records_to_process)} records to process for email extraction")
        
        if len(records_to_process) == 0:
            print("No records need email extraction")
            return
        
        # Extract emails
        emails_found = 0
        for idx, row in records_to_process.iterrows():
            website = row['Website']
            print(f"Processing: {row['Name']} - {website}")
            
            email = get_email_from_website(website)
            if email:
                df.at[idx, 'Email'] = email
                emails_found += 1
                print(f"  Found email: {email}")
            else:
                print(f"  No email found")
        
        # Save updated data to CSV first (primary source)
        csv_file = os.path.join(os.path.dirname(INPUT_FILE), 'master_businesses.csv')
        df.to_csv(csv_file, index=False)
        print(f"Updated CSV file: {csv_file}")
        print(f"CSV file contains {len(df)} records")
        
        # Save to Excel (secondary copy)
        try:
            df.to_excel(INPUT_FILE, index=False)
            print(f"Updated Excel file: {INPUT_FILE}")
        except PermissionError:
            print(f"⚠️ Warning: Could not update Excel file (file may be open in Excel)")
            print(f"   Emails found: {emails_found}")
            print(f"   Please close the Excel file and run extraction again to save emails")
            print(f"   Found emails that couldn't be saved:")
            for idx, row in df.iterrows():
                if row['Email'] and row['Email'].strip():
                    print(f"     - {row['Name']}: {row['Email']}")
        
        print(f"\nEmail extraction completed!")
        print(f"Found {emails_found} new email addresses")
        print(f"Updated CSV file: {csv_file}")
        
    except Exception as e:
        print(f"Error in email extraction: {e}")

if __name__ == '__main__':
    main()
