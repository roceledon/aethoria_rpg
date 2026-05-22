with open("server/server.js", "r", encoding="utf-8") as f:
    for i, line in enumerate(f):
        if "duel" in line.lower():
            print(f"{i+1}: {line.strip()}")
