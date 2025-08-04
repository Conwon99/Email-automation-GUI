import pandas as pd
import os

def update_csv_from_excel():
    """Update CSV file from Excel file"""
    excel_file = 'master_businesses.xlsx'
    csv_file = 'master_businesses.csv'
    
    if not os.path.exists(excel_file):
        print(f"Excel file not found: {excel_file}")
        return
    
    try:
        # Read Excel file
        df = pd.read_excel(excel_file)
        print(f"Loaded {len(df)} records from Excel file")
        
        # Check for emails
        emails_found = df[df['Email'].notna() & (df['Email'] != '')]
        print(f"Found {len(emails_found)} records with emails")
        
        if len(emails_found) > 0:
            print("Records with emails:")
            for idx, row in emails_found.iterrows():
                print(f"  - {row['Name']}: {row['Email']}")
        
        # Save to CSV
        df.to_csv(csv_file, index=False)
        print(f"Updated CSV file: {csv_file}")
        print(f"CSV file now contains {len(df)} records")
        
    except Exception as e:
        print(f"Error updating CSV: {e}")

if __name__ == '__main__':
    update_csv_from_excel() 