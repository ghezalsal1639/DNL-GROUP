with open('src/pages/SettingsPage.tsx', 'r') as f:
    lines = f.readlines()

new_lines = []
skip = False
for i, line in enumerate(lines):
    if '</div>grid grid-cols-1 sm:grid-cols-2 gap-4\">' in line:
        new_lines.append('                  </div>\n')
        skip = True
        continue
    
    if skip and '                  <div className="pt-6 border-t border-neutral-100">' in line:
        skip = False
    
    if not skip:
        new_lines.append(line)

with open('src/pages/SettingsPage.tsx', 'w') as f:
    f.writelines(new_lines)

