import docx
import re
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH

def clean_text(text):
    # Remove markdown bold/italic
    text = text.replace('**', '').replace('*', '')
    return text.strip()

document = docx.Document()
style = document.styles['Normal']
font = style.font
font.name = 'Times New Roman'
font.size = Pt(12)

md_text = open(r'f:\Microproject\research_paper.md', 'r', encoding='utf-8').read()
lines = md_text.split('\n')

in_table = False
table_data = []

for line in lines:
    stripped = line.strip()
    
    # Handle Tables
    if stripped.startswith('|'):
        if not in_table:
            in_table = True
            table_data = []
        
        # Skip separator lines like | :--- |
        if re.match(r'\|[\s\-:|]+', stripped):
            continue
            
        cells = [clean_text(c) for c in stripped.split('|') if c.strip() or stripped.count('|') > 1]
        # split('|') on "| col1 | col2 |" gives ['', ' col1 ', ' col2 ', '']
        # We want the middle ones
        actual_cells = [clean_text(c) for c in stripped.split('|')][1:-1]
        if actual_cells:
            table_data.append(actual_cells)
        continue
    else:
        if in_table:
            # Render the table
            if table_data:
                rows = len(table_data)
                cols = len(table_data[0])
                table = document.add_table(rows=rows, cols=cols)
                table.style = 'Table Grid'
                for i, row_data in enumerate(table_data):
                    row_cells = table.rows[i].cells
                    for j, val in enumerate(row_data):
                        row_cells[j].text = val
            in_table = False
            table_data = []
            document.add_paragraph() # Add space after table

    # Handle Headings and paragraphs
    if stripped.startswith('# '):
        p = document.add_heading(clean_text(stripped[2:]), 0)
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif stripped.startswith('## '):
        document.add_heading(clean_text(stripped[3:]), 1)
    elif stripped.startswith('### '):
        document.add_heading(clean_text(stripped[4:]), 2)
    elif stripped.startswith('* '):
        document.add_paragraph(clean_text(stripped[2:]), style='List Bullet')
    elif stripped == '---':
        document.add_page_break()
    elif stripped != '':
        p = document.add_paragraph(clean_text(stripped))
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

document.save(r'f:\Microproject\Digital_Consent_Vault_Research_Paper.docx')
print("Successfully generated f:\Microproject\Digital_Consent_Vault_Research_Paper.docx")
