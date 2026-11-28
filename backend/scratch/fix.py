import re

with open('src/main/resources/templates/courses/lesson.html', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 1. Header (lines 1 to 91 in current file)
# The split layout starts at line 91: <div class="split-layout">
header = "".join(lines[0:91])

# 2. Practice pane (lines 92 to 131)
# It starts at: <!-- KHU VỰC THỰC HÀNH / BÀI TẬP (Bên trái) -->
practice = "".join(lines[91:132])

# 3. Theory pane (lines 1253 to 1443)
# It starts at <!-- NỘI DUNG BÀI HỌC (Bên phải) -->
theory = "".join(lines[1253:1443])

# 4. Modals and Scripts (lines 134 to 1252)
# Starts at <!-- Modal Sửa Bài Học -->
modals = "".join(lines[134:1253])

# 5. The very end (lines 1445 to end)
# <script th:src="@{/js/app.js}"></script>
# </body>
end_scripts = "".join(lines[1444:])

# Wait, the theory pane originally had the JS blocks inside it? NO!
# The JS blocks were AFTER the footer.
# Wait, let's look at the modals string. It ends at line 1252 (end of AI chat).
# Where is the footer?
# We can just assemble them:
# header
# practice
# theory
# </div> <!-- split-layout -->
# </main>
# modals
# end_scripts

with open('src/main/resources/templates/courses/lesson-fixed.html', 'w', encoding='utf-8') as f:
    f.write(header)
    f.write(practice)
    f.write(theory)
    f.write("        </div>\n    </main>\n\n")
    f.write(modals)
    # The end_scripts is just the final tags
    # Wait, did we lose the inline JS?
    # No, inline JS is inside modals! Let's check lines 135 to 1252.
    f.write(end_scripts)

print("Fixed layout generated.")
