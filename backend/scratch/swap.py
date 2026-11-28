import re

with open('src/main/resources/templates/courses/lesson.html', 'r', encoding='utf-8') as f:
    content = f.read()

# Find the split-layout div
split_match = re.search(r'<div class="split-layout">', content)
if not split_match:
    print("Could not find split-layout")
    exit(1)

# The content looks like this:
# <div class="split-layout">
#     <!-- NỘI DUNG BÀI HỌC (Bên trái) -->
#     <div class="left-pane lesson-main">
#       ...
#     </div>
#              
#     <!-- KHU VỰC THỰC HÀNH / BÀI TẬP (Bên phải) -->
#     <div class="right-pane" id="practicePane">
#       ...
#     </div>
# </div>

# Let's just find the left pane and right pane using string indices
left_start = content.find('<!-- NỘI DUNG BÀI HỌC (Bên trái) -->')
right_start = content.find('<!-- KHU VỰC THỰC HÀNH / BÀI TẬP (Bên phải) -->')

if left_start == -1 or right_start == -1:
    print("Could not find pane comments")
    exit(1)

right_end = content.find('</main>', right_start)
# We need to find the exact end of the right pane, which is the </div> before </main>
# Actually, right pane ends right before </main> minus the closing </div> of split-layout.
# Let's extract blocks exactly.
left_block = content[left_start:right_start]

# Right block ends at the last </div> before </main>
main_end = content.find('</main>')
# find the closing </div> of split layout
split_end = content.rfind('</div>', right_start, main_end)
# find the closing </div> of right pane
right_end = content.rfind('</div>', right_start, split_end) + 6

right_block = content[right_start:right_end]

# Update class names and comments
new_right_block = right_block.replace('right-pane', 'practice-pane').replace('(Bên phải)', '(Bên trái)')
new_left_block = left_block.replace('left-pane', 'theory-pane').replace('(Bên trái)', '(Bên phải)')

# Reconstruct
before = content[:left_start]
after = content[right_end:]

new_content = before + new_right_block + '\n             \n             ' + new_left_block + after

with open('src/main/resources/templates/courses/lesson.html', 'w', encoding='utf-8') as f:
    f.write(new_content)

print("Swapped successfully")
