import pandas as pd
import sys
import os

def update_view_status(record_name, view_status):
    """Update the View Status column for a specific record"""
    try:
        # Path to master CSV file
        csv_file = os.path.join(os.path.dirname(__file__), '..', 'master_businesses.csv')
        excel_file = os.path.join(os.path.dirname(__file__), '..', 'master_businesses.xlsx')
        
        print(f"Updating view status for record '{record_name}' to '{view_status}'")
        
        # Check if CSV file exists
        if not os.path.exists(csv_file):
            print(f"Error: {csv_file} not found")
            return False
        
        # Read CSV file
        df = pd.read_csv(csv_file)
        print(f"Loaded CSV with {len(df)} records")
        
        # Check if View_Status column exists, if not add it
        if 'View_Status' not in df.columns:
            df['View_Status'] = ''
            print("Added View_Status column to CSV")
        
        # Find the record by Name
        record_mask = df['Name'] == record_name
        if not record_mask.any():
            print(f"Error: Record with Name '{record_name}' not found")
            return False
        
        # Update the View_Status
        df.loc[record_mask, 'View_Status'] = view_status
        
        # Save back to CSV
        df.to_csv(csv_file, index=False)
        print(f"Updated CSV: Record '{record_name}' View_Status set to '{view_status}'")
        
        # Also update Excel file if it exists
        if os.path.exists(excel_file):
            try:
                # Read Excel file
                excel_df = pd.read_excel(excel_file)
                
                # Check if View_Status column exists, if not add it
                if 'View_Status' not in excel_df.columns:
                    excel_df['View_Status'] = ''
                
                # Update the View_Status
                excel_record_mask = excel_df['Name'] == record_name
                if excel_record_mask.any():
                    excel_df.loc[excel_record_mask, 'View_Status'] = view_status
                    
                    # Save back to Excel
                    excel_df.to_excel(excel_file, index=False)
                    print(f"Updated Excel: Record '{record_name}' View_Status set to '{view_status}'")
                else:
                    print(f"Warning: Record '{record_name}' not found in Excel file")
                    
            except PermissionError:
                print(f"Warning: Could not update Excel file (file may be open)")
            except Exception as e:
                print(f"Warning: Error updating Excel file: {e}")
        
        return True
        
    except Exception as e:
        print(f"Error updating view status: {e}")
        return False

def main():
    """Main function to handle command line arguments"""
    if len(sys.argv) != 3:
        print("Usage: python update_view_status.py <record_name> <view_status>")
        sys.exit(1)
    
    record_name = sys.argv[1]
    view_status = sys.argv[2]
    
    print(f"=== Update View Status ===")
    print(f"Record Name: {record_name}")
    print(f"View Status: {view_status}")
    
    success = update_view_status(record_name, view_status)
    
    if success:
        print("View status updated successfully")
    else:
        print("Failed to update view status")
        sys.exit(1)

if __name__ == '__main__':
    main() 