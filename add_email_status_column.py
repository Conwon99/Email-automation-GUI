import pandas as pd
import os

def add_email_status_column():
    """Add Email_Status column to existing CSV file"""
    try:
        csv_file = 'master_businesses.csv'
        
        if not os.path.exists(csv_file):
            print(f"CSV file not found: {csv_file}")
            return False
        
        # Read the CSV file
        df = pd.read_csv(csv_file)
        print(f"Loaded {len(df)} records from CSV file")
        print(f"Current columns: {list(df.columns)}")
        
        # Check if Email_Status column already exists
        if 'Email_Status' in df.columns:
            print("Email_Status column already exists")
            return True
        
        # Add Email_Status column
        df['Email_Status'] = ''
        print("Added Email_Status column")
        
        # Save back to CSV
        df.to_csv(csv_file, index=False)
        print(f"Saved updated CSV file: {csv_file}")
        
        # Also update Excel file if it exists
        excel_file = 'master_businesses.xlsx'
        if os.path.exists(excel_file):
            df.to_excel(excel_file, index=False)
            print(f"Updated Excel file: {excel_file}")
        
        return True
        
    except Exception as e:
        print(f"Error adding Email_Status column: {e}")
        return False

if __name__ == '__main__':
    print("=== Adding Email_Status Column ===")
    success = add_email_status_column()
    
    if success:
        print("✓ Email_Status column added successfully")
    else:
        print("✗ Failed to add Email_Status column") 