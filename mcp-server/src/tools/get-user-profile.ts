/**
 * Tool: get_user_profile
 * 接收 user_id, 返回模拟的企业员工资料。
 *
 * 生产实现: 查询 HR 系统 / 数据库。
 * 当前为 Mock, 数据写在内存, 真实接入时换成 DB 查询即可。
 */
import { z } from 'zod';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export const GetUserProfileInputSchema = z.object({
  user_id: z.string().min(1).describe('企业员工唯一 ID'),
});

export const getUserProfileDefinition: Tool = {
  name: 'get_user_profile',
  description:
    '查询企业员工资料 (姓名、部门、职位、邮箱、直属上级)。当用户问"我的资料 / 我是谁 / 我的领导是谁"时调用。',
  inputSchema: {
    type: 'object',
    properties: {
      user_id: {
        type: 'string',
        description: '员工 ID, 通常从上游 JWT 透传',
      },
    },
    required: ['user_id'],
  },
};

type UserProfile = {
  user_id: string;
  name: string;
  department: string;
  title: string;
  email: string;
  manager: string;
  join_date: string;
};

// Mock 数据 - 真实接入时替换为 DB 查询
const MOCK_PROFILES: Record<string, UserProfile> = {
  u_001: {
    user_id: 'u_001',
    name: '张三',
    department: '研发中心 / 基础架构组',
    title: '高级工程师',
    email: 'zhangsan@acme.com',
    manager: '李四',
    join_date: '2021-03-15',
  },
  u_002: {
    user_id: 'u_002',
    name: '王五',
    department: '产品中心',
    title: '产品经理',
    email: 'wangwu@acme.com',
    manager: '赵六',
    join_date: '2020-07-01',
  },
};

export async function getUserProfileHandler(
  args: Record<string, unknown>,
): Promise<{ content: Array<{ type: 'text'; text: string }>; isError?: boolean }> {
  const parsed = GetUserProfileInputSchema.safeParse(args);
  if (!parsed.success) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `参数校验失败: ${parsed.error.issues.map((i) => i.message).join('; ')}`,
        },
      ],
    };
  }

  const { user_id } = parsed.data;
  const profile = MOCK_PROFILES[user_id];

  if (!profile) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `未找到 user_id=${user_id} 的员工资料`,
        },
      ],
    };
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(profile, null, 2),
      },
    ],
  };
}
