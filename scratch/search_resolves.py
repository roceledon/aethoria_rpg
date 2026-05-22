import re
import sys

if sys.version_info >= (3, 7):
    sys.stdout.reconfigure(encoding='utf-8')

with open('../game.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

def print_around(pattern, context=15):
    print(f"=== SEARCH FOR: {pattern} ===")
    regex = re.compile(pattern)
    for idx, line in enumerate(lines):
        if regex.search(line):
            print(f"Line {idx+1}: {line.strip()}")
            start = max(0, idx - context)
            end = min(len(lines), idx + context + 1)
            for j in range(start, end):
                prefix = "--> " if j == idx else "    "
                try:
                    print(f"{j+1:4d}:{prefix}{lines[j]}", end="")
                except Exception:
                    safe = lines[j].encode('ascii', errors='replace').decode('ascii')
                    print(f"{j+1:4d}:{prefix}{safe}", end="")
            print("\n" + "="*40 + "\n")

print_around(r'resolveSideQuest')
print_around(r'resolveRegionalDecision')
