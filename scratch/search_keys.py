import re

file_path = r"c:\Users\roberto\OneDrive\Documentos\proyecto_rpg\game.js"
with open(file_path, "r", encoding="utf-8") as f:
    lines = f.readlines()

for idx, line in enumerate(lines):
    if 'keydown' in line or 'keyup' in line or 'keypress' in line:
        print(f"Line {idx+1}: {line.strip()}")
