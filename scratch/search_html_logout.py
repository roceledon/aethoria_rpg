import re

file_path = r"c:\Users\roberto\OneDrive\Documentos\proyecto_rpg\index.html"
with open(file_path, "r", encoding="utf-8") as f:
    lines = f.readlines()

for idx, line in enumerate(lines):
    if any(k in line.lower() for k in ['logout', 'desconectar', 'salir', 'cerrar', 'session', 'desconexión']):
        print(f"Line {idx+1}: {line.strip()}")
