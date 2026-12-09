// temp (КР3): CORS для проверочной страницы с curl-подобным клиентом.
import express from 'express';
import { createApp } from '../src/app.js';

const app = createApp();
app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  next();
});
app.listen(5507, '127.0.0.1', () => console.log('PR9 temp: http://127.0.0.1:5507/api'));
