import pandas as pd
import sys
import os
from datetime import datetime

def add_to_potential_leads(record_id, name, profession, website, email):
    """Add a record to potential leads"""
    try:
        # Create PotentialLeads.csv file
        leads_file = os.path.join(os.path.dirname(__file__), '..', 'PotentialLeads.csv')
        
        # Check if file exists
        if os.path.exists(leads_file):
            df = pd.read_csv(leads_file)
            print(f"Loaded existing PotentialLeads.csv with {len(df)} records")
        else:
            # Create new file with headers
            df = pd.DataFrame(columns=[
                'ID', 'Name', 'Profession', 'Website', 'Email', 
                'Date_Added', 'Email_Sent_Date', 'Status', 'Notes'
            ])
            print("Created new PotentialLeads.csv file")
        
        # Check if record already exists
        existing_record = df[df['ID'] == int(record_id)]
        if len(existing_record) > 0:
            print(f"Record {record_id} already exists in PotentialLeads.csv")
            return True
        
        # Add new record
        new_record = {
            'ID': int(record_id),
            'Name': name,
            'Profession': profession,
            'Website': website,
            'Email': email,
            'Date_Added': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'Email_Sent_Date': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'Status': 'Email Sent',
            'Notes': ''
        }
        
        df = pd.concat([df, pd.DataFrame([new_record])], ignore_index=True)
        
        # Save to CSV
        df.to_csv(leads_file, index=False)
        print(f"Added record {record_id} ({name}) to PotentialLeads.csv")
        
        return True
        
    except Exception as e:
        print(f"Error adding to potential leads: {e}")
        return False

def main():
    """Main function to handle command line arguments"""
    if len(sys.argv) != 6:
        print("Usage: python add_to_potential_leads.py <record_id> <name> <profession> <website> <email>")
        sys.exit(1)
    
    record_id = sys.argv[1]
    name = sys.argv[2]
    profession = sys.argv[3]
    website = sys.argv[4]
    email = sys.argv[5]
    
    print(f"=== Add to Potential Leads ===")
    print(f"Record ID: {record_id}")
    print(f"Name: {name}")
    print(f"Profession: {profession}")
    print(f"Website: {website}")
    print(f"Email: {email}")
    
    success = add_to_potential_leads(record_id, name, profession, website, email)
    
    if success:
        print("✓ Record added to potential leads successfully")
    else:
        print("✗ Failed to add record to potential leads")
        sys.exit(1)

if __name__ == '__main__':
    main() 