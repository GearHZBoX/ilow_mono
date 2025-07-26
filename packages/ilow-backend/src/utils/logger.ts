import { FastifyLogFn } from "fastify";
import { fastify } from ".."

export const log: FastifyLogFn = (...message: any[]) => {
  const [msg, ...remain] = message;
  fastify.log.info(msg, ...remain);
}

export const error = (...err: any[]) => {
  const [error, ...remain] = err;
  fastify.log.error(error, ...remain);
}