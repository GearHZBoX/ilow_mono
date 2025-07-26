// middleware/auth.js
async function jwtAuth(request, reply) {
  try {
    await request.jwtVerify(); // 自动验证Authorization头中的Token
  } catch (err) {
    reply.code(401).send({ error: 'Unauthorized' });
  }
}

// 角色校验扩展
function checkRole(role) {
  return async function (request, reply) {
    if (request.user.role !== role) { // 假设JWT payload包含role字段
      reply.code(403).send({ error: 'Forbidden' });
    }
  };
}