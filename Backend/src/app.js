import express from 'express';
import { createServer } from "node:http";
import mongoose from 'mongoose';
import cors from 'cors';

import { connetcToSocket } from './controllers/socketManager.js';
import userRoutes from './routes/users.routes.js'

import dotenv from 'dotenv';
dotenv.config();

const url = process.env.Mongo_URL; 


const app = express();
const server = createServer(app);
const io = connetcToSocket(server);
const port = 8000;

app.use(cors());
app.use(express.json({ limit: '40kb' }));
app.use(express.urlencoded({ limit: '40kb', extended: true }));

//Routes
app.use('/api/v1/users', userRoutes);


const start = async () => {
  server.listen(port, () => {
    console.log(`server is listening on port ${port}`);
    mongoose.connect(url);
    console.log("Db connected");
    
  })
}

start();






