import mongoose from 'mongoose';

export const connectDB = async () => {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing. Copy server/.env.example to server/.env and add your MongoDB Atlas URI.');
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(process.env.MONGO_URI);
  console.log(`MongoDB connected: ${conn.connection.host}`);
};
