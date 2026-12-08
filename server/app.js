import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import router from './routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const staticDirectory = process.env.VAZON_STATIC_PATH || path.join(__dirname, '../dist');
const app = express();

app.use(
  cors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:3002',
      'http://localhost:3003',
      'http://localhost:3004',
      'http://localhost:3005',
      'http://localhost:3006',
    ],
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/api', router);
app.use(express.static(staticDirectory));
app.get('*', (_req, res) => {
  res.sendFile(path.join(staticDirectory, 'index.html'));
});

export default app;
