import sys
# Set standard output encoding to utf-8
sys.stdout.reconfigure(encoding='utf-8')

with open("game.js", "r", encoding="utf-8") as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if any(k in line.lower() for k in ["inventory", "gear", "pocion", "item", "hud", "ui", "display"]):
        print(f"{i+1}: {line.strip()}")
