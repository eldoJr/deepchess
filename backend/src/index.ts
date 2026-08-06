import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import { initSocket } from './sockets';
import { router } from './routes';
import { errorHandler } from './middleware/errorHandler';

const app = express();
const httpServer = createServer(app);

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }));
app.use(express.json());

app.use('/api', router);
app.use(errorHandler);

initSocket(httpServer);

const PORT = process.env.PORT ?? 4000;
httpServer.listen(PORT, () => console.log(`Server running on port ${PORT}`));

export { app };
