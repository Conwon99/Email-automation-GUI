import pandas as pd
import os
from datetime import datetime

def create_empty_master_file():
    """Create an empty master_businesses.xlsx file with the correct structure"""
    
    # Define the columns that should be in the master file
    columns = [
        'Name',
        'Profession', 
        'Phone',
        'Website',
        'Email',
        'Has_Website',
        'Date_Added',
        'Search_Query',
        'Call_Status',
        'Call_Notes',
        'Rating',
        'Reviews'
    ]
    
    # Create empty DataFrame with the correct columns
    empty_df = pd.DataFrame(columns=columns)
    
    # Save to Excel file
    master_file = 'master_businesses.xlsx'
    empty_df.to_excel(master_file, index=False)
    
    print(f"Created empty master file: {os.path.abspath(master_file)}")
    print(f"File contains {len(empty_df)} records with {len(empty_df.columns)} columns")
    print("Columns:", list(empty_df.columns))

if __name__ == "__main__":
    create_empty_master_file() 