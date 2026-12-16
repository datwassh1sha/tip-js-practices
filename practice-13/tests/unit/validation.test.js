import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../../src/errors.js';
import { validateTaskInput } from '../../src/task-validation.js';
import { parseFilters, parsePositiveId } from '../../src/validation.js';

const categories = new Set([1, 2, 3]);
const valid = { title: 'Новая задача', priority: 'high', categoryId: 2 };

function isValidationError(detailsKey) {
  return (error) =>
    error instanceof ApiError &&
    error.status === 400 &&
    error.code === 'VALIDATION_ERROR' &&
    error.details !== undefined &&
    Object.hasOwn(error.details, detailsKey);
}

test('parsePositiveId принимает диапазон integer PostgreSQL', () => {
  assert.equal(parsePositiveId('1'), 1);
  assert.equal(parsePositiveId('2147483647'), 2147483647);
});

test('parsePositiveId отклоняет неоднозначные и недопустимые значения', () => {
  for (const value of ['0', '-1', '+1', '01', '1.0', ' 1', '2147483648', 'abc']) {
    assert.equal(parsePositiveId(value), null, value);
  }
});

test('parseFilters разбирает полный набор фильтров', () => {
  const params = new URLSearchParams({
    completed: 'false',
    priority: 'high',
    categoryId: '2',
    q: '  ПРОВЕР  ',
  });
  assert.deepEqual(parseFilters(params), {
    completed: false,
    priority: 'high',
    categoryId: 2,
    q: 'ПРОВЕР',
  });
});

test('parseFilters возвращает нейтральные значения без query', () => {
  assert.deepEqual(parseFilters(new URLSearchParams()), {
    completed: null,
    priority: null,
    categoryId: null,
    q: '',
  });
});

test('parseFilters отклоняет неизвестный и повторённый параметр', () => {
  assert.throws(
    () => parseFilters(new URLSearchParams('page=1')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
  assert.throws(
    () => parseFilters(new URLSearchParams('q=a&q=b')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
});

test('validateTaskInput нормализует POST без изменения исходного объекта', () => {
  const source = { title: '  Новая задача  ', priority: 'medium', categoryId: 2 };
  const result = validateTaskInput(source, { categoryIds: categories });
  assert.deepEqual(result, { title: 'Новая задача', priority: 'medium', categoryId: 2 });
  assert.equal(source.title, '  Новая задача  ');
  assert.notEqual(result, source);
});

test('validateTaskInput сохраняет false при частичном обновлении', () => {
  assert.deepEqual(
    validateTaskInput({ completed: false }, { partial: true, categoryIds: categories }),
    { completed: false },
  );
});

test('validateTaskInput отклоняет не-объект, массив и null', () => {
  for (const value of [null, [], 'text', 42, true]) {
    assert.throws(
      () => validateTaskInput(value, { categoryIds: categories }),
      (error) =>
        error instanceof ApiError && error.status === 400 && error.code === 'VALIDATION_ERROR',
      JSON.stringify(value),
    );
  }
});

test('validateTaskInput сообщает обязательные и неизвестные поля POST', () => {
  for (const key of ['title', 'priority', 'categoryId']) {
    const value = { ...valid };
    delete value[key];
    assert.throws(
      () => validateTaskInput(value, { categoryIds: categories }),
      isValidationError(key),
      key,
    );
  }
  for (const key of ['id', 'completed', 'extra']) {
    assert.throws(
      () =>
        validateTaskInput(
          { ...valid, [key]: key === 'completed' ? false : 1 },
          { categoryIds: categories },
        ),
      isValidationError(key),
      key,
    );
  }
});

test('validateTaskInput отклоняет пустой PATCH и несуществующую категорию', () => {
  assert.throws(
    () => validateTaskInput({}, { partial: true, categoryIds: categories }),
    isValidationError('body'),
  );
  assert.throws(
    () => validateTaskInput({ categoryId: 999 }, { partial: true, categoryIds: categories }),
    isValidationError('categoryId'),
  );
  assert.throws(
    () => validateTaskInput({ categoryId: '2' }, { categoryIds: categories }),
    isValidationError('categoryId'),
  );
});

test('validateTaskInput проверяет границы title, priority и тип completed', () => {
  const make = (patch) => ({ ...valid, ...patch });
  for (const title of ['', '   ', 'я'.repeat(101), 42, null]) {
    assert.throws(
      () => validateTaskInput(make({ title }), { categoryIds: categories }),
      isValidationError('title'),
      JSON.stringify(title),
    );
  }
  assert.equal(
    validateTaskInput(make({ title: ' ' + 'я'.repeat(100) + ' ' }), { categoryIds: categories })
      .title.length,
    100,
  );
  for (const priority of ['', 'HIGH', 'urgent', null]) {
    assert.throws(
      () => validateTaskInput(make({ priority }), { categoryIds: categories }),
      isValidationError('priority'),
      String(priority),
    );
  }
  for (const completed of ['false', 0, null]) {
    assert.throws(
      () => validateTaskInput({ completed }, { partial: true, categoryIds: categories }),
      isValidationError('completed'),
      JSON.stringify(completed),
    );
  }
});
