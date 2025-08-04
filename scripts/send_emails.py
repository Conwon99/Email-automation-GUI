import pandas as pd
import webbrowser
import urllib.parse
from datetime import datetime
import os

MASTER_FILE = 'master_businesses.xlsx'
FROM_EMAIL = 'connor@connorsdesignsolutions.com'
SUBJECT = "Website question"

def create_personalized_message(name, profession, city, website, rating="", reviews=""):
    """Create personalized email message"""
    return (
        f"Hi {name},\n\n"
        f"I came across your {profession} website and really admire the work you're doing having worked with {profession}'s myself. I'm a web developer from Troon and decided to make you a new website for my portfolio! Am I okay to send it across to you? Can check out my previous work here!\n\n"
        f"https://connorsdesignsolutions.com/\n\n"
        f"If you like it you can keep it! otherwise I'll just throw it away- no problem :)\n\n"
        f"Regards,\n"
        f"Connor"
    )

def is_valid_email(email):
    """Check if email is valid"""
    return email and '@' in email and '.' in email

def read_master_file():
    """Read the master businesses file and return DataFrame"""
    try:
        if os.path.exists(MASTER_FILE):
            df = pd.read_excel(MASTER_FILE)
            print(f"Loaded {len(df)} records from master file")
            return df
        else:
            print(f"Master file not found: {MASTER_FILE}")
            return None
    except Exception as e:
        print(f"Error reading master file: {e}")
        return None

def update_email_sent_status(df, business_name, email_address):
    """Update the master file to mark that an email was sent"""
    try:
        # Find the row with this business name
        mask = df['Name'].str.lower() == business_name.lower()
        
        if mask.any():
            # Add Email_Sent column if it doesn't exist
            if 'Email_Sent' not in df.columns:
                df['Email_Sent'] = ''
            
            # Add Email_Sent_Date column if it doesn't exist
            if 'Email_Sent_Date' not in df.columns:
                df['Email_Sent_Date'] = ''
            
            # Update the row
            df.loc[mask, 'Email_Sent'] = 'Yes'
            df.loc[mask, 'Email_Sent_Date'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            
            # Save the updated file
            df.to_excel(MASTER_FILE, index=False)
            print(f"Updated email sent status for: {business_name}")
            return True
        else:
            print(f"Business not found in master file: {business_name}")
            return False
    except Exception as e:
        print(f"Error updating email sent status: {e}")
        return False

def get_companies_to_email(df, max_companies=10):
    """Get companies that haven't been emailed yet and have email addresses"""
    try:
        # Filter for companies with emails that haven't been sent yet
        if 'Email_Sent' in df.columns:
            # Companies with emails that haven't been sent
            available = df[
                (df['Email'].notna()) & 
                (df['Email'] != '') & 
                (df['Email_Sent'] != 'Yes')
            ]
        else:
            # If no Email_Sent column, assume none have been sent
            available = df[
                (df['Email'].notna()) & 
                (df['Email'] != '')
            ]
        
        # Sort by Has_Website (Yes first) and then by Rating (highest first)
        if 'Has_Website' in df.columns:
            available = available.sort_values(['Has_Website', 'Rating'], ascending=[False, False])
        
        # Limit to max_companies
        return available.head(max_companies)
    except Exception as e:
        print(f"Error getting companies to email: {e}")
        return pd.DataFrame()

def main():
    """Main email sending function"""
    # Read the master file
    df = read_master_file()
    if df is None:
        print("Cannot proceed without master file")
        return
    
    # Get companies to email
    companies_to_email = get_companies_to_email(df, max_companies=10)
    
    if companies_to_email.empty:
        print("No companies found with email addresses that haven't been sent yet")
        return
    
    print(f"\nFound {len(companies_to_email)} companies to email:")
    for _, company in companies_to_email.iterrows():
        print(f"  - {company['Name']} ({company['Email']})")
    
    # Process each company
    for idx, company in companies_to_email.iterrows():
        email = str(company.get('Email', '')).strip()
        name = str(company.get('Name', '')).strip()
        profession = str(company.get('Profession', '')).strip()
        website = str(company.get('Website', '')).strip()
        rating = str(company.get('Rating', '')).strip()
        reviews = str(company.get('Reviews', '')).strip()
        
        if is_valid_email(email):
            # Create personalized message
            message = create_personalized_message(name, profession, "Aberdeen", website, rating, reviews)
            
            # Create Gmail compose URL with parameters
            url = f'https://mail.google.com/mail/?view=cm&fs=1&tf=1&to={urllib.parse.quote(email)}&su={urllib.parse.quote(SUBJECT)}&body={urllib.parse.quote(message)}'
            
            print(f"\nOpening Gmail compose for: {email} ({name})")
            webbrowser.open(url)
            
            # Simulate email being sent (in real implementation, user would confirm)
            update_email_sent_status(df, name, email)
            print(f"✓ Marked {name} as emailed")
        else:
            print(f"Skipping invalid or empty email for {name}: {email}")
    
    print("\nEmail sending session completed!")

if __name__ == '__main__':
    main()
