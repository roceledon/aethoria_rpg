import re

with open("game.js", "r", encoding="utf-8") as f:
    for i, line in enumerate(f):
        if "socket.on" in line:
            print(f"{i+1}: {line.strip()}")
