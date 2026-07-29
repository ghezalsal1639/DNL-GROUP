with open("src/pages/SettingsPage.tsx", "r") as f:
    lines = f.readlines()

out = []
skip = False
for line in lines:
    if "</div>grid grid-cols-1 sm:grid-cols-2 gap-4\">" in line:
        out.append('                  </div>\n')
        # Skip the duplicate buttons code I injected
        skip = True
        continue
    
    if skip and "</div>" in line and "</div>" in line:
        pass # Wait, let me just find what I injected exactly.
