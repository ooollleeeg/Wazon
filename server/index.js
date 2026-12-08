import app from './app.js';

const PORT = process.env.PORT || 3006;
app.listen(PORT, () => {
  console.log(`✓ Сервер запущен на http://localhost:${PORT}`);
  console.log('✓ Система реєстру об’єктів інформаційної діяльності активна');
});
