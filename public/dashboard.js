// Dashboard JavaScript
// Check authentication
const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
if (!isLoggedIn) {
    window.location.href = '/auth.html';
}

const USER_ID = localStorage.getItem('userId') || "demo-user";
const userName = localStorage.getItem('userName') || 'User';

// Update user name in header
if (document.getElementById('userName')) {
    document.getElementById('userName').textContent = userName;
}

const API_BASE = "/api/tasks";

// Logout functionality
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to logout?')) {
            localStorage.removeItem('userName');
            localStorage.removeItem('isLoggedIn');
            localStorage.removeItem('userId');
            localStorage.removeItem('rememberMe');
            window.location.href = '/';
        }
    });
}

// Load dashboard data
async function loadDashboardData() {
    try {
        const url = new URL(API_BASE, window.location.origin);
        url.searchParams.set("userId", USER_ID);
        url.searchParams.set("sortBy", "createdAt");
        url.searchParams.set("order", "desc");
        
        const res = await fetch(url);
        if (!res.ok) {
            throw new Error('Failed to load tasks');
        }
        
        const tasks = await res.json();
        updateDashboard(tasks);
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        document.getElementById('recentTasks').innerHTML = 
            '<div class="empty-state">Failed to load tasks. Please try again.</div>';
    }
}

function updateDashboard(tasks) {
    // Calculate stats
    const total = tasks.length;
    const active = tasks.filter(t => !t.completed).length;
    const completed = tasks.filter(t => t.completed).length;
    const highPriority = tasks.filter(t => t.priority === 'high' && !t.completed).length;

    // Update stat cards
    document.getElementById('totalTasks').textContent = total;
    document.getElementById('activeTasks').textContent = active;
    document.getElementById('completedTasks').textContent = completed;
    document.getElementById('highPriorityTasks').textContent = highPriority;

    // Update task distribution
    const totalPercent = total > 0 ? 100 : 0;
    const activePercent = total > 0 ? Math.round((active / total) * 100) : 0;
    const completedPercent = total > 0 ? Math.round((completed / total) * 100) : 0;

    document.getElementById('activeFill').style.width = `${activePercent}%`;
    document.getElementById('completedFill').style.width = `${completedPercent}%`;
    document.getElementById('activePercent').textContent = `${activePercent}%`;
    document.getElementById('completedPercent').textContent = `${completedPercent}%`;

    // Update priority breakdown
    const highCount = tasks.filter(t => t.priority === 'high').length;
    const mediumCount = tasks.filter(t => t.priority === 'medium').length;
    const lowCount = tasks.filter(t => t.priority === 'low').length;

    document.getElementById('highCount').textContent = highCount;
    document.getElementById('mediumCount').textContent = mediumCount;
    document.getElementById('lowCount').textContent = lowCount;

    // Update recent tasks (top 5)
    const recentTasks = tasks.slice(0, 5);
    renderRecentTasks(recentTasks);
}

function renderRecentTasks(tasks) {
    const container = document.getElementById('recentTasks');
    
    if (tasks.length === 0) {
        container.innerHTML = '<div class="empty-state">No tasks yet. <a href="/todos.html">Create your first task</a></div>';
        return;
    }

    container.innerHTML = tasks.map(task => {
        const dueDate = task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date';
        const createdDate = new Date(task.createdAt).toLocaleDateString();
        
        return `
            <div class="task-item ${task.completed ? 'completed' : ''}" data-id="${task._id}">
                <input 
                    type="checkbox" 
                    class="task-checkbox" 
                    ${task.completed ? 'checked' : ''}
                    onchange="toggleTask('${task._id}', this.checked)"
                >
                <div class="task-info">
                    <div class="task-title">${escapeHtml(task.title)}</div>
                    <div class="task-meta">
                        <span>Due: ${dueDate}</span>
                        <span>Created: ${createdDate}</span>
                        <span class="priority-badge-small ${task.priority}">${task.priority}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function toggleTask(id, completed) {
    try {
        const res = await fetch(`${API_BASE}/${id}?userId=${encodeURIComponent(USER_ID)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ completed })
        });

        if (!res.ok) {
            throw new Error('Failed to update task');
        }

        // Reload dashboard data
        await loadDashboardData();
    } catch (error) {
        console.error('Error toggling task:', error);
        alert('Failed to update task. Please try again.');
        // Reload to reset checkbox
        await loadDashboardData();
    }
}

// Quick actions
document.getElementById('clearCompletedBtn')?.addEventListener('click', async () => {
    if (!confirm('Are you sure you want to clear all completed tasks?')) {
        return;
    }

    try {
        // Get all completed tasks
        const url = new URL(API_BASE, window.location.origin);
        url.searchParams.set("userId", USER_ID);
        const res = await fetch(url);
        const tasks = await res.json();
        
        const completedTasks = tasks.filter(t => t.completed);
        
        // Delete each completed task
        for (const task of completedTasks) {
            await fetch(`${API_BASE}/${task._id}?userId=${encodeURIComponent(USER_ID)}`, {
                method: 'DELETE'
            });
        }

        // Reload dashboard
        await loadDashboardData();
        alert('Completed tasks cleared successfully!');
    } catch (error) {
        console.error('Error clearing completed tasks:', error);
        alert('Failed to clear completed tasks. Please try again.');
    }
});

document.getElementById('refreshBtn')?.addEventListener('click', async () => {
    await loadDashboardData();
});

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Initialize dashboard
loadDashboardData();

