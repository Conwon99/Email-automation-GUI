import pandas as pd
import sys
import os

def add_view_status_column():
    """Add View_Status column to existing master files"""
    try:
        # Path to master files
        csv_file = os.path.join(os.path.dirname(__file__), '..', 'master_businesses.csv')
        excel_file = os.path.join(os.path.dirname(__file__), '..', 'master_businesses.xlsx')
        
        print("=== Adding View_Status Column ===")
        
        # Update CSV file
        if os.path.exists(csv_file):
            print(f"Processing CSV file: {csv_file}")
            df = pd.read_csv(csv_file)
            print(f"Loaded CSV with {len(df)} records")
            
            if 'View_Status' not in df.columns:
                df['View_Status'] = ''
                df.to_csv(csv_file, index=False)
                print("✓ Added View_Status column to CSV file")
            else:
                print("View_Status column already exists in CSV file")
        else:
            print(f"CSV file not found: {csv_file}")
        
        # Update Excel file
        if os.path.exists(excel_file):
            print(f"Processing Excel file: {excel_file}")
            try:
                excel_df = pd.read_excel(excel_file)
                print(f"Loaded Excel with {len(excel_df)} records")
                
                if 'View_Status' not in excel_df.columns:
                    excel_df['View_Status'] = ''
                    excel_df.to_excel(excel_file, index=False)
                    print("✓ Added View_Status column to Excel file")
                else:
                    print("View_Status column already exists in Excel file")
                    
            except PermissionError:
                print("Warning: Could not update Excel file (file may be open)")
            except Exception as e:
                print(f"Warning: Error updating Excel file: {e}")
        else:
            print(f"Excel file not found: {excel_file}")
        
        return True
        
    except Exception as e:
        print(f"Error adding View_Status column: {e}")
        return False

def main():
    """Main function"""
    print("Adding View_Status column to master files...")
    
    success = add_view_status_column()
    
    if success:
        print("✓ View_Status column added successfully")
    else:
        print("✗ Failed to add View_Status column")
        sys.exit(1)

if __name__ == '__main__':
    main() 