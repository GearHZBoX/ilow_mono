import { FastifyInstance } from "fastify";
import Site from "../mongo/models/site.model";

async function siteRoutes(fastify: FastifyInstance, options: any) {
  fastify.post(
    "/api/createSite",
    { onRequest: fastify.authenticate },
    async (req, reply) => {
      const { sitename, path, schema } = req.body as any;
      const { id: uid } = req.user as any;
      if (!sitename || !path) {
        return {
          statusCode: 1,
          statusMessage: "请填写站点名与路径",
        };
      }
      if (!schema) {
        return {
          statusCode: 1,
          statusMessage: "schema required",
        };
      }
      const exist = await Site.findOne({
        $or: [
          {
            path,
          },
        ],
      });

      if (exist) {
        let msg = "";
        if (exist.path === path) {
          msg = "站点路径已存在";
        }
        if (msg) {
          return {
            statusCode: 2,
            statusMessage: msg,
          };
        }
      }

      const dbRes = await Site.create({
        sitename,
        path,
        schema,
        uid,
      });

      return {
        statusCode: 0,
        data: dbRes,
      };
    }
  );

  fastify.get(
    "/api/listSites",
    { onRequest: fastify.authenticate },
    async (req, reply) => {
      const params = req.query as any;
      const { id } = req.user as any;
      const extraCondition: any = {};
      if (params.keyword) {
        extraCondition.$or = [
          { sitename: { $regex: params.keyword, $options: "i" } },
          { path: { $regex: params.keyword, $options: "i" } },
        ];
      }
      const sites = await Site.find(
        {
          uid: id,
          ...extraCondition,
        },
        {
          sitename: 1,
          path: 1,
          status: 1,
          publishedVersion: 1,
        }
      );

      return {
        statusCode: 0,
        data: {
          list: sites,
        },
      };
    }
  );

  fastify.post(
    "/api/saveSite",
    { onRequest: fastify.authenticate },
    async (req, reply) => {
      const { siteId, schema } = req.body as any;

      const site = await Site.findOne({
        _id: siteId,
      });

      if (!site) {
        return {
          statusCode: 1,
          statusMessage: "没有对应站点",
        };
      }

      site.schema = schema;
      await site.save();

      return {
        statusCode: 0,
      };
    }
  );

  fastify.post(
    "/api/updateSite",
    { onRequest: fastify.authenticate },
    async (req, reply) => {
      const { site, siteId } = req.body as any;

      const siteModel = await Site.findOne({
        _id: siteId,
      });

      if (!siteModel) {
        return {
          statusCode: 1,
          statusMessage: "没有对应站点",
        };
      }

      Object.keys(site).forEach((key) => {
        if (site.hasOwnProperty(key)) {
          siteModel[key] = site[key];
        }
      });
      const dbRes = await siteModel.save();

      return {
        statusCode: 0,
        // data: dbRes,
      };
    }
  );

  fastify.get(
    "/api/siteInfo",
    { onRequest: fastify.authenticate },
    async (req, reply) => {
      const { siteId } = req.query as any;

      // TODO: 权限控制

      const site = await Site.findOne({
        _id: siteId,
      });

      return {
        statusCode: 0,
        data: site,
      };
    }
  );

  fastify.post(
    "/api/delSite",
    { onRequest: fastify.authenticate },
    async (req, reply) => {
      const { siteId } = req.body as any;

      const site = await Site.findOne({
        _id: siteId,
      });

      if (!site) {
        return {
          statusCode: 1,
          statusMessage: "site is not exists",
        };
      }

      if (site.uid !== (req.user as any).id) {
        return {
          statusCode: 2,
          statusMessage: "not allowed",
        };
      }

      const dbRes = await site.deleteOne();

      return {
        statusCode: 0,
        data: dbRes,
      };
    }
  );

  fastify.post(
    "/api/publishSite",
    { onRequest: fastify.authenticate },
    async (req, reply) => {
      const { siteId, version, title, schema } = req.body as any;
      if (!siteId || !version || !title || !schema) {
        return {
          statusCode: 3,
          statusMessage: "lack parameters",
        };
      }
      const site = await Site.findOne({ _id: siteId });
      if (!site) {
        return {
          statusCode: 1,
          statusMessage: "site is not exists",
        };
      }
      if (site?.uid !== (req.user as any).id) {
        return {
          statusCode: 2,
          statusMessage: "not allowed",
        };
      }
      site.versions.push({ version, title, schema });
      site.publishedVersion = version;
      // 顺便保存 schema
      site.schema = schema;
      await site.save();

      return {
        statusCode: 0,
      };
    }
  );

  fastify.get("/api/publishedSite", async (req, reply) => {
    const { sitePath } = req.query as any;
    if (!sitePath) {
      return {
        statusCode: 1,
        statusMessage: "sitePath required",
      };
    }
    const site = await Site.findOne({
      path: sitePath,
    });
    if (!site) {
      return {
        statusCode: 2,
        statusMessage: "site is not exists",
      };
    }
    const { publishedVersion, versions } = site;
    const version = versions.find((v) => v.version === publishedVersion);
    if (!version) {
      return {
        statusCode: 3,
        statusMessage: "no published version",
      };
    }
    return {
      statusCode: 0,
      data: version,
    };
  });
}

export default siteRoutes;
