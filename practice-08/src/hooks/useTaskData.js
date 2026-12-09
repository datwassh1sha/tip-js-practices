import { useCallback, useEffect, useRef, useState } from 'react';

// Основное задание ПР8. Реализовать эффекты и операции по контракту методички.
// api передаётся зависимостью, поэтому хук проверяется без настоящей сети.
export function useTaskData({ api, filters }) {
  const [snapshot, setSnapshot] = useState({ tasks: [], categories: [], meta: { total: 0 } });
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);

  // Служебные ссылки: не вызывают рендер, но меняются синхронно.
  const mountedRef = useRef(false);
  const mutationRef = useRef(null);

  // Значения полей извлекаются до эффекта: зависимостью служит строка, а не объект filters.
  const { q = '', completed = '', priority = '', categoryId = '' } = filters ?? {};

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Размонтирование отменяет текущую мутацию и освобождает блокировку.
      mutationRef.current?.abort();
      mutationRef.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function load() {
      setStatus('loading');
      setError(null);
      try {
        const next = await api.loadInitialData({ q, completed, priority, categoryId }, { signal: controller.signal });
        if (!active) return; // запоздавший успех не заменяет свежие данные
        setSnapshot(next);
        setStatus('ready');
      } catch (caught) {
        if (!active) return; // запоздавшая ошибка не портит актуальный результат
        setError(caught);
        setStatus('error'); // последний успешный снимок сохраняется
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, q, completed, priority, categoryId, revision]);

  const refresh = useCallback(() => {
    setRevision(previous => previous + 1);
  }, []);

  const mutate = useCallback(async operation => {
    // Проверка монтирования и блокировки: ссылка выставляется до первого await.
    if (!mountedRef.current || mutationRef.current) return false;
    const controller = new AbortController();
    mutationRef.current = controller;
    setPending(true);
    setMutationError(null);
    try {
      await operation(controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return false;
      setRevision(previous => previous + 1); // новый GET выполнится с актуальными фильтрами
      return true;
    } catch (caught) {
      if (mountedRef.current && !controller.signal.aborted) setMutationError(caught);
      return false;
    } finally {
      // Освобождается только контроллер своей операции.
      if (mutationRef.current === controller) mutationRef.current = null;
      if (mountedRef.current) setPending(false);
    }
  }, []);

  const saveTask = useCallback(
    (id, value) =>
      mutate(signal =>
        id === null || id === undefined
          ? api.createTask(value, { signal })
          : api.updateTask(id, value, { signal }),
      ),
    [api, mutate],
  );

  const toggleTask = useCallback(
    task => mutate(signal => api.setTaskCompleted(task.id, !task.completed, { signal })),
    [api, mutate],
  );

  const deleteTask = useCallback(id => mutate(signal => api.deleteTask(id, { signal })), [api, mutate]);

  const resetData = useCallback(() => mutate(signal => api.resetDemoData({ signal })), [api, mutate]);

  return { snapshot, status, error, mutationError, pending, refresh, saveTask, toggleTask, deleteTask, resetData };
}
