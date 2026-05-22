with open("game.js", "r", encoding="utf-8") as f:
    lines = f.readlines()

in_classes = False
for i, line in enumerate(lines):
    if "const CharacterClasses" in line or "const CLASSES" in line or "CharacterClasses =" in line:
        in_classes = True
    if in_classes:
        print(f"{i+1}: {line.strip()}")
        if "}" in line and line.startswith("}"): # rough end check
            in_classes = False
