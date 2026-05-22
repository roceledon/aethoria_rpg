import re

with open("game.js", "r", encoding="utf-8") as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if "Guerrero" in line and "skills" in line:
        print(f"{i+1}: {line.strip()}")
        # print next 20 lines
        for j in range(i, min(i+25, len(lines))):
            print(f"  {j+1}: {lines[j].strip()}")
