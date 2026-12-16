-- Вариант 7 по методичке: название содержит API без учёта регистра, плюс категория.
-- Ожидаемые id: 16 («Проверить учебный API», категория «Проект») и
-- 28 («Добавить фильтры API», категория «Проект»).
SELECT t.id,
       t.title,
       t.completed,
       t.priority,
       c.name AS category_name
FROM public.tasks t
JOIN public.categories c ON c.id = t.category_id
WHERE t.title ILIKE '%API%'
ORDER BY t.id;
