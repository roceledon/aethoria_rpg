import re

file_path = r"c:\Users\roberto\OneDrive\Documentos\proyecto_rpg\game.js"
with open(file_path, "r", encoding="utf-8") as f:
    lines = f.readlines()

for idx, line in enumerate(lines):
    if 'io(' in line or 'socket' in line and '=' in line and idx < 20:
        print(f"Line {idx+1}: {line.strip()}")
