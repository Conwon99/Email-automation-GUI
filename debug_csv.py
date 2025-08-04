import pandas as pd
import os
from datetime import datetime

def debug_csv_processing():
    """Debug the CSV processing to see where data is getting lost"""
    
    # Check if the processed CSV file exists
    processed_file = "google (6).csv"
    if os.path.exists(processed_file):
        print(f"Found processed file: {processed_file}")
        
        # Read the processed CSV
        df = pd.read_csv(processed_file)
        print(f"Processed CSV has {len(df)} records")
        print("Columns:", list(df.columns))
        print("First few rows:")
        print(df.head())
        
        # Check what the clean_and_format_csv would do
        print("\n--- Testing clean_and_format_csv ---")
        
        # Remove completely empty rows
        df = df.dropna(how='all')
        print(f"After removing empty rows: {len(df)} records")
        
        # Create standardized column mapping
        standardized_df = pd.DataFrame()
        
        # Check if the CSV has the expected headers
        expected_headers = ['Name', 'Profession', 'Number', 'Website']
        actual_headers = [col.strip() for col in df.columns]
        print(f"Expected headers: {expected_headers}")
        print(f"Actual headers: {actual_headers}")
        
        if all(header in actual_headers for header in expected_headers):
            print("Headers match expected format")
            standardized_df['Name'] = df['Name']
            standardized_df['Profession'] = df['Profession']
            standardized_df['Phone'] = df['Number']  # Map Number to Phone
            standardized_df['Website'] = df['Website']
            
            # Add required columns
            standardized_df['Email'] = ''
            standardized_df['Has_Website'] = standardized_df['Website'].apply(lambda x: 'Yes' if pd.notna(x) and str(x).strip() != '' else 'No')
            standardized_df['Date_Added'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            standardized_df['Search_Query'] = 'test query'
            standardized_df['Call_Status'] = ''
            standardized_df['Call_Notes'] = ''
            standardized_df['Rating'] = ''
            standardized_df['Reviews'] = ''
            
            print(f"Standardized data has {len(standardized_df)} records")
            print("Standardized columns:", list(standardized_df.columns))
            print("First few rows of standardized data:")
            print(standardized_df.head())
            
            # Test appending to master
            print("\n--- Testing append_to_master ---")
            
            # Check if master file exists
            master_file = 'master_businesses.xlsx'
            if os.path.exists(master_file):
                existing_df = pd.read_excel(master_file)
                print(f"Existing master file has {len(existing_df)} records")
                
                # Combine with new data
                combined_df = pd.concat([existing_df, standardized_df], ignore_index=True)
                print(f"Combined data has {len(combined_df)} records")
                
                # Save to Excel
                combined_df.to_excel(master_file, index=False)
                print(f"Saved {len(combined_df)} records to master file")
                
                # Create CSV copy
                csv_file = 'master_businesses.csv'
                combined_df.to_csv(csv_file, index=False)
                print(f"Created CSV copy with {len(combined_df)} records")
                
            else:
                print("Master file doesn't exist")
        else:
            print("Headers don't match expected format")
    else:
        print(f"Processed file {processed_file} not found")

if __name__ == "__main__":
    debug_csv_processing() 