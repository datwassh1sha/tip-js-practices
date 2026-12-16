-- Семь SELECT-запросов раздела 7 методички. Данные не изменяются.

-- Q1: все задачи с названием категории, порядок по id задачи.
SELECT t.id,
       t.title,
       t.completed,
       t.priority,
       t.category_id AS "categoryId",
       c.name       AS category_name
FROM public.tasks t
JOIN public.categories c ON c.id = t.category_id
ORDER BY t.id;

-- Q2: незавершённые задачи высокого приоритета в категории 2 (id 4 и 34).
SELECT t.id,
       t.title,
       t.completed,
       t.priority,
       t.category_id AS "categoryId"
FROM public.tasks t
WHERE t.completed = false
  AND t.priority = 'high'
  AND t.category_id = 2
ORDER BY t.id;

-- Q3: название содержит ПРОВЕР без учёта регистра (id 7 и 16).
SELECT t.id,
       t.title,
       t.priority,
       t.category_id AS "categoryId"
FROM public.tasks t
WHERE t.title ILIKE '%ПРОВЕР%'
ORDER BY t.id;

-- Q4: число задач в каждой категории, включая пустые (LEFT JOIN и count(t.id)).
SELECT c.id,
       c.name,
       count(t.id) AS tasks_count
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q5: число выполненных и невыполненных задач по категориям.
SELECT c.id,
       c.name,
       count(t.id) FILTER (WHERE t.completed)     AS completed_count,
       count(t.id) FILTER (WHERE NOT t.completed) AS active_count
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q6: категории, у которых не менее четырёх задач (HAVING).
SELECT c.id,
       c.name,
       count(t.id) AS tasks_count
FROM public.categories c
LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name
HAVING count(t.id) >= 4
ORDER BY c.id;

-- Q7: задача id 4 с именами полей API; category_id выводится как "categoryId".
SELECT t.id,
       t.title,
       t.completed,
       t.priority,
       t.category_id AS "categoryId"
FROM public.tasks t
WHERE t.id = 4
ORDER BY t.id;
