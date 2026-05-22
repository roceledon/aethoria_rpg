import sys
sys.stdout.reconfigure(encoding='utf-8')

with open("game.js", "r", encoding="utf-8") as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if "socket.on(" in line:
        # Print the line and the next few lines
        print(f"--- Line {i+1} ---")
        for j in range(i, min(i+5, len(lines))):
            print(lines[j].strip())
