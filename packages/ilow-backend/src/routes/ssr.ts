import { FastifyInstance } from "fastify";
import factories from "../ssr/entry";

async function ssrRoutes(fastify: FastifyInstance, options: any) {
  fastify.post("/api/fetchSSRComponent", async (req, reply) => {
    const { component, props = {} } = req.body as any;

    const factory = factories[component];
    if (!factory) {
      reply.status(404).send({
        statusMessage: "component not found",
        statusCode: 404,
      });
      return;
    }
    const html = factory(props);

    console.log("html", html);

    return {
      statusCode: 0,
      data: {
        html,
      },
    };
  });
}

export default ssrRoutes;
