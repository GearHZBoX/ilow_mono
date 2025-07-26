import bcrypt from 'bcryptjs';

const saltRounds = 12; // 工作因子，建议10-12

// 哈希密码
export async function hashPassword(password: string) {
  return await bcrypt.hash(password, saltRounds);
}

// 验证密码
export async function verifyPassword(password: string, hashedPassword: string) {
  return await bcrypt.compare(password, hashedPassword);
}