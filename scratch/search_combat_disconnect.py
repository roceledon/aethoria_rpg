import re

file_path = r"c:\Users\roberto\OneDrive\Documentos\proyecto_rpg\server\combat.js"
with open(file_path, "r", encoding="utf-8") as f:
    lines = f.readlines()

for idx, line in enumerate(lines):
    if 'handledisconnect' in line.lower():
        print(f"Line {idx+1}: {line.strip()}")
