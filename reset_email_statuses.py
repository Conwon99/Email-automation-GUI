import pandas as pd
import os

def reset_email_statuses():
    """Reset all email statuses to empty"""
    try:
        csv_file = 'master_businesses.csv'
        
        if not os.path.exists(csv_file):
            print(f"CSV file not found: {csv_file}")
            return False
        
        # Read the CSV file
        df = pd.read_csv(csv_file)
        print(f"Loaded {len(df)} records from CSV file")
        
        # Reset all email statuses to empty
        df['Email_Status'] = ''
        print("Reset all email statuses to empty")
        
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
        print(f"Error resetting email statuses: {e}")
        return False

if __name__ == '__main__':
    print("=== Reset Email Statuses ===")
    success = reset_email_statuses()
    
    if success:
        print("✓ All email statuses reset successfully")
    else:
        print("✗ Failed to reset email statuses") 