import pandas as pd
import os

def create_csv_copy():
    """Create a CSV copy of the master Excel file"""
    try:
        if os.path.exists('master_businesses.xlsx'):
            # Read the Excel file
            df = pd.read_excel('master_businesses.xlsx')
            
            # Create CSV copy
            csv_file = 'master_businesses.csv'
            df.to_csv(csv_file, index=False)
            print(f"Created CSV copy: {csv_file}")
            print(f"File contains {len(df)} records with {len(df.columns)} columns")
            return True
        else:
            print("Master Excel file doesn't exist yet")
            return False
    except Exception as e:
        print(f"Error creating CSV copy: {e}")
        return False

if __name__ == "__main__":
    create_csv_copy() 