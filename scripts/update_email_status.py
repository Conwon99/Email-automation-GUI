import pandas as pd
import sys
import os

def update_email_status(record_name, email_status):
    """Update email status for a specific record by name"""
    try:
        # Read the CSV file
        csv_file = os.path.join(os.path.dirname(__file__), '..', 'master_businesses.csv')
        
        if not os.path.exists(csv_file):
            print(f"CSV file not found: {csv_file}")
            return False
        
        df = pd.read_csv(csv_file)
        print(f"Loaded {len(df)} records from CSV file")
        
        # Find the record by name
        record_mask = df['Name'] == record_name
        
        if not record_mask.any():
            print(f"Record with name '{record_name}' not found")
            return False
        
        # Update the email status
        df.loc[record_mask, 'Email_Status'] = email_status
        print(f"Updated record '{record_name}' email status to: {email_status}")
        
        # Save back to CSV
        df.to_csv(csv_file, index=False)
        print(f"Saved updated CSV file: {csv_file}")
        
        # Also update Excel file
        excel_file = os.path.join(os.path.dirname(__file__), '..', 'master_businesses.xlsx')
        df.to_excel(excel_file, index=False)
        print(f"Updated Excel file: {excel_file}")
        
        return True
        
    except Exception as e:
        print(f"Error updating email status: {e}")
        return False

def main():
    """Main function to handle command line arguments"""
    if len(sys.argv) != 3:
        print("Usage: python update_email_status.py <record_name> <email_status>")
        sys.exit(1)
    
    record_name = sys.argv[1]
    email_status = sys.argv[2]
    
    print(f"=== Update Email Status ===")
    print(f"Record Name: {record_name}")
    print(f"Email Status: {email_status}")
    
    success = update_email_status(record_name, email_status)
    
    if success:
        print("Email status updated successfully")
    else:
        print("Failed to update email status")
        sys.exit(1)

if __name__ == '__main__':
    main() 