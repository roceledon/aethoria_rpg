import re
import sys

# Configure stdout to use utf-8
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
                except Exception as e:
                    # Fallback to ascii representation if printing fails
                    safe_line = lines[j].encode('ascii', errors='replace').decode('ascii')
                    print(f"{j+1:4d}:{prefix}{safe_line}", end="")
            print("\n" + "="*40 + "\n")

# Search for some key patterns
print_around(r'interact\s*\(')
print_around(r'movePlayer')
print_around(r'socket\.on\(\'interaction_result')
print_around(r'useItem')
print_around(r'key.*Space')
print_around(r'key.*1')
