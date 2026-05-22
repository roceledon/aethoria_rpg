with open("style.css", "r", encoding="utf-8") as f:
    for i, line in enumerate(f):
        if any(k in line.lower() for k in ["inventory", "gear", "use-item"]):
            print(f"{i+1}: {line.strip()}")
