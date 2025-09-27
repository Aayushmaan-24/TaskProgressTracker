// app.js (ES module)
const STORAGE_KEY = 'todo.tasks.v1';

const qs = sel => document.querySelector(sel);
const qsa = sel => Array.from(document.querySelectorAll(sel));

const taskForm = qs('#taskForm');
const taskInput = qs('#taskInput');
const taskListEl = qs('#taskList');
const emptyEl = qs('#empty');
const countEl = qs('#count');
const filters = qsa('.filter');
const clearCompletedBtn = qs('#clearCompleted');
const clearAllBtn = qs('#clearAll');
const progressBarEl = qs('#progressBar'); // Get reference to the new progress bar element

let tasks = []; // {id, text, completed, created}
let filter = 'all';
let selectedTaskId = null;

/* ----- Persistence ----- */
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    tasks = raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to load tasks', e);
    tasks = [];
  }
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (e) {
    console.error('Failed to save tasks', e);
  }
}

/* ----- Utilities ----- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);

function taskCountText() {
  const n = tasks.length;
  return n === 1 ? '1 task' : `${n} tasks`;
}

/* ----- Rendering ----- */
function render() {
  // Filter tasks based on the current filter
  const list = tasks.filter(t => {
    if (filter === 'all') return true;
    if (filter === 'active') return !t.completed;
    return t.completed;
  });

  // Clear the current task list display
  taskListEl.innerHTML = '';

  if (list.length === 0) {
    emptyEl.style.display = 'block'; // Show "No tasks" message
  } else {
    emptyEl.style.display = 'none'; // Hide "No tasks" message
    // Render each task
    for (const task of list) {
      const li = document.createElement('li');
      li.className = 'task-item';
      li.dataset.id = task.id;

      // Checkbox element
      const cb = document.createElement('button');
      cb.className = 'task-checkbox' + (task.completed ? ' completed' : '');
      cb.setAttribute('aria-pressed', String(!!task.completed));
      cb.title = task.completed ? 'Mark as active' : 'Mark as completed';
      cb.innerHTML = task.completed ? '✓' : '';

      cb.addEventListener('click', () => {
        toggleComplete(task.id);
      });

      // Task text element
      const text = document.createElement('p');
      text.className = 'task-text' + (task.completed ? ' completed' : '');
      text.textContent = task.text;
      text.tabIndex = 0; // Make it focusable for keyboard interaction
      text.addEventListener('dblclick', () => beginEdit(task.id, text));
      text.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') beginEdit(task.id, text);
      });

      // Action buttons (Edit, Delete)
      const actions = document.createElement('div');
      actions.className = 'task-actions';

      const editBtn = document.createElement('button');
      editBtn.className = 'icon-btn';
      editBtn.title = 'Edit';
      editBtn.textContent = '✎';
      editBtn.addEventListener('click', () => beginEdit(task.id, text));

      const delBtn = document.createElement('button');
      delBtn.className = 'icon-btn';
      delBtn.title = 'Delete';
      delBtn.textContent = '🗑';
      delBtn.addEventListener('click', () => removeTask(task.id));

      actions.append(editBtn, delBtn);

      li.append(cb, text, actions);
      taskListEl.appendChild(li);
    }
  }

  // Update the task count display
  countEl.textContent = taskCountText();

  // --- Progress Bar Update ---
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.completed).length;
  // Calculate percentage, handle division by zero if no tasks
  const progressPercentage = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  // Update the width of the progress bar
  progressBarEl.style.width = `${progressPercentage}%`;
  // Update the aria-label for accessibility, announcing the current progress
  qs('.progress-container').setAttribute('aria-label', `Task completion progress: ${progressPercentage}%`);
  // --- End Progress Bar Update ---


  // Update active state of filter buttons
  filters.forEach(f => {
    const isActive = f.dataset.filter === filter;
    f.classList.toggle('active', isActive);
    f.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  // Save current tasks to local storage
  save();
}

/* ----- Task operations ----- */
function addTask(text) {
  const t = { id: uid(), text: text.trim(), completed: false, created: Date.now() };
  if (!t.text) return; // Don't add empty tasks
  tasks.unshift(t); // Add new task to the beginning of the array
  render(); // Re-render the list
}

function removeTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  if (selectedTaskId === id) selectedTaskId = null; // Deselect if the removed task was selected
  render(); // Re-render the list
}

function toggleComplete(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return; // Task not found
  t.completed = !t.completed; // Toggle completion status
  render(); // Re-render the list
}

function clearCompleted() {
  tasks = tasks.filter(t => !t.completed); // Keep only active tasks
  render(); // Re-render the list
}

function clearAll() {
  tasks = []; // Clear all tasks
  selectedTaskId = null; // Reset selection
  render(); // Re-render the list
}

function beginEdit(id, textEl) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  // Create an input element to replace the task text
  const input = document.createElement('input');
  input.type = 'text';
  input.value = task.text;
  input.className = 'edit-input'; // Custom class for potential styling
  input.style.flex = '1'; // Make input take available space
  input.style.fontSize = '1rem';
  input.style.padding = '8px';
  input.style.borderRadius = '6px';
  input.style.border = '1px solid rgba(255,255,255,0.04)';
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') finishEdit();
    if (e.key === 'Escape') cancelEdit();
  });
  // Ensure the input gets focus and cursor is at the end
  input.addEventListener('focus', () => {
    input.selectionStart = input.selectionEnd = input.value.length;
  });

  // Function to save the edited task
  function finishEdit() {
    const v = input.value.trim();
    if (v) {
      task.text = v; // Update task text if not empty
    } else {
      removeTask(task.id); // Remove task if input is empty after trim
      return; // Exit early to prevent further rendering steps
    }
    render(); // Re-render to show updated text and exit edit mode
  }
  // Function to cancel editing
  function cancelEdit() {
    render(); // Re-render without changes, exiting edit mode
  }

  // Replace the text element with the input field
  textEl.replaceWith(input);
  input.focus(); // Focus the input field
}

/* ----- Event Listeners ----- */
taskForm.addEventListener('submit', (e) => {
  e.preventDefault(); // Prevent default form submission
  const v = taskInput.value.trim();
  if (!v) return; // Do nothing if input is empty
  addTask(v); // Add the new task
  taskInput.value = ''; // Clear the input field
  taskInput.focus(); // Keep focus on input for quick add
});

// Add event listeners to filter buttons
filters.forEach(btn => {
  btn.addEventListener('click', () => {
    filter = btn.dataset.filter; // Update current filter
    render(); // Re-render tasks based on new filter
  });
});

// Add event listener for clearing completed tasks
clearCompletedBtn.addEventListener('click', () => {
  clearCompleted();
});

// Add event listener for clearing all tasks with confirmation
clearAllBtn.addEventListener('click', () => {
  if (!confirm('Clear all tasks? This cannot be undone.')) return;
  clearAll();
});

/* Keyboard shortcuts */
document.addEventListener('keydown', (e) => {
  // Escape key clears the input field
  if (e.key === 'Escape') {
    taskInput.value = '';
    taskInput.blur(); // Remove focus from input
  }
  // 'E' key (case-insensitive) to edit the first task
  if (e.key.toLowerCase() === 'e') {
    // Find the first task in the current filtered list
    const firstTaskElement = taskListEl.querySelector('.task-item .task-text');
    if (firstTaskElement) {
      // Find the corresponding task data to get its ID
      const taskId = firstTaskElement.closest('.task-item').dataset.id;
      beginEdit(taskId, firstTaskElement);
    }
  }
});

/* ----- Initialization ----- */
load(); // Load tasks from local storage when the app starts
render(); // Render the initial state of tasks