import Fastify, { FastifyReply, FastifyRequest } from "fastify";
import { connectDB } from "./mongo/connect";
import * as logger from "./utils/logger";
import routes from "./routes";
import appConfig, { customConfig } from "./config";
import fastifyCors from "@fastify/cors";
import path, { dirname } from "path";
import fs from "fs/promises";
import fastifyStatic from "@fastify/static";
import fastifyJwt from "@fastify/jwt";
import fastifyAuth from "@fastify/auth";
import fastifyCookie from "@fastify/cookie";
import User from "./mongo/models/user.model";
import { hashPassword, verifyPassword } from "./utils/pwd";
import { isDev } from "./utils/misc";
import { initRtcServer, initSfuServer } from "./rtc";
import SignalServer from "./rtc/signalServer";

export const fastify = Fastify({
  ...appConfig,
});

export const app = fastify;

app.register(fastifyCookie);
app.register(fastifyCors, {
  origin: true, // 反射请求源
  methods: ["GET", "PUT", "POST", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
  exposedHeaders: "*",
});

app.register(fastifyStatic, {
  root: path.join(__dirname, "../public"),
  list: false,
});

app.register(fastifyJwt, {
  secret: process.env.JWT_SECRET || "zxhjkdsoad14u8281jdidfoiejaiwefrn",
  sign: {
    expiresIn: customConfig.accessTokenExpireIn,
    algorithm: "HS256",
  },
  cookie: {
    cookieName: "access_token",
    signed: false,
  },
  verify: {
    maxAge: customConfig.accessTokenExpireIn,
  },
});
app.register(fastifyAuth);

app.setErrorHandler((error, req, reply) => {
  logger.error(error);
  const statusCode = error.statusCode || 500;
  reply.status(statusCode).send({
    statusMessage: error.message,
    error: "Internal Server Error",
    statusCode,
  });
});

app.addHook("onRequest", (request, reply, done) => {
  reply.header(
    "Content-Security-Policy",
    `default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline' cdn.example.com blob:;style-src 'self' 'unsafe-inline'; img-src * data: blob:; media-src * data: blob:;frame-src *; connect-src 'self' www.gstatic.com threejs.org data: blob:;`
  );
  reply.header("Timing-Allow-Origin", "*");
  done();
});

app.decorate(
  "authenticate",
  async function (req: FastifyRequest, reply: FastifyReply) {
    try {
      await req.jwtVerify();
    } catch (e) {
      const refreshToken = req.cookies.refresh_token;
      // 不存在 refreshToken
      if (!refreshToken) {
        logger.log("access_token invalid and refresh_token is not exists");
        reply.send(e);
        return;
      }

      const refreshTokenContent = fastify.jwt.decode(refreshToken);
      // refreshToken 内容为空
      if (!refreshTokenContent) {
        logger.log("refresh_token content is null");
        reply.send(e);
        return;
      }
      const { id } = refreshTokenContent as any;
      const user = await User.findById(id);
      // 找不到用户
      if (!user) {
        logger.log("refresh_token cannot match user");
        reply.send(e);
        return;
      }
      // 用户表没存 refreshToken
      if (!user.refreshToken) {
        logger.log(`user ${id} has no refresh_token`);
        reply.send(e);
        return;
      }

      // refreshToken 和写在库里的不一样
      if (
        !(await verifyPassword(refreshToken, user.refreshToken).catch((e) => {
          logger.error(e);
          return false;
        }))
      ) {
        logger.log("refresh_token is different from original");
        reply.send(e);
        return;
      }

      try {
        // 验证生效时间，过期时间，签名
        fastify.jwt.verify(refreshToken, {
          key: customConfig.refreshTokenSecret,
        });
      } catch (err) {
        logger.error(err);
        reply.send(e);
        user.refreshToken = null;
        user.save();
        return;
      }

      // 重新签发accessToken和refreshToken
      try {
        logger.log("签发新的双token");
        const token = fastify.jwt.sign({
          id: user.id,
          role: user.role,
          username: user.username,
          avatar: user.avatar,
        });
        reply.setCookie("access_token", token, {
          httpOnly: isDev() ? false : true,
          path: "/",
          sameSite: isDev() ? "none" : "strict",
          maxAge: customConfig.accessTokenExpireIn,
        });

        const newRefreshToken = fastify.jwt.sign(
          {
            id: user.id,
            role: user.role,
            username: user.username,
          },
          {
            key: customConfig.refreshTokenSecret,
            expiresIn: customConfig.refreshTokenExpireIn,
          }
        );
        reply.setCookie("refresh_token", newRefreshToken, {
          httpOnly: isDev() ? false : true,
          path: "/",
          sameSite: isDev() ? "none" : "strict",
          maxAge: customConfig.refreshTokenExpireIn,
        });

        user.refreshToken = await hashPassword(newRefreshToken);
        await user.save();
        req.user = {
          id: user.id,
          role: user.role,
          username: user.username,
          avatar: user.avatar,
        };
      } catch (err) {
        logger.error(err);
        reply.send(e);
      }
    }
  }
);

routes.forEach((route) => {
  fastify.register(route);
});

fastify.setNotFoundHandler(async (req, reply) => {
  if (req.url.startsWith("/api/")) {
    reply.code(404);
    return;
  }
  const htmlPath = path.join(__dirname, "../public", "index.html");
  const htmlContent = await fs.readFile(htmlPath, "utf-8");

  reply.code(200).type("text/html").send(htmlContent);
});

const start = async () => {
  try {
    await fastify.listen({ port: Number(customConfig.port), host: "0.0.0.0" });
  } catch (err) {
    logger.error(err);
    process.exit(1);
  }
};

async function afterStart() {
  const db = await connectDB();

  // 进程终止时关闭连接
  process.on("SIGINT", async () => {
    await db?.disconnect();
    logger.log("mongodb 因进程终止而断开");
    process.exit(0);
  });
}

async function launchServer() {
  await start();
  await afterStart();
  console.log(
    "NODE_APP_INSTANCE",
    process.env.NODE_APP_INSTANCE,
    typeof process.env.NODE_APP_INSTANCE
  );
  if (
    process.env.NODE_ENV === "development" ||
    process.env.NODE_APP_INSTANCE === "0"
  ) {
    try {
      initRtcServer();
      // 使用端口4002初始化SFU服务器，因为4001已被SignalServer使用
      initSfuServer(4002);
      const signalServer = new SignalServer({ port: 4001 });
    } catch (e) {
      console.error(e);
    }
  }
}

process.on("uncaughtException", (error) => {
  fastify.log.fatal("Uncaught exception", error);
  process.exit(1);
});

process.on("unhandledRejection", (error) => {
  fastify.log.fatal("Unhandled rejection", error);
  process.exit(1);
});

launchServer();
