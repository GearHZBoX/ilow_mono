import { FastifyServerOptions } from "fastify";

const appConfig: FastifyServerOptions = {
  logger: {
    level: "debug",
    timestamp: true,
    transport: {
      target: "pino-pretty",
      options: {
        translateTime: "HH:MM:ss Z",
        ignore: "pid,hostname",
      },
    },
  },
};

export const customConfig = {
  port: process.env.PORT || 3000,
  accessTokenExpireIn: 900,
  refreshTokenExpireIn: 3600 * 24 * 7,
  refreshTokenSecret: "jklmlaosfk10001jkfpdoajfjq3",
};

export default appConfig;
