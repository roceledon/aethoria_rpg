import re

file_path = r"c:\Users\roberto\OneDrive\Documentos\proyecto_rpg\game.js"
with open(file_path, "r", encoding="utf-8") as f:
    lines = f.readlines()

patterns = [
    r'syncFromServer',
    r'TileMapEngine\.init',
    r'game_init',
    r'loadRegionMap',
    r'socket\.on\(\'game_init\'',
    r'disconnect',
    r'logout'
]

for pattern in patterns:
    print(f"\n--- Matches for: {pattern} ---")
    for idx, line in enumerate(lines):
        if re.search(pattern, line):
            print(f"Line {idx+1}: {line.strip()}")
