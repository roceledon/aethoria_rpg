with open("game.js", "r", encoding="utf-8") as f:
    for i, line in enumerate(f):
        if "player_update" in line:
            print(f"{i+1}: {line.strip()}")
