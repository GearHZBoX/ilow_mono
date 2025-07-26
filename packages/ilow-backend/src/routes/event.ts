import { FastifyInstance } from "fastify";
import Event from "../mongo/models/event.model";

async function eventRoutes (fastify: FastifyInstance, options: any) {
  
  fastify.post('/api/recordEvent', async (req, res) => {
    const { type, env, detail } = req.body as any;

    env.ip = req.ip;

    const dbRes = await Event.insertOne({
      type,
      env,
      detail,
    });

    return true;
  })
}

export default eventRoutes;