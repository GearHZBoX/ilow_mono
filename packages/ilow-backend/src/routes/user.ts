import { FastifyInstance } from "fastify";
import User from "../mongo/models/user.model";
import { hashPassword, verifyPassword } from "../utils/pwd";
import { isDev } from "../utils/misc";
import { customConfig } from "../config";

async function userRoutes(fastify: FastifyInstance, options: any) {
  fastify.get(
    "/api/userInfo",
    { onRequest: fastify.authenticate },
    (req, res) => {
      return {
        statusCode: 0,
        data: req.user,
      };
    }
  );

  fastify.post("/api/register", async (req, res) => {
    const { username = "", pwd = "" } = req.body as any;
    if (!username || !pwd) {
      return {
        statusCode: 2,
        statusMessage: "请输入用户名与密码",
      };
    }
    if (pwd.length < 8) {
      return {
        statusCode: 2,
        statusMessage: "至少需要8位密码",
      };
    }
    const exist = await User.findOne({ username });
    if (exist) {
      return {
        statusCode: 1,
        statusMessage: "用户名已存在",
      };
    }
    const hashedPwd = await hashPassword(pwd);
    const newAccount = await User.insertOne({
      username,
      password: hashedPwd,
      registerIp: req.ip,
    });

    const token = fastify.jwt.sign({
      id: newAccount.id,
      role: newAccount.role,
      username: newAccount.username,
      avatar: newAccount.avatar,
    });
    res.setCookie("access_token", token, {
      httpOnly: isDev() ? false : true,
      path: "/",
      sameSite: isDev() ? "none" : "strict",
      maxAge: customConfig.accessTokenExpireIn,
    });

    const refreshToken = fastify.jwt.sign(
      {
        id: newAccount.id,
        role: newAccount.role,
        username: newAccount.username,
      },
      {
        key: customConfig.refreshTokenSecret,
        expiresIn: customConfig.refreshTokenExpireIn,
      }
    );
    res.setCookie("refresh_token", refreshToken, {
      httpOnly: isDev() ? false : true,
      path: "/",
      sameSite: isDev() ? "none" : "strict",
      maxAge: customConfig.refreshTokenExpireIn,
    });

    newAccount.refreshToken = await hashPassword(refreshToken);
    await newAccount.save();

    return {
      statusCode: 0,
    };
  });

  fastify.post("/api/login", async (req, res) => {
    const { username, pwd } = req.body as any;
    const exist = await User.findOne({
      username,
    });
    if (!exist || !(await verifyPassword(pwd, exist.password))) {
      return {
        statusCode: 1,
        statusMessage: "用户名或密码错误",
      };
    }
    const token = fastify.jwt.sign({
      id: exist.id,
      role: exist.role,
      username: exist.username,
      avatar: exist.avatar,
    });
    res.setCookie("access_token", token, {
      httpOnly: isDev() ? false : true,
      path: "/",
      sameSite: isDev() ? "none" : "strict",
      maxAge: customConfig.accessTokenExpireIn,
      secure: true,
    });

    const refreshToken = fastify.jwt.sign(
      {
        id: exist.id,
        role: exist.role,
        username: exist.username,
      },
      {
        key: customConfig.refreshTokenSecret,
        expiresIn: customConfig.refreshTokenExpireIn,
      }
    );
    res.setCookie("refresh_token", refreshToken, {
      httpOnly: isDev() ? false : true,
      path: "/",
      sameSite: isDev() ? "none" : "strict",
      maxAge: customConfig.refreshTokenExpireIn,
      secure: true,
    });
    exist.refreshToken = await hashPassword(refreshToken);
    await exist.save();

    return {
      statusCode: 0,
    };
  });

  fastify.post(
    "/api/logout",
    { onRequest: fastify.authenticate },
    async (req, reply) => {
      reply.clearCookie("access_token", {
        httpOnly: isDev() ? false : true,
        path: "/",
        secure: true,
        sameSite: isDev() ? "none" : "strict",
        maxAge: 3600,
      });
      reply.clearCookie("refresh_token", {
        httpOnly: isDev() ? false : true,
        path: "/",
        secure: true,
        sameSite: isDev() ? "none" : "strict",
        maxAge: 3600,
      });

      await User.updateOne(
        {
          id: (req.user as any).id,
        },
        {
          refreshToken: null,
        }
      );

      return {
        statusCode: 0,
      };
    }
  );
}

export default userRoutes;
