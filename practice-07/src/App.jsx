import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import { addTask, getTaskStats, removeTask, selectTasks, toggleTask, updateTask } from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState('');

  // Производные данные вычисляются при каждом рендере, без отдельных useState/useEffect.
  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = tasks.find(task => task.id === editingId) ?? null;

  const handleToggle = id => {
    const task = tasks.find(item => item.id === id);
    setTasks(previous => toggleTask(previous, id));
    setNotice(task ? `Статус задачи «${task.title}» изменён.` : '');
  };

  const handleEdit = id => setEditingId(id);

  const handleDelete = id => {
    // Подтверждение выполняется до setTasks; побочные действия не помещаются в updater.
    if (!window.confirm('Удалить задачу?')) return;
    setTasks(previous => removeTask(previous, id));
    if (editingId === id) setEditingId(null);
    setNotice('Задача удалена.');
  };

  const handleSave = value => {
    if (editingId === null) {
      setTasks(previous => {
        const nextId = previous.reduce((max, task) => Math.max(max, task.id), 0) + 1;
        return addTask(previous, value, nextId);
      });
      return true;
    }
    if (!tasks.some(task => task.id === editingId)) return false;
    setTasks(previous => updateTask(previous, editingId, value));
    setEditingId(null);
    return true;
  };

  const handleCancel = () => setEditingId(null);

  return (
    <main>
      <h1>Задачи на React</h1>
      <p>ПР7: данные в памяти. Обновление страницы восстанавливает исходный набор.</p>
      <TaskStats stats={stats} />
      <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
      <TaskForm
        key={editingId ?? 'new'}
        categories={categories}
        initialTask={editingTask}
        onSave={handleSave}
        onCancel={handleCancel}
      />
      {notice && <p role="status">{notice}</p>}
      <TaskList
        tasks={visibleTasks}
        categories={categories}
        onToggle={handleToggle}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </main>
  );
}
