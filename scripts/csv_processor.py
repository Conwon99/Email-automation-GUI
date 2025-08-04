import pandas as pd
import os
import glob
from datetime import datetime
import shutil
import subprocess
import platform

class CSVProcessor:
    def __init__(self, folder_path='.', master_file='master_businesses.xlsx'):
        self.folder_path = folder_path
        self.master_file = master_file
        self.processed_folder = 'processed_csvs'
        
        # Create processed folder if it doesn't exist
        if not os.path.exists(self.processed_folder):
            os.makedirs(self.processed_folder)
    
    def find_new_csv_files(self):
        """Find all CSV files in the folder that haven't been processed"""
        csv_files = glob.glob(os.path.join(self.folder_path, '*.csv'))
        
        # Filter out files we don't want to process
        exclude_patterns = ['master_', 'sample_', 'filtered_', 'Sheet']
        new_files = []
        
        for file in csv_files:
            filename = os.path.basename(file)
            if not any(pattern in filename for pattern in exclude_patterns):
                new_files.append(file)
        
        return new_files
    
    def clean_and_format_csv(self, file_path, search_query=""):
        """Clean and format a CSV file"""
        try:
            print(f"=== Cleaning and Formatting CSV ===")
            print(f"File: {os.path.basename(file_path)}")
            print(f"Search query: '{search_query}'")
            
            # Read the CSV file
            df = pd.read_csv(file_path)
            
            print(f"✓ Successfully read CSV file")
            print(f"Original shape: {df.shape}")
            print(f"Original columns: {list(df.columns)}")
            print(f"First few rows:")
            print(df.head())
            
            # Remove completely empty rows
            df = df.dropna(how='all')
            
            # Create standardized column mapping
            standardized_df = pd.DataFrame()
            
            # Check if the CSV has the expected headers: Name, Profession, Number, Website
            expected_headers = ['Name', 'Profession', 'Number', 'Website']
            actual_headers = [col.strip() for col in df.columns]
            
            # Check for Google-style CSV with rating and reviews
            # Look for patterns in the data rather than column headers
            has_rating_column = False
            has_reviews_column = False
            
            # Check if any column contains rating-like values (5.0, 4.8, etc.)
            for col in df.columns:
                if df[col].astype(str).str.match(r'^\d+\.\d+$').any():
                    has_rating_column = True
                if df[col].astype(str).str.match(r'^$$\d+$$$').any():
                    has_reviews_column = True
            
            if all(header in actual_headers for header in expected_headers):
                # Use the exact column names from the CSV
                standardized_df['Name'] = df['Name']
                standardized_df['Profession'] = df['Profession']
                standardized_df['Phone'] = df['Number']  # Map Number to Phone
                standardized_df['Website'] = df['Website']
            elif has_rating_column and has_reviews_column:
                # Handle Google-style CSV with rating and reviews
                print("Detected Google-style CSV with ratings and reviews")
                
                # Map columns based on typical Google CSV structure
                # Column 0: Business Name, Column 1: Rating, Column 2: Reviews, Column 3: Profession, Column 4: Phone, Column 5: Website
                if len(df.columns) >= 6:
                    standardized_df['Name'] = df.iloc[:, 0]  # Business name
                    standardized_df['Rating'] = df.iloc[:, 1]  # Rating (e.g., "5.0")
                    standardized_df['Reviews'] = df.iloc[:, 2]  # Number of reviews (e.g., "(16)")
                    standardized_df['Profession'] = df.iloc[:, 3]  # Profession
                    standardized_df['Phone'] = df.iloc[:, 4]  # Phone number
                    standardized_df['Website'] = df.iloc[:, 5]  # Website
                else:
                    print(f"Warning: Google-style CSV file {file_path} doesn't have enough columns")
                    return None
            elif len(df.columns) >= 6:
                # Fallback: Check if this looks like a Google CSV by examining the data patterns
                # Look for columns with rating patterns and review patterns
                rating_col = None
                reviews_col = None
                
                for i, col in enumerate(df.columns):
                    col_data = df[col].astype(str)
                    if col_data.str.match(r'^\d+\.\d+$').any():
                        rating_col = i
                    if col_data.str.match(r'^$$\d+$$$').any():
                        reviews_col = i
                
                if rating_col is not None and reviews_col is not None:
                    print("Detected Google-style CSV by data pattern analysis")
                    standardized_df['Name'] = df.iloc[:, 0]  # Business name
                    standardized_df['Rating'] = df.iloc[:, rating_col]  # Rating
                    standardized_df['Reviews'] = df.iloc[:, reviews_col]  # Reviews
                    standardized_df['Profession'] = df.iloc[:, 3]  # Profession
                    standardized_df['Phone'] = df.iloc[:, 4]  # Phone number
                    standardized_df['Website'] = df.iloc[:, 5]  # Website
                else:
                    # Fallback to positional mapping for backward compatibility
                    if len(df.columns) >= 4:
                        standardized_df['Name'] = df.iloc[:, 0]  # First column is name
                        standardized_df['Profession'] = df.iloc[:, 1]  # Second column is profession
                        standardized_df['Phone'] = df.iloc[:, 2]  # Third column is phone/number
                        standardized_df['Website'] = df.iloc[:, 3]  # Fourth column is website
                    else:
                        print(f"Warning: CSV file {file_path} doesn't have enough columns")
                        return None
            else:
                # Fallback to positional mapping for backward compatibility
                if len(df.columns) >= 4:
                    standardized_df['Name'] = df.iloc[:, 0]  # First column is name
                    standardized_df['Profession'] = df.iloc[:, 1]  # Second column is profession
                    standardized_df['Phone'] = df.iloc[:, 2]  # Third column is phone/number
                    standardized_df['Website'] = df.iloc[:, 3]  # Fourth column is website
                else:
                    print(f"Warning: CSV file {file_path} doesn't have enough columns")
                    return None
            
            # Remove rows where name is empty
            standardized_df = standardized_df[standardized_df['Name'].notna() & (standardized_df['Name'] != '')]
            
            # Add metadata columns - Search_Query as first column
            standardized_df.insert(0, 'Search_Query', search_query if search_query else "Unknown")
            standardized_df['Date_Added'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            standardized_df['Source_File'] = os.path.basename(file_path)
            
            # Determine if has website
            standardized_df['Has_Website'] = standardized_df['Website'].apply(
                lambda x: 'Yes' if pd.notna(x) and str(x).strip() and str(x).strip().lower() not in ['', 'nan'] else 'No'
            )
            
            # Add empty email column for future use
            standardized_df['Email'] = ''
            
            # Add Email Status column for tracking email sending
            standardized_df['Email_Status'] = ''
            
            # Add View Status column for tracking website review status
            standardized_df['View_Status'] = ''
            
            # Add Rating and Reviews columns if they don't exist (for backward compatibility)
            if 'Rating' not in standardized_df.columns:
                standardized_df['Rating'] = ''
            if 'Reviews' not in standardized_df.columns:
                standardized_df['Reviews'] = ''
            
            # Reorder columns: Search_Query, Profession, Name, Rating, Reviews, Phone, Website, Has_Website, Email, Email_Status, View_Status, Date_Added, Source_File
            column_order = ['Search_Query', 'Profession', 'Name', 'Rating', 'Reviews', 'Phone', 'Website', 'Has_Website', 'Email', 'Email_Status', 'View_Status', 'Date_Added', 'Source_File']
            standardized_df = standardized_df[column_order]
            
            # Clean up data
            standardized_df = standardized_df.fillna('')
            
            print(f"Cleaned shape: {standardized_df.shape}")
            print(f"Records with websites: {sum(standardized_df['Has_Website'] == 'Yes')}")
            
            return standardized_df
            
        except Exception as e:
            print(f"Error processing {file_path}: {e}")
            return None
    
    def create_master_file_if_not_exists(self):
        """Create master file with correct structure if it doesn't exist"""
        if not os.path.exists(self.master_file):
            print(f"Creating master file: {self.master_file}")
            empty_columns = [
                'Name', 'Profession', 'Phone', 'Website', 'Email', 
                'Has_Website', 'Date_Added', 'Search_Query', 
                'Call_Status', 'Call_Notes', 'Rating', 'Reviews',
                'Email_Status', 'View_Status'
            ]
            empty_df = pd.DataFrame(columns=empty_columns)
            empty_df.to_excel(self.master_file, index=False)
            print(f"Created empty master file with columns: {empty_columns}")
            
            # Also create CSV copy for GUI
            self.create_csv_copy()
            return True
        else:
            print(f"Master file already exists: {self.master_file}")
            return False

    def create_csv_copy(self):
        """Create a CSV copy of the master Excel file for GUI consumption"""
        try:
            if os.path.exists(self.master_file):
                # Read the Excel file
                df = pd.read_excel(self.master_file)
                
                # Create CSV copy in the root directory (same as Excel file)
                csv_file = os.path.join(os.path.dirname(self.master_file), 'master_businesses.csv')
                df.to_csv(csv_file, index=False)
                print(f"Created CSV copy: {csv_file}")
                print(f"CSV file contains {len(df)} records")
                return True
            else:
                print("Master Excel file doesn't exist yet")
                return False
        except Exception as e:
            print(f"Error creating CSV copy: {e}")
            return False

    def copy_excel_to_public(self):
        """Copy the Excel file to the public folder for web access"""
        try:
            if os.path.exists(self.master_file):
                public_folder = os.path.join(os.path.dirname(self.master_file), 'public')
                if not os.path.exists(public_folder):
                    os.makedirs(public_folder)
                
                public_file = os.path.join(public_folder, 'master_businesses.xlsx')
                shutil.copy2(self.master_file, public_file)
                print(f"Copied Excel file to public folder: {public_file}")
                return True
            else:
                print("Master Excel file doesn't exist yet")
                return False
        except Exception as e:
            print(f"Error copying Excel file to public: {e}")
            return False

    def append_to_master(self, new_data):
        """Append new data to master file"""
        try:
            print(f"=== Appending to Master File ===")
            print(f"New data shape: {new_data.shape}")
            print(f"New data columns: {list(new_data.columns)}")
            print(f"New data sample:")
            print(new_data.head())
            
            # Check if master file exists
            if os.path.exists(self.master_file):
                # Read existing master file
                existing_df = pd.read_excel(self.master_file)
                print(f"✓ Existing master file has {len(existing_df)} records")
                
                # Check for duplicates before adding
                duplicates_found = 0
                new_records = []
                
                for idx, new_row in new_data.iterrows():
                    is_duplicate = False
                    
                    # Check for duplicates based on multiple criteria
                    for _, existing_row in existing_df.iterrows():
                        # Check exact name match
                        if (pd.notna(new_row['Name']) and pd.notna(existing_row['Name']) and 
                            str(new_row['Name']).strip().lower() == str(existing_row['Name']).strip().lower()):
                            is_duplicate = True
                            break
                        
                        # Check website match (if both have websites)
                        if (pd.notna(new_row['Website']) and pd.notna(existing_row['Website']) and 
                            str(new_row['Website']).strip().lower() == str(existing_row['Website']).strip().lower() and
                            str(new_row['Website']).strip() != ''):
                            is_duplicate = True
                            break
                        
                        # Check phone match (if both have phone numbers)
                        if (pd.notna(new_row['Phone']) and pd.notna(existing_row['Phone']) and 
                            str(new_row['Phone']).strip().lower() == str(existing_row['Phone']).strip().lower() and
                            str(new_row['Phone']).strip() != ''):
                            is_duplicate = True
                            break
                        
                        # Check email match (if both have emails)
                        if (pd.notna(new_row['Email']) and pd.notna(existing_row['Email']) and 
                            str(new_row['Email']).strip().lower() == str(existing_row['Email']).strip().lower() and
                            str(new_row['Email']).strip() != ''):
                            is_duplicate = True
                            break
                        
                        # Check name + profession combination
                        if (pd.notna(new_row['Name']) and pd.notna(existing_row['Name']) and 
                            pd.notna(new_row['Profession']) and pd.notna(existing_row['Profession']) and
                            str(new_row['Name']).strip().lower() == str(existing_row['Name']).strip().lower() and
                            str(new_row['Profession']).strip().lower() == str(existing_row['Profession']).strip().lower()):
                            is_duplicate = True
                            break
                    
                    if is_duplicate:
                        duplicates_found += 1
                        print(f"Duplicate found and skipped: {new_row['Name']} ({new_row['Profession']})")
                    else:
                        new_records.append(new_row)
                
                if duplicates_found > 0:
                    print(f"Skipped {duplicates_found} duplicate records")
                
                if new_records:
                    # Create DataFrame from new records
                    new_records_df = pd.DataFrame(new_records)
                    
                    # Combine with existing data
                    combined_df = pd.concat([existing_df, new_records_df], ignore_index=True)
                    print(f"Added {len(new_records_df)} new unique records")
                else:
                    combined_df = existing_df
                    print("No new unique records to add")
                
            else:
                # Create empty master file with correct structure
                print("Creating new master file with correct structure")
                empty_columns = [
                    'Name', 'Profession', 'Phone', 'Website', 'Email', 'Email_Status',
                    'Has_Website', 'Date_Added', 'Search_Query', 
                    'Call_Status', 'Call_Notes', 'Rating', 'Reviews'
                ]
                empty_df = pd.DataFrame(columns=empty_columns)
                empty_df.to_excel(self.master_file, index=False)
                print(f"Created empty master file with columns: {empty_columns}")
                
                combined_df = new_data
            
            # Sort by Date_Added (newest first) and then by Has_Website (Yes first)
            combined_df['Date_Added_Sort'] = pd.to_datetime(combined_df['Date_Added'])
            combined_df = combined_df.sort_values(['Date_Added_Sort', 'Has_Website'], 
                                                ascending=[False, False])
            combined_df = combined_df.drop('Date_Added_Sort', axis=1)
            
            # Save to CSV first (primary data source)
            csv_file = os.path.join(os.path.dirname(self.master_file), 'master_businesses.csv')
            combined_df.to_csv(csv_file, index=False)
            print(f"CSV file updated with {len(combined_df)} total records: {csv_file}")
            
            # Save to Excel (secondary copy)
            combined_df.to_excel(self.master_file, index=False)
            print(f"Excel file updated with {len(combined_df)} total records: {self.master_file}")
            
            # Copy Excel file to public folder for web access
            self.copy_excel_to_public()
            
            return True
            
        except Exception as e:
            print(f"Error updating master file: {e}")
            return False

    def process_all_new_files(self, search_query="", file_paths=None):
        """Process CSV files - either from command line arguments or from folder"""
        print(f"=== Processing Files ===")
        print(f"Search query: '{search_query}'")
        print(f"File paths provided: {file_paths}")
        
        if file_paths:
            # Process files passed as arguments
            new_files = file_paths
            print(f"✓ Processing {len(new_files)} uploaded files")
        else:
            # Process files found in folder
            new_files = self.find_new_csv_files()
            if not new_files:
                print("❌ No new CSV files found to process")
                return
            print(f"✓ Found {len(new_files)} new CSV files to process")
        
        print(f"Files to process: {new_files}")
        
        for i, file_path in enumerate(new_files, 1):
            print(f"\n--- Processing File {i}/{len(new_files)}: {os.path.basename(file_path)} ---")
            try:
                # Check if file exists
                if not os.path.exists(file_path):
                    print(f"❌ File does not exist: {file_path}")
                    continue
                
                print(f"✓ File exists: {file_path}")
                
                # Clean and format the CSV
                processed_data = self.clean_and_format_csv(file_path, search_query)
                
                if processed_data is not None and not processed_data.empty:
                    print(f"✓ Successfully processed data: {len(processed_data)} records")
                    # Append to master file
                    self.append_to_master(processed_data)
                    
                    # Move processed file to processed folder
                    filename = os.path.basename(file_path)
                    processed_path = os.path.join(self.processed_folder, filename)
                    shutil.move(file_path, processed_path)
                    print(f"✓ Moved {filename} to processed folder")
                else:
                    print(f"❌ No valid data found in {os.path.basename(file_path)}")
                    
            except Exception as e:
                print(f"❌ Error processing {file_path}: {e}")
                import traceback
                traceback.print_exc()
        
        print(f"=== File Processing Complete ===")

def main():
    print("=== Python CSV Processor Started ===")
    
    # Initialize processor
    processor = CSVProcessor()
    print(f"Processor initialized with folder: {processor.folder_path}")
    print(f"Master file path: {processor.master_file}")
    
    # Create master file if it doesn't exist
    processor.create_master_file_if_not_exists()
    
    # Get command line arguments
    import sys
    search_query = ""
    file_paths = []
    
    print(f"Command line arguments: {sys.argv}")
    
    if len(sys.argv) > 1:
        # First argument is search query
        search_query = sys.argv[1].strip()
        # Remaining arguments are file paths
        file_paths = sys.argv[2:]
        print(f"Search query: '{search_query}'")
        print(f"File paths to process: {file_paths}")
    else:
        print("No command line arguments provided")
        # Only ask for input if running interactively
        try:
            search_query = input("Enter search query for these records (or press Enter to skip): ").strip()
        except EOFError:
            # Running non-interactively (e.g., from API)
            print("Running non-interactively (no input available)")
            pass
    
    # Process files
    print("=== Starting File Processing ===")
    processor.process_all_new_files(search_query, file_paths)
    
    print(f"\nMaster file location: {os.path.abspath(processor.master_file)}")
    print("=== Python CSV Processor Finished ===")

if __name__ == "__main__":
    main()
