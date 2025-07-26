import mongoose from "mongoose";
import * as logger from "../utils/logger";
import { sleep } from "../utils/promise";

const auth = {
  username: 'admin',
  pwd: 'LatteBabe',
}

const host = '47.109.16.158:29193';

export async function connectDB() {
  while (true) {
    try {
      logger.log(`connecting database mongodb://${host}/ilow?authSource=ilow`);
      const connectString = `mongodb://${auth.username}:${auth.pwd}@${host}/ilow?authSource=ilow`;
      const db = await mongoose.connect(connectString, {
        connectTimeoutMS: 30000,
        socketTimeoutMS: 30000,
        maxPoolSize: 10,
        retryWrites: true,
        w: 'majority',
      });
      logger.log('连接成功');
      return db;
    } catch (err) {
      logger.error('连接失败, 5秒后重试', err);
      await sleep(5000);
    }
  }
}
