import express from 'express';
import cors from 'cors';
import venmoRouter from './venmo.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ message: 'i am alive' });
});

app.use('/api/venmo', venmoRouter);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend server running on http://0.0.0.0:${PORT}`);
});
